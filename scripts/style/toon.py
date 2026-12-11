# Turns the photo into the soft, animated-film texture used by the 3D figure.
# Run from the repo root: python scripts/style/mask.py && python scripts/style/toon.py sat=0.97 lift=6 det=0.45 eye=1.2
import sys, numpy as np, cv2
from PIL import Image
P=dict(a.split('=') for a in sys.argv[1:])
tag=P.get('tag','i'); det=float(P.get('det',0.35)); delit=float(P.get('delit',0.3)); sat=float(P.get('sat',1.04))
sr=float(P.get('sr',0.22)); ss=float(P.get('ss',60)); eye=float(P.get('eye',1.18))
rgba=np.array(Image.open('public/assets/yoav.webp').convert('RGBA'))
bgr=cv2.cvtColor(rgba[...,:3],cv2.COLOR_RGB2BGR); h,w=bgr.shape[:2]
feat=np.load('scripts/style/feat.npy')[...,None]
sm=bgr.copy()
for i in range(2): sm=cv2.edgePreservingFilter(sm,flags=1,sigma_s=ss,sigma_r=sr)
sm=sm.astype(np.float32); f=bgr.astype(np.float32)
# soft strand hint: detail layer relative to mid smoothing, damped
mid=cv2.bilateralFilter(bgr,9,40,9).astype(np.float32)
detail=cv2.GaussianBlur(mid,(0,0),1.2)-cv2.GaussianBlur(mid,(0,0),5)
C=sm+detail*det
fine=cv2.bilateralFilter(bgr,5,18,5).astype(np.float32)
C=C*(1-feat)+fine*feat
# partial de-lighting: flatten broad photo shading so the 3D shader carries form
lab=cv2.cvtColor(np.clip(C,0,255).astype(np.uint8),cv2.COLOR_BGR2LAB).astype(np.float32)
L=lab[...,0]; Lb=cv2.GaussianBlur(L,(0,0),45); m=float(P.get("mL",L[220:330,290:500].mean()))
lab[...,0]=L+(m-Lb)*delit
C=cv2.cvtColor(np.clip(lab,0,255).astype(np.uint8),cv2.COLOR_LAB2BGR).astype(np.float32)
# blush
bl=np.zeros((h,w),np.float32)
for (cx,cy) in [(330,318),(462,314)]: cv2.circle(bl,(cx,cy),30,1,-1)
bl=cv2.GaussianBlur(bl,(0,0),16)[...,None]*float(P.get('blush',0.07))
C=C*(1-bl)+np.array([125,120,235],np.float32)*bl
C=np.clip(C+float(P.get('lift',3)),0,255).astype(np.uint8)
hsv=cv2.cvtColor(C,cv2.COLOR_BGR2HSV).astype(np.float32); hsv[...,1]*=sat
C=cv2.cvtColor(np.clip(hsv,0,255).astype(np.uint8),cv2.COLOR_HSV2BGR)

# hair: richer colour + soft highlight band (animated-film hair reads as sculpted, glossy masses)
hm=np.zeros((h,w),np.float32); cv2.ellipse(hm,(392,170),(165,110),0,0,360,1,-1); hm[262:]=0
hm*= (rgba[...,3]>128); hm=cv2.GaussianBlur(hm,(0,0),6)
hb=float(P.get('hair',1.0))
hh=cv2.cvtColor(C,cv2.COLOR_BGR2HSV).astype(np.float32)
hh[...,1]*=1+0.14*hm*hb; hh[...,2]=hh[...,2]*(1+0.06*hm*hb)
C=cv2.cvtColor(np.clip(hh,0,255).astype(np.uint8),cv2.COLOR_HSV2BGR).astype(np.float32)
Lh=cv2.cvtColor(C.astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32)
hl=np.clip((Lh-cv2.GaussianBlur(Lh,(0,0),10))/30,0,1)*hm*0.18*hb
C=C*(1-hl[...,None])+np.array([170,205,235],np.float32)*hl[...,None]
# warm subsurface on nose tip and ears
ss_=np.zeros((h,w),np.float32)
for (cx,cy,r) in [(392,330,16),(296,300,14),(512,296,14)]: cv2.circle(ss_,(cx,cy),r,1,-1)
ss_=cv2.GaussianBlur(ss_,(0,0),9)[...,None]*float(P.get('sss',0.08))
C=C*(1-ss_)+np.array([110,115,225],np.float32)*ss_
C=np.clip(C,0,255).astype(np.uint8)
out=np.dstack([C,rgba[...,3]])
# eye magnify
yy,xx=np.mgrid[0:h,0:w].astype(np.float32); mx,my=xx.copy(),yy.copy()
for (cx,cy) in [(345,273),(439,272)]:
    dx,dy=xx-cx,yy-cy; r=np.sqrt(dx*dx+(dy*1.6)**2); t=np.clip(1-r/46.0,0,1); s=1+(1/eye-1)*(t*t*(3-2*t))
    mx+=dx*(s-1); my+=dy*(s-1)
out=cv2.remap(out,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
cl=np.zeros((h,w),np.float32)
for (cx,cy) in [(339,268),(433,267)]: cv2.circle(cl,(cx,cy),3,1,-1)
cl=cv2.GaussianBlur(cl,(0,0),1.2)[...,None]*0.7
out[...,:3]=np.clip(out[...,:3]*(1-cl)+255*cl,0,255).astype(np.uint8)
cv2.imwrite('public/assets/yoav-toon.png',out)  # then: convert to webp (quality 90)
