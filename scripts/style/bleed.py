# Third pass: pushes the figure's own colours out past its edge, so the white photo background that
# clings to the cut-out never shows as a halo when the 3D figure turns.
# Run from the repo root after sculpt.py: python scripts/style/bleed.py
import numpy as np, cv2
im = cv2.imread('public/assets/yoav-toon.png', cv2.IMREAD_UNCHANGED)
mask = cv2.resize(cv2.imread('public/assets/yoav-mask.png', 0), im.shape[1::-1], interpolation=cv2.INTER_LINEAR).astype(np.float32) / 255
core = (mask > 0.92).astype(np.uint8)
core = cv2.erode(core, np.ones((5, 5), np.uint8))  # well inside: no background in these pixels
bgr = im[..., :3].astype(np.float32)
acc = bgr * core[..., None]
wsum = core.astype(np.float32)
# repeated blur-and-normalise fills the rim from the inside outwards
fill_c, fill_w = acc.copy(), wsum.copy()
for r in (2, 4, 8, 16, 32):
    c = cv2.GaussianBlur(acc, (0, 0), r)
    w = cv2.GaussianBlur(wsum, (0, 0), r)
    take = (fill_w < 0.5) & (w > 1e-3)
    fill_c[take] = c[take] / w[take][:, None]
    fill_w[take] = 1
fill = np.where(fill_w[..., None] > 0, np.where(core[..., None] > 0, bgr, fill_c), bgr)
# keep the original inside; use the filled colour where the mask is soft or empty
k = np.clip((0.97 - mask) / 0.25, 0, 1)[..., None]
out = bgr * (1 - k) + fill * k
im[..., :3] = np.clip(out, 0, 255).astype(np.uint8)
cv2.imwrite('public/assets/yoav-toon.png', im)
