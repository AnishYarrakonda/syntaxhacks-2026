"""Renders public/sample-signal.mp4, a computer-made walk signal with handheld shake, grain and exposure drift.

Ground truth: solid hand 3 s, WALK 6 s, flashing hand 13 s, solid hand 4 s.
Usage: python3 scripts/make_sample_clip.py path/to/font.ttf   (needs numpy, Pillow, ffmpeg)
"""
import math, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS = 640, 480, 15
LEAD, WALK, FLASH, TAIL = 3, 6, 13, 4
COLS, ROWS, CELL = 44, 24, 6
rng = np.random.default_rng(4)
font = ImageFont.truetype(sys.argv[1], 23 * 8)


def grid(draw_fn):
    im = Image.new("L", (COLS * 8, ROWS * 8))
    draw_fn(ImageDraw.Draw(im))
    return np.asarray(im)[4::8, 4::8] > 120


def stroke(d, w, *pts):
    p = [(x * 8, y * 8) for x, y in zip(pts[::2], pts[1::2])]
    d.line(p, fill=255, width=int(w * 8), joint="curve")
    for x, y in p:
        r = w * 4
        d.ellipse((x - r, y - r, x + r, y + r), fill=255)


def hand(d):
    for x, top in ((7, 5), (10, 3), (13, 3.5), (16, 6)):
        stroke(d, 2.3, x, 13, x, top)
    stroke(d, 2.4, 3.6, 12, 8, 18)
    d.rounded_rectangle((48, 88, 137, 176), 28, fill=255)


def man(d):
    d.ellipse((78, 11, 114, 47), fill=255)
    stroke(d, 3.6, 11.5, 8.5, 10.5, 13.5)
    stroke(d, 1.9, 11.5, 8, 7, 10, 5.8, 13.5)
    stroke(d, 1.9, 12, 8, 15, 11.5, 17.5, 12)
    stroke(d, 2.3, 10.5, 14, 13.5, 17.5, 14.5, 22)
    stroke(d, 2.3, 10.3, 14, 8.6, 18, 5, 21.5)


def digits(n):
    return grid(lambda d: d.text((32.5 * 8, 12 * 8), str(n), fill=255, font=font, anchor="mm"))


HAND, MAN = grid(hand), grid(man)

# A dusk street, out of focus: sky, buildings, lit windows, lamps.
bg = Image.new("RGB", (W + 80, H + 80))
d = ImageDraw.Draw(bg)
for y in range(H + 80):
    k = y / (H + 80)
    d.line((0, y, W + 80, y), fill=(int(58 + 120 * k), int(78 + 62 * k), int(112 - 8 * k)))
x = 0
while x < W + 80:
    w, top = int(rng.integers(60, 130)), int(rng.integers(120, 300))
    d.rectangle((x, top, x + w, H + 80), fill=tuple(int(v) for v in rng.integers(38, 72, 3)))
    for wy in range(top + 14, H + 60, 26):
        for wx in range(x + 10, x + w - 12, 20):
            if rng.random() < 0.3:
                d.rectangle((wx, wy, wx + 9, wy + 13), fill=(222, 184, 120))
    x += w + 6
bg = bg.filter(ImageFilter.GaussianBlur(7))
d = ImageDraw.Draw(bg)
PAD = 16
BW, BH = COLS * CELL + PAD * 2, ROWS * CELL + PAD * 2
OX, OY = (W + 80 - BW) // 2, 130
d.rectangle((OX - 26, 0, OX - 8, H + 80), fill=(74, 80, 84))
d.rectangle((OX - 12, OY + 50, OX + 4, OY + 66), fill=(60, 66, 70))
d.rounded_rectangle((OX, OY, OX + BW, OY + BH), 12, fill=(178, 132, 22))
d.rounded_rectangle((OX + 8, OY + 8, OX + BW - 8, OY + BH - 8), 6, fill=(15, 16, 17))

ff = subprocess.Popen(
    ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
     "-c:v", "libx264", "-profile:v", "main", "-pix_fmt", "yuv420p", "-g", "15", "-crf", "27", "-movflags", "+faststart",
     "public/sample-signal.mp4"], stdin=subprocess.PIPE)
for f in range((LEAD + WALK + FLASH + TAIL) * FPS):
    t = f / FPS
    k = t - LEAD
    walking = 0 <= k < WALK
    flashing = WALK <= k < WALK + FLASH
    im = bg.copy()
    d = ImageDraw.Draw(im)
    lit = np.zeros((ROWS, COLS, 3), int) + (30, 31, 32)
    if walking:
        lit[MAN] = (252, 252, 244)
    elif not flashing or (k - WALK) % 1 < 0.6:
        lit[HAND] = (255, 120, 28)
    if flashing:
        lit[digits(math.ceil(WALK + FLASH - k - 1e-6))] = (255, 120, 28)
    for r in range(ROWS):
        for c in range(COLS):
            cx, cy = OX + PAD + c * CELL, OY + PAD + r * CELL
            d.ellipse((cx + 0.6, cy + 0.6, cx + CELL - 1, cy + CELL - 1), fill=tuple(int(v) for v in lit[r, c]))
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32)
    glow = np.asarray(Image.fromarray(np.clip(a - 150, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9))).astype(np.float32)
    a += glow * 0.9
    dx = 40 + 7 * math.sin(t * 1.9) + 3 * math.sin(t * 5.3)
    dy = 40 + 5 * math.sin(t * 1.4 + 1) + 2.5 * math.sin(t * 6.1)
    a = a[int(dy):int(dy) + H, int(dx):int(dx) + W]
    a = a * (1 + 0.09 * math.sin(t * 0.7)) + rng.normal(0, 7, a.shape)
    ff.stdin.write(np.clip(a, 0, 255).astype(np.uint8).tobytes())
ff.stdin.close()
sys.exit(ff.wait())
