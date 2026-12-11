# Second pass: flattens skin, sculpts hair and beard into smooth strand masses, defines brows, nose and eyes.
# Run from the repo root after toon.py: python scripts/style/sculpt.py ska=3 skb=0 skl=9 sat=1.0 flat=0.3 nose=0.28
import sys, numpy as np, cv2
P=dict(a.split('=') for a in sys.argv[1:])
tag=P.get('tag','n'); bands=float(P.get('bands',5)); bs=float(P.get('bs',0.7)); flat=float(P.get('flat',0.6))
src=cv2.imread('public/assets/yoav-toon.png',cv2.IMREAD_UNCHANGED); h,w=src.shape[:2]
a=src[...,3]; bgr=src[...,:3]
feat=np.load('scripts/style/feat.npy')
# masks
hair=np.zeros((h,w),np.float32); cv2.ellipse(hair,(392,170),(170,115),0,0,360,1,-1); hair[258:]=0
beard=np.zeros((h,w),np.float32); cv2.ellipse(beard,(392,385),(125,100),0,0,360,1,-1); beard[:338]=0; beard[478:]=0
hsv0=cv2.cvtColor(bgr,cv2.COLOR_BGR2HSV)
L0=cv2.cvtColor(bgr,cv2.COLOR_BGR2LAB)[...,0]
skin=((hsv0[...,0]<22)|(hsv0[...,0]>170))&(L0>float(P.get('lt',168))); skin=skin.astype(np.float32)
skin[:190]=0; skin[470:]=0; skin*= (a>128)
skin=cv2.morphologyEx(skin,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); skin=cv2.morphologyEx(skin,cv2.MORPH_CLOSE,np.ones((11,11),np.uint8)); skin=cv2.erode(skin,np.ones((5,5),np.uint8))
fa=cv2.GaussianBlur(feat,(0,0),3)
skin=cv2.GaussianBlur(skin,(0,0),5)*(1-fa)
hair=cv2.GaussianBlur(hair*(a>128),(0,0),7)*(1-skin); beard=cv2.GaussianBlur(beard*(a>128),(0,0),9)*(1-fa)*(1-skin*0.6)
f=bgr.astype(np.float32)
# 1) flat, clean skin: big smooth + pull lightness toward a soft regional mean
sk=cv2.edgePreservingFilter(bgr,flags=1,sigma_s=120,sigma_r=0.45).astype(np.float32)
lab=cv2.cvtColor(sk.astype(np.uint8),cv2.COLOR_BGR2LAB).astype(np.float32)
sw=(skin>0.5).astype(np.float32); Lr=cv2.GaussianBlur(lab[...,0]*sw,(0,0),30)/(cv2.GaussianBlur(sw,(0,0),30)+1e-3)
nm=np.zeros((h,w),np.float32); cv2.ellipse(nm,(392,305),(30,48),0,0,360,1,-1); nm=cv2.GaussianBlur(nm,(0,0),10)
fl=flat*(1-nm)
lab[...,0]=lab[...,0]*(1-fl)+Lr*fl+float(P.get('skl',6))
lab[...,1]+=float(P.get('ska',1.5)); lab[...,2]+=float(P.get('skb',2))
sk=cv2.cvtColor(np.clip(lab,0,255).astype(np.uint8),cv2.COLOR_LAB2BGR).astype(np.float32)
f=f*(1-skin[...,None])+sk*skin[...,None]
# 2) sculpted hair / beard: smooth masses with soft luminance bands and a highlight on each band top
def linek(n,ang):
    k=np.zeros((n,n),np.float32); c=n//2; dx,dy=np.cos(np.radians(ang)),np.sin(np.radians(ang))
    for t in np.linspace(-c,c,4*n): k[int(round(c+t*dy)),int(round(c+t*dx))]=1
    return k/k.sum()
