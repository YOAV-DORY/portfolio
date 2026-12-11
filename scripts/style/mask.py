import numpy as np, cv2
from PIL import Image
rgba=np.array(Image.open('public/assets/yoav.webp').convert('RGBA'))
bgr=cv2.cvtColor(rgba[...,:3],cv2.COLOR_RGB2BGR)
m=np.zeros(bgr.shape[:2],np.float32)
for (cx,cy,rx,ry) in [(345,272,34,17),(439,271,34,17),(341,248,40,13),(444,244,40,13),(390,366,50,22)]:
    cv2.ellipse(m,(cx,cy),(rx,ry),0,0,360,1,-1)
m=cv2.GaussianBlur(m,(0,0),5)
np.save('scripts/style/feat.npy',m)
ov=bgr.copy(); ov[...,2]=np.clip(ov[...,2]+m*120,0,255)
cv2.imwrite('scripts/style/ov.png',cv2.resize(ov[200:450,280:500],(440,500)))
