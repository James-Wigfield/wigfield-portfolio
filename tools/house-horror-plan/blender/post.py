"""Film finish for the look-test frames: soft vignette, fine luminance grain, WebP.
python post.py <in.png> <out.webp> [--grain 0.022] [--vignette 0.28] [--seed 3]
"""
import argparse
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument("src")
ap.add_argument("dst")
ap.add_argument("--grain", type=float, default=0.022)
ap.add_argument("--vignette", type=float, default=0.28)
ap.add_argument("--seed", type=int, default=3)
ap.add_argument("--quality", type=int, default=80)
a = ap.parse_args()

img = np.asarray(Image.open(a.src).convert("RGB")).astype(np.float32) / 255.0
h, w, _ = img.shape
y, x = np.mgrid[0:h, 0:w]
nx, ny = (x - w / 2) / (w / 2), (y - h / 2) / (h / 2) * (h / w) * 2.0
r = np.sqrt(nx * nx + ny * ny)
vig = 1.0 - a.vignette * np.clip(r - 0.35, 0, None) ** 1.6
img *= vig[..., None]
rng = np.random.default_rng(a.seed)
lum = img.mean(axis=2, keepdims=True)
g = rng.normal(0, 1, (h, w, 1)).astype(np.float32)
# a little more grain in the mids and shadows, like film
img += g * a.grain * (0.6 + 0.8 * (1 - lum)) * np.sqrt(np.clip(lum, 0.02, 1))
img = np.clip(img, 0, 1)
Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(a.dst, "WEBP", quality=a.quality, method=6)
print(a.dst)