def sculpt(img,m,k,amp,hi,ang,grad,lift):
    u=img.astype(np.uint8); sm=u
    for _ in range(3): sm=cv2.bilateralFilter(sm,15,50,15)
    sm=cv2.GaussianBlur(sm,(0,0),1.5)
    lab=cv2.cvtColor(sm,cv2.COLOR_BGR2LAB).astype(np.float32); L=lab[...,0]
    mw=(m>0.5); mean=L[mw].mean() if mw.any() else L.mean()
    L=mean+(L-mean)*k+lift
    ys=np.linspace(0,1,L.shape[0])[:,None]; L=L+grad*(0.5-ys)*40
    g=cv2.cvtColor(u,cv2.COLOR_BGR2GRAY).astype(np.float32); d=g-cv2.GaussianBlur(g,(0,0),3)
    dd=cv2.filter2D(d,-1,linek(17,ang)); dd=cv2.GaussianBlur(dd,(0,0),0.7)
    L=L+dd*amp
    lab[...,0]=L; out=cv2.cvtColor(np.clip(lab,0,255).astype(np.uint8),cv2.COLOR_LAB2BGR).astype(np.float32)
    r=np.clip(dd/10,0,1)*hi
    out=out*(1-r[...,None])+np.array([170,205,240],np.float32)*r[...,None]
    return out*m[...,None]+img*(1-m[...,None])
f=sculpt(f,hair,float(P.get('hk',0.55)),float(P.get('ha',1.6)),float(P.get('hh',0.35)),float(P.get('hang',100)),float(P.get('hg',0.6)),float(P.get('hl',8)))
f=sculpt(f,beard,float(P.get('bk',0.6)),float(P.get('ba',1.3)),float(P.get('bh',0.2)),90,0.0,float(P.get('bl',4)))
# 3) iris: darker limbal ring + larger catchlight
for (cx,cy) in [(345,273),(439,272)]:
    ring=np.zeros((h,w),np.float32); cv2.circle(ring,(cx,cy),13,1,2); ring=cv2.GaussianBlur(ring,(0,0),1.2)[...,None]*float(P.get('ring',0.2))
    f=f*(1-ring)+np.array([60,60,70],np.float32)*ring
cl=np.zeros((h,w),np.float32)
for (cx,cy) in [(338,266),(432,265)]: cv2.circle(cl,(cx,cy),3,1,-1)
for (cx,cy) in [(351,279),(445,278)]: cv2.circle(cl,(cx,cy),2,1,-1)
cl=cv2.GaussianBlur(cl,(0,0),1.0)[...,None]*float(P.get('catch',0.6))
f=f*(1-cl)+255*cl
# painted nose form (front light leaves the photo with almost none)
ns=np.zeros((h,w),np.float32); cv2.line(ns,(377,282),(372,322),1,7); cv2.line(ns,(407,282),(412,322),1,7)
cv2.ellipse(ns,(392,338),(18,6),0,0,360,1,-1); ns=cv2.GaussianBlur(ns,(0,0),5)[...,None]*float(P.get('nose',0.16))
f=f*(1-ns)+np.array([70,85,140],np.float32)*ns
nh=np.zeros((h,w),np.float32); cv2.ellipse(nh,(392,318),(9,7),0,0,360,1,-1); cv2.line(nh,(392,280),(392,310),1,4)
nh=cv2.GaussianBlur(nh,(0,0),4)[...,None]*0.12; f=f*(1-nh)+255*nh
# brows: clean, defined shapes (an animated face lives on its brows)
bm=np.zeros((h,w),np.float32)
for (cx,cy) in [(341,248),(444,244)]: cv2.ellipse(bm,(cx,cy),(44,15),0,0,360,1,-1)
gg=cv2.cvtColor(bgr,cv2.COLOR_BGR2GRAY).astype(np.float32); dk=np.clip((cv2.GaussianBlur(gg,(0,0),12)-gg)/25,0,1)
dk=cv2.GaussianBlur(cv2.morphologyEx(dk,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)),(0,0),1.5)*cv2.GaussianBlur(bm,(0,0),3)
f=f*(1-dk[...,None]*float(P.get('brow',0.45)))+np.array([40,55,85],np.float32)*dk[...,None]*float(P.get('brow',0.45))
# 4) clean, slightly richer colour
hsv=cv2.cvtColor(np.clip(f,0,255).astype(np.uint8),cv2.COLOR_BGR2HSV).astype(np.float32); hsv[...,1]*=float(P.get('sat',1.06))
out=np.dstack([cv2.cvtColor(np.clip(hsv,0,255).astype(np.uint8),cv2.COLOR_HSV2BGR),a])
cv2.imwrite('public/assets/yoav-toon.png',out)  # then save as yoav-toon.webp (quality 90)
