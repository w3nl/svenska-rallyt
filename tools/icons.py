# Draws the app icons (python3 tools/icons.py, needs Pillow): a little rally car on a winding road under a
# Swedish-blue sky with a yellow sun. The maskable icon keeps everything inside the middle 80 %.
from PIL import Image, ImageDraw
import os
OUT = os.path.join(os.path.dirname(__file__), "..", "icons")
BLUE, YELLOW, GREEN, ROAD, WHITE, DARK, RED = (0, 106, 167), (254, 204, 2), (120, 176, 79), (111, 109, 114), (246, 243, 238), (27, 29, 34), (200, 16, 46)

def draw(size, pad=0.0):
    S = 1024
    im = Image.new("RGB", (S, S), BLUE)
    d = ImageDraw.Draw(im)
    k = 1 - 2 * pad
    P = lambda x, y: (S * pad + x * S * k, S * pad + y * S * k)
    # sun and hills
    d.ellipse([*P(0.62, 0.10), *P(0.86, 0.34)], fill=YELLOW)
    d.polygon([P(-0.5, 0.62), P(0.25, 0.44), P(0.6, 0.55), P(1.5, 0.46), P(1.5, 1.5), P(-0.5, 1.5)], fill=GREEN)
    # the winding road
    d.polygon([P(0.30, 1.2), P(0.52, 0.80), P(0.44, 0.62), P(0.56, 0.50), P(0.62, 0.52), P(0.54, 0.64), P(0.70, 0.84), P(0.62, 1.2)], fill=ROAD)
    # the car, seen from behind and above
    cx, cy = 0.5, 0.80
    d.rounded_rectangle([*P(cx - 0.17, cy - 0.10), *P(cx + 0.17, cy + 0.08)], radius=S * k * 0.04, fill=WHITE)
    d.rectangle([*P(cx - 0.17, cy - 0.01), *P(cx + 0.17, cy + 0.02)], fill=RED)
    d.rounded_rectangle([*P(cx - 0.12, cy - 0.20), *P(cx + 0.12, cy - 0.07)], radius=S * k * 0.03, fill=WHITE)
    d.rounded_rectangle([*P(cx - 0.10, cy - 0.18), *P(cx + 0.10, cy - 0.09)], radius=S * k * 0.02, fill=DARK)
    for x in (-0.17, 0.12):
        d.rounded_rectangle([*P(cx + x, cy + 0.04), *P(cx + x + 0.05, cy + 0.13)], radius=S * k * 0.015, fill=DARK)
    for x in (-0.13, 0.08):
        d.rectangle([*P(cx + x, cy - 0.06), *P(cx + x + 0.05, cy - 0.035)], fill=(255, 60, 60))
    return im.resize((size, size), Image.LANCZOS)

for name, size, pad in [("icon-32.png", 32, 0), ("apple-touch-icon.png", 180, 0), ("icon-192.png", 192, 0), ("icon-512.png", 512, 0), ("icon-maskable-512.png", 512, 0.1)]:
    draw(size, pad).save(os.path.join(OUT, name))
print("icons written")
