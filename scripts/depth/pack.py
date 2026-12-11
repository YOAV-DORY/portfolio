# usage: python pack.py <depth.npy> [size=400] [slope=0.006]
# Writes public/assets/yoav-depth.png (16-bit depth in R high / G low) and yoav-mask.png.
# Needs numpy, Pillow and opencv-python.
import sys, numpy as np, cv2
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
from PIL import Image
d = np.load(sys.argv[1]).astype(np.float32)
rgba = np.array(Image.open(ROOT / 'public/assets/yoav.webp').convert('RGBA'))
a = rgba[...,3].astype(np.float32)/255
# alpha mask; below row 660 use row-660 silhouette so the shirt runs off the frame
m = (a > 0.5).astype(np.float32)
m[660:] = m[660][None, :]
d = np.clip(d, 0, 1)
# light smoothing inside to kill speckle, keep edges
d = cv2.bilateralFilter(d, 5, 0.03, 3)
filled = d * m
# slope limit (inside the silhouette only): nothing may sit more than SLOPE below a neighbour, so depth cliffs (beard over the
# collar, collar over the neck) become steep ramps instead of rubber curtains when the camera turns
SLOPE = float(sys.argv[3]) if len(sys.argv) > 3 else 0.006
k3 = np.ones((3,3), np.uint8)
for i in range(400):
    nd = np.where(m > 0, np.maximum(filled, cv2.dilate(filled * m, k3) - SLOPE), filled)
    if np.abs(nd - filled).max() < 1e-6: break
    filled = nd
# grow depth outward past the silhouette
mm = m.copy()
for i in range(80):
    b = cv2.blur(filled, (5,5)); bm = cv2.blur(mm, (5,5))
    grow = (mm == 0) & (bm > 0.01)
    filled[grow] = b[grow] / bm[grow]
    mm[grow] = 1
filled[mm == 0] = filled[mm > 0].min() if (mm>0).any() else 0
filled = cv2.GaussianBlur(filled, (0,0), 0.8)
N = int(sys.argv[2]) if len(sys.argv) > 2 else 400
small = cv2.resize(filled, (N, N), interpolation=cv2.INTER_AREA)
q = np.clip(np.round(small * 65535), 0, 65535).astype(np.uint32)
out = np.zeros((N, N, 3), np.uint8)
out[...,0] = q >> 8; out[...,1] = q & 255
Image.fromarray(out).save(ROOT / 'public/assets/yoav-depth.png', optimize=True)
# mask texture: extended silhouette alpha (soft) for the shader
ma = a.copy(); ma[660:] = a[660][None, :]
Image.fromarray((ma*255).astype(np.uint8)).resize((N, N), Image.LANCZOS).save(ROOT / 'public/assets/yoav-mask.png', optimize=True)
print('ok', small.min(), small.max())
