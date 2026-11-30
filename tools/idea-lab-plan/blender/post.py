"""Finish the specimen hero: a soft vignette, then WebP for the page.
python -I post.py <in.png> <out.webp> [--vignette 0.22] [--quality 82]
"""
import argparse

import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("src")
ap.add_argument("dst")
ap.add_argument("--vignette", type=float, default=0.22)
ap.add_argument("--quality", type=int, default=82)
a = ap.parse_args()

img = np.asarray(Image.open(a.src).convert("RGB")).astype(np.float32) / 255.0
h, w, _ = img.shape
y, x = np.mgrid[0:h, 0:w]
nx, ny = (x - w / 2) / (w / 2), (y - h / 2) / (h / 2) * (h / w) * 1.6
r = np.sqrt(nx * nx + ny * ny)
img *= (1.0 - a.vignette * np.clip(r - 0.4, 0, None) ** 1.5)[..., None]
Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(a.dst, "WEBP", quality=a.quality, method=6)
print(a.dst)
