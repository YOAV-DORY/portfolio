# Full-image depth + a head-crop depth pass for facial detail, merged; outputs 16-bit PNG depth (alpha-masked).
# usage: python estimate.py <photo.webp> <out-prefix> <x0,y0,x1,y1 head crop>
# Needs onnxruntime, numpy, Pillow and the Depth Anything V2 Small ONNX export (Apache-2.0) at $DAV2_ONNX.
import os, sys, numpy as np, onnxruntime as ort
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
box = tuple(int(v) for v in sys.argv[3].split(','))  # head crop x0,y0,x1,y1
im = Image.open(src).convert('RGBA'); W,H = im.size
rgb = Image.new('RGB', im.size, (255,255,255)); rgb.paste(im, mask=im.split()[3])
s = ort.InferenceSession(os.environ.get('DAV2_ONNX', 'depth_anything_v2_vits.onnx'), providers=['CPUExecutionProvider'])
def run(img):
    def one(i):
        x = np.asarray(i.resize((518,518), Image.BICUBIC), dtype=np.float32)/255.
        x = ((x - [0.485,0.456,0.406]) / [0.229,0.224,0.225]).transpose(2,0,1)[None].astype(np.float32)
        return s.run(None, {'l_x_': x})[0][0]
    d = (one(img) + one(img.transpose(Image.FLIP_LEFT_RIGHT))[:, ::-1]) / 2
    return np.asarray(Image.fromarray(d.astype(np.float32), mode='F').resize(img.size, Image.BICUBIC))
a = np.asarray(im.split()[3], dtype=np.float32)/255.
D = run(rgb)
x0,y0,x1,y1 = box
C = run(rgb.crop(box))
# fit crop depth to full depth (least squares affine) inside the crop where alpha is solid
sub = D[y0:y1, x0:x1]; am = a[y0:y1, x0:x1] > 0.9
A = np.stack([C[am], np.ones(am.sum())], 1); k, c = np.linalg.lstsq(A, sub[am], rcond=None)[0]
Cf = k*C + c
# feathered blend weight: ellipse inside the crop
yy, xx = np.mgrid[0:y1-y0, 0:x1-x0]
cx, cy, rx, ry = (x1-x0)/2, (y1-y0)/2, (x1-x0)/2, (y1-y0)/2
r = np.sqrt(((xx-cx)/rx)**2 + ((yy-cy)/ry)**2)
w = np.clip((1-r)/0.35, 0, 1)
D2 = D.copy(); D2[y0:y1, x0:x1] = sub*(1-w) + Cf*w
m = a > 0.5
lo, hi = np.percentile(D2[m], 0.5), np.percentile(D2[m], 99.8)
dn = np.clip((D2 - lo)/(hi-lo), 0, 1)
# soften edges: extend depth outward a few px so the silhouette doesn't fold into the background
dimg = Image.fromarray((dn*65535).astype(np.uint16))
np.save(out + '.npy', dn.astype(np.float32))
Image.fromarray((dn*255*(a>0.02)).astype(np.uint8)).save(out + '_view.png')
print('fit', k, c)
