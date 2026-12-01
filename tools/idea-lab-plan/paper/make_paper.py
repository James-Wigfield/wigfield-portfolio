"""Ideas Lab plan, rev E: the white paper behind the site mock-ups.

Writes three WebPs into the module's site/ folder:
  paper-tooth.webp  a tileable sheet surface (N x N): a height map of fine
                    tooth + soft felt + fibres drawn with wrap-around, lit from
                    the top left through its normals, plus faint formation
                    mottle and a few specks. Neutral white, no hue.
  paper-fibre.webp  loose fibres on white, on a tile size co-prime with the
                    tooth's and multiplied over it, so no repeat lines up
  paper-sheet.webp  one sheet's slow light and cockle, stretched over a whole
                    screen and multiplied (about 2 %), so the tile never reads
                    as a flat colour with noise on top.

    python -I tools/idea-lab-plan/paper/make_paper.py [outDir] [--n 1024] [--seed 7]

numpy + Pillow only. Deterministic per seed.
"""
import argparse
import math
import os

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
MOD = os.path.normpath(os.path.join(HERE, "..", "..", "..", "src", "components", "portal", "modules", "idea-lab-plan", "site"))

ap = argparse.ArgumentParser()
ap.add_argument("out", nargs="?", default=MOD)
ap.add_argument("--n", type=int, default=1024)
ap.add_argument("--seed", type=int, default=7)
ap.add_argument("--quality", type=int, default=90)
ap.add_argument("--preview", action="store_true", help="also write a 2x2 tiled PNG preview")
a = ap.parse_args()
os.makedirs(a.out, exist_ok=True)
N = a.n
rng = np.random.default_rng(a.seed)


def band(n, lo, hi, power=0.0, rng=rng):
    """Periodic noise: white noise band-passed between wavelengths hi..lo px (FFT, so it tiles)."""
    w = rng.standard_normal((n, n))
    f = np.fft.fft2(w)
    fy = np.fft.fftfreq(n)[:, None]
    fx = np.fft.fftfreq(n)[None, :]
    r = np.sqrt(fx * fx + fy * fy) + 1e-9
    # smooth band edges between 1/hi and 1/lo cycles per px
    f_lo, f_hi = 1.0 / hi, 1.0 / lo
    m = 1 / (1 + np.exp(-(r - f_lo) / (f_lo * 0.25))) * (1 / (1 + np.exp((r - f_hi) / (f_hi * 0.2))))
    m *= r ** (-power)
    out = np.real(np.fft.ifft2(f * m))
    return (out - out.mean()) / (out.std() + 1e-9)


def blur(img, sigma):
    """Periodic gaussian blur via FFT."""
    n = img.shape[0]
    fy = np.fft.fftfreq(n)[:, None]
    fx = np.fft.fftfreq(n)[None, :]
    g = np.exp(-2 * (math.pi ** 2) * (sigma ** 2) * (fx * fx + fy * fy))
    return np.real(np.fft.ifft2(np.fft.fft2(img) * g))


# ── fibres: short, gently curved strands, drawn 2x then averaged down
# (anti-aliased), copied across the edges so a tile wraps ──────────────────────
def fibres(n, count, rng, long_share=0.28):
    S = 2
    fib_img = Image.new("L", (n * S, n * S), 0)
    fib_alb = Image.new("L", (n * S, n * S), 128)
    dr = ImageDraw.Draw(fib_img)
    da = ImageDraw.Draw(fib_alb)
    for _ in range(count):
        x, y = rng.uniform(0, n), rng.uniform(0, n)
        ang = rng.uniform(0, math.pi * 2)
        length = rng.choice([rng.uniform(8, 28), rng.uniform(28, 110)], p=[1 - long_share, long_share])
        curv = rng.normal(0, 0.035)
        steps = max(4, int(length / 3))
        pts = []
        for _k in range(steps + 1):
            pts.append((x, y))
            ang += curv + rng.normal(0, 0.05)
            x += math.cos(ang) * length / steps
            y += math.sin(ang) * length / steps
        h = int(rng.uniform(70, 255))
        width = 1 if rng.random() < 0.8 else 2
        alb = int(np.clip(rng.normal(150, 22), 70, 210))
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                pp = [((px + ox) * S, (py + oy) * S) for px, py in pts]
                xs = [q[0] for q in pp]
                ys = [q[1] for q in pp]
                if max(xs) < 0 or min(xs) > n * S or max(ys) < 0 or min(ys) > n * S:
                    continue
                dr.line(pp, fill=h, width=width * S)
                da.line(pp, fill=alb, width=width * S)
    fib = np.asarray(fib_img.resize((n, n), Image.BOX), dtype=np.float64) / 255.0
    alb = (np.asarray(fib_alb.resize((n, n), Image.BOX), dtype=np.float64) - 128) / 127.0
    return blur(fib, 0.55), alb


