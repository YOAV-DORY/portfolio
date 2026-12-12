#!/bin/sh
# Recorded from the round-5 depth review; paths point at a scratch folder. Inputs: public/img/yoav.webp, /home/claude/models/*
# Reproduce /tmp/review-depth/yoav-depth.png (400x400, 16-bit packed R*256+G, same normalisation as the shipped map)
set -e
cd /tmp/review-depth
P=/home/claude/venv/bin/python
# 0. MediaPipe needs libEGL/libGLESv2 to load even on CPU: build no-op stubs (scratch only)
mkdir -p stub
readelf -Ws --dyn-syms /home/claude/venv/lib/python3.13/site-packages/mediapipe/tasks/c/libmediapipe.so | awk '$7=="UND"{print $8}' | grep -E "^(egl|gl)" | sed 's/@.*//' | sort -u > stub/syms.txt
{ echo "long __stub(void){return 0;}"; while read s; do echo "long $s(void){return 0;}"; done < stub/syms.txt; } > stub/stub.c
gcc -shared -fPIC -o stub/libEGL.so.1 stub/stub.c && cp stub/libEGL.so.1 stub/libGLESv2.so.2
# 1. 478 face landmarks
LD_LIBRARY_PATH=/tmp/review-depth/stub $P /home/claude/tools/face.py /home/claude/portfolio/public/img/yoav.webp lm.npy
# 2. full + head crop + face crop (band-merged) + MediaPipe low-band fusion -> depth3.npy
$P depth3.py
# 3. soften hair-strand ridges -> depth4.npy
$P hair.py depth3.npy depth4.npy 0.6
# 4. pack: slope limit 0.006 outside the face, 0.015 inside it (was 0.006 everywhere)
$P pack3.py depth4.npy yoav-depth.png 400 0.006 1 0.015
# 5. visual comparison (needs chamfer.npy from the JS-exact chamfer)
$P -c "import numpy as np;from PIL import Image;from chamfer import chamfer;m=np.array(Image.open('/home/claude/portfolio/public/img/yoav-mask.png').convert('L'))/255.;np.save('chamfer.npy',chamfer(m))"
$P final_viz.py
