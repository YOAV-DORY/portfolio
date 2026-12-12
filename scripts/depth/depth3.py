# Experimental depth: 3-level crop pyramid (full / head / face) merged by frequency band,
# then MediaPipe landmark depth fused into the low frequencies of the face. Output: depth3.npy (800x800, 0..1,
# normalised like /home/claude/depth2.npy so stage.ts constants still apply).
import numpy as np, onnxruntime as ort, cv2
from PIL import Image
from tri import griddata_lin
SRC='/home/claude/portfolio/public/img/yoav.webp'
im=Image.open(SRC).convert('RGBA'); W,H=im.size
rgb=Image.new('RGB',im.size,(255,255,255)); rgb.paste(im,mask=im.split()[3])
a=np.asarray(im.split()[3],np.float32)/255
s=ort.InferenceSession('/home/claude/models/dav2_vits.onnx',providers=['CPUExecutionProvider'])
def one(i):
    x=np.asarray(i.resize((518,518),Image.BICUBIC),np.float32)/255.
    x=((x-[0.485,0.456,0.406])/[0.229,0.224,0.225]).transpose(2,0,1)[None].astype(np.float32)
    return s.run(None,{'l_x_':x})[0][0]
def run(img):
    d=(one(img)+one(img.transpose(Image.FLIP_LEFT_RIGHT))[:,::-1])/2
    return cv2.resize(d.astype(np.float32),img.size,interpolation=cv2.INTER_CUBIC)
def fit(C,ref,msk):  # affine-fit crop depth C to ref on msk
    A=np.stack([C[msk],np.ones(msk.sum())],1); k,c=np.linalg.lstsq(A,ref[msk],rcond=None)[0]; return k*C+c
def ellw(shape,feather=0.35):
    h,w=shape; yy,xx=np.mgrid[0:h,0:w]; r=np.hypot((xx-w/2)/(w/2),(yy-h/2)/(h/2)); return np.clip((1-r)/feather,0,1)
D=run(rgb)
def level(base,box,sig):
    x0,y0,x1,y1=box; C=run(rgb.crop(box)); sub=base[y0:y1,x0:x1]; am=a[y0:y1,x0:x1]>0.9
    Cf=fit(C,sub,am)
    # band merge: keep base's low frequencies, take crop's high frequencies (avoids the crop re-guessing global shape)
    hi=Cf-cv2.GaussianBlur(Cf,(0,0),sig); lo=cv2.GaussianBlur(sub,(0,0),sig)
    w=ellw(sub.shape); out=base.copy(); out[y0:y1,x0:x1]=sub*(1-w)+(lo+hi)*w; return out
D1=level(D,(185,50,635,500),18)      # head
D2=level(D1,(258,170,548,460),8)     # face
# MediaPipe fusion: dense landmark depth over the face oval, low frequencies only
lm=np.load('/tmp/review-depth/lm.npy'); px,py=lm[:,0]*W,lm[:,1]*H; pz=-lm[:,2]
yy,xx=np.mgrid[0:H,0:W]
MP=griddata_lin(px,py,pz,W,H)
inside=~np.isnan(MP)
oval=cv2.erode(inside.astype(np.uint8),np.ones((9,9),np.uint8)).astype(bool)
# fit MP to the DAv2 depth units on the oval (scale + offset), then blend its low band
k,c=np.linalg.lstsq(np.stack([pz,np.ones_like(pz)],1),D2[py.astype(int),px.astype(int)],rcond=None)[0]
print('mp->dav2 fit k',k,'c',c)
# MP is metric-ish; DAv2 under-projects the nose vs cheeks. Use MP's own scale relative to the face width,
# taken from the median ratio of the two at the nose/cheek pair instead of the LSQ slope (which DAv2's flatness biases low).
MPf=np.where(inside,MP,0)*k+c
SIG=10
num=cv2.GaussianBlur(np.where(inside,MPf,0),(0,0),SIG); den=cv2.GaussianBlur(inside.astype(np.float32),(0,0),SIG)
mplo=num/np.maximum(den,1e-6)
dlo=cv2.GaussianBlur(D2,(0,0),SIG)
wf=cv2.GaussianBlur(oval.astype(np.float32),(0,0),14)*0.85
D3=D2+wf*(mplo-dlo)
np.save('/tmp/review-depth/raw3.npy',np.stack([D,D1,D2,D3]))
# normalise to the same scale as the shipped depth2.npy (affine fit outside the face so body/hair match)
ref=np.load('/home/claude/depth2.npy'); msk=(a>0.5)&(wf<0.01)
out=fit(D3,ref,msk); out=np.clip(out,0,1)
np.save('/tmp/review-depth/depth3.npy',out.astype(np.float32))
print('done', out.min(), out.max())
