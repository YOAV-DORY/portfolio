# Soften hair-strand "noodles": in the hair (silhouette above the jaw, outside the face oval) blend 60% of a
# sigma-5 blur back in, keeping the hair's volume but dropping the per-strand ridges DAv2 invents.
import sys, numpy as np, cv2
from PIL import Image
d=np.load(sys.argv[1]); out=sys.argv[2]; AMT=float(sys.argv[3]) if len(sys.argv)>3 else 0.6
a=np.asarray(Image.open('/home/claude/portfolio/public/img/yoav.webp').convert('RGBA'))[...,3]/255.
lm=np.load('/tmp/review-depth/lm.npy'); hull=cv2.convexHull((lm[:,:2]*800).astype(np.int32))
face=np.zeros((800,800),np.uint8); cv2.fillConvexPoly(face,hull,1)
# the face oval's top edge runs along the hairline; fringe curls over the forehead are hair too, so shrink the
# oval from the top: keep only rows below the eyebrows (landmark 105/334 brows) inside it
brow=int(min(lm[105,1],lm[334,1])*800)-6; face[:brow]=0
hair=((a>0.5)&(face==0)).astype(np.float32); hair[int(lm[152,1]*800)-40:]=0  # nothing below the chin
w=cv2.GaussianBlur(hair,(0,0),6)*AMT
s=cv2.GaussianBlur(d,(0,0),5)
np.save(out,(d*(1-w)+s*w).astype(np.float32)); print('ok')