L = np.array([-0.55, -0.62, 0.56])  # low raking light from the top left
L = L / np.linalg.norm(L)


def shade_of(height, k):
    """Lambert shading of a periodic height map, 1.0 on a flat patch."""
    gx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5
    gy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5
    nx, ny, nz = -gx * k, -gy * k, np.ones_like(height)
    inv = 1 / np.sqrt(nx * nx + ny * ny + nz * nz)
    return (nx * inv * L[0] + ny * inv * L[1] + nz * inv * L[2]) / L[2]


# ── 1 · the tooth tile: fine tooth, a little felt, some fibres ──────────────
tooth = band(N, 1.4, 4.5)
felt = band(N, 5, 26, power=0.3)
fib, fib_albedo = fibres(N, int(1500 * (N / 1024) ** 2), rng)
shade = shade_of(0.7 * tooth + 0.15 * felt + 2.0 * fib, 0.15)

form = band(N, 18, 160, power=0.6)
albedo = 0.985 + 0.003 * form + 0.010 * fib_albedo * np.clip(fib * 3, 0, 1)
for _ in range(int(3 * (N / 1024) ** 2)):
    cx, cy = rng.uniform(0, N), rng.uniform(0, N)
    r = rng.uniform(0.6, 1.5)
    yy, xx = np.ogrid[:N, :N]
    dx = (xx - cx + N / 2) % N - N / 2
    dy = (yy - cy + N / 2) % N - N / 2
    albedo -= rng.uniform(0.05, 0.12) * np.exp(-(dx * dx + dy * dy) / (2 * r * r))

lum = albedo * (0.90 + 0.10 * shade) + 0.016 * (shade - 1)
lum = np.clip(lum, 0, 1)
rgb = np.stack([lum, lum, lum * 1.002], axis=-1)
img8 = (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)
tooth_path = os.path.join(a.out, "paper-tooth.webp")
Image.fromarray(img8).save(tooth_path, "WEBP", quality=a.quality, method=6)
print(f"{tooth_path}  {os.path.getsize(tooth_path) // 1024} KB  mean {lum.mean() * 255:.1f}  range {lum.min() * 255:.0f}-{lum.max() * 255:.0f}")
if a.preview:
    Image.fromarray(np.tile(img8, (2, 2, 1))).save(os.path.join(a.out, "_tooth-preview.png"))

# ── 2 · a fibre tile at a size co-prime with the tooth (multiplied on top), so
# the two never line up the same way twice and the sheet doesn't read as a repeat
M = int(N * 0.7285) // 2 * 2 + 1
rng3 = np.random.default_rng(a.seed + 55)
fib2, alb2 = fibres(M, int(380 * (M / 746) ** 2), rng3, long_share=0.12)
sh2 = shade_of(2.6 * fib2, 0.2)
mult = 1 - 0.12 * np.clip(1 - sh2, 0, None) - 0.008 * np.clip(fib2 * 2.5, 0, 1) * (0.6 + 0.4 * np.clip(-alb2, 0, 1))
mult = np.clip(mult, 0.965, 1)
m8 = (mult * 255 + 0.5).astype(np.uint8)
fibre_path = os.path.join(a.out, "paper-fibre.webp")
Image.fromarray(np.stack([m8, m8, m8], axis=-1)).save(fibre_path, "WEBP", quality=a.quality, method=6)
print(f"{fibre_path}  {M}px  {os.path.getsize(fibre_path) // 1024} KB  range {m8.min()}-{m8.max()}")

# ── the sheet: slow light + cockle over one whole screen ────────────────────
W, H = 640, 400
rng2 = np.random.default_rng(a.seed + 101)
yy, xx = np.mgrid[0:H, 0:W] / np.array([H, W])[:, None, None]
cock = np.zeros((H, W))
for _ in range(9):
    fx_, fy_ = rng2.uniform(0.6, 2.6), rng2.uniform(0.4, 2.0)
    ph = rng2.uniform(0, math.pi * 2)
    ang = rng2.uniform(0, math.pi)
    u = xx * math.cos(ang) * fx_ + yy * math.sin(ang) * fy_
    cock += np.sin(u * math.pi * 2 + ph) * rng2.uniform(0.3, 1)
cock = (cock - cock.min()) / (cock.max() - cock.min())
light = 1 - 0.016 * np.sqrt(((xx - 0.18) * 1.0) ** 2 + ((yy - 0.1) * 0.8) ** 2)
sheet = np.clip(light * (0.99 + 0.01 * cock), 0, 1)
sheet = sheet / sheet.max()
s8 = (sheet * 255 + 0.5).astype(np.uint8)
sheet_path = os.path.join(a.out, "paper-sheet.webp")
Image.fromarray(np.stack([s8, s8, s8], axis=-1)).save(sheet_path, "WEBP", quality=90, method=6)
print(f"{sheet_path}  {os.path.getsize(sheet_path) // 1024} KB  range {s8.min()}-{s8.max()}")
