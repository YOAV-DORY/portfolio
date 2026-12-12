# Same as /home/claude/tools/pack_depth.py but: input/output paths as args, and the slope limit can spare the face
# (FACE_SPARE=1), where it otherwise carves planar wedges beside the nose and under the cheekbones.
import sys, numpy as np, cv2
from PIL import Image
src,dst,N,SLOPE,SPARE=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4]),int(sys.argv[5])
FACE_SLOPE=float(sys.argv[6]) if len(sys.argv)>6 else 1.0  # per-pixel limit inside the face (1.0 = none)
d=np.load(src).astype(np.float32)
rgba=np.array(Image.open('/home/claude/portfolio/public/img/yoav.webp').convert('RGBA'))
a=rgba[...,3].astype(np.float32)/255
m=(a>0.5).astype(np.float32); m[660:]=m[660][None,:]
d=np.clip(d,0,1); d=cv2.bilateralFilter(d,5,0.03,3); filled=d*m
lim=m.copy(); slope=np.float32(SLOPE)
if SPARE:
    lm=np.load('/tmp/review-depth/lm.npy'); hull=cv2.convexHull((lm[:,:2]*800).astype(np.int32))
    face=np.zeros_like(m,np.uint8); cv2.fillConvexPoly(face,hull,1)
    face=cv2.erode(face,np.ones((15,15),np.uint8))  # keep the limit on the jaw/beard rim, where the cliff is
    slope=np.where(face>0,FACE_SLOPE,SLOPE).astype(np.float32)
k3=np.ones((3,3),np.uint8)
for i in range(400):
    nd=np.where(lim>0,np.maximum(filled,cv2.dilate(filled*m,k3)-slope),filled)
    if np.abs(nd-filled).max()<1e-6: break
    filled=nd
mm=m.copy()
for i in range(80):
    b=cv2.blur(filled,(5,5)); bm=cv2.blur(mm,(5,5)); grow=(mm==0)&(bm>0.01)
    filled[grow]=b[grow]/bm[grow]; mm[grow]=1
filled[mm==0]=filled[mm>0].min()
filled=cv2.GaussianBlur(filled,(0,0),0.8)
small=cv2.resize(filled,(N,N),interpolation=cv2.INTER_AREA)
q=np.clip(np.round(small*65535),0,65535).astype(np.uint32)
out=np.zeros((N,N,3),np.uint8); out[...,0]=q>>8; out[...,1]=q&255
Image.fromarray(out).save(dst,optimize=True); print('ok',dst)
