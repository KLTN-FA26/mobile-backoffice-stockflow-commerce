# Usage: python3 scripts/make-backdrop.py assets/brand/backdrop.png  (needs Pillow). Re-run when the colour tokens change.
# Pre-blurred app backdrop: tokens bg-base #EEF3F8, glows accent #1E88E5 35%, dot-positive #12A594 30%,
# dot-warning #F76B15 20% (as GlassBackdrop), dots border-strong #B9C6D4 at 60%, 1.5pt every 22pt (owner: small dots). Drawn at 3x of 390x844.
import sys
from PIL import Image, ImageDraw, ImageFilter
S = 3; W, H = 390 * S, 844 * S
base = Image.new("RGBA", (W, H), (0xEE, 0xF3, 0xF8, 255))
img = base
def blob(cx, cy, r, rgb, a):
    # Blur only the alpha of a flat-colour layer: blurring colour against transparent black greys the edges.
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).ellipse((cx - r, cy - r, cx + r, cy + r), fill=int(255 * a))
    mask = mask.filter(ImageFilter.GaussianBlur(radius=W * 0.09))
    layer = Image.new("RGBA", (W, H), (*rgb, 255))
    layer.putalpha(mask)
    return Image.alpha_composite(img, layer)
img = blob(int(W * 0.22), int(H * 0.30), int(W * 0.38), (0x1E, 0x88, 0xE5), 0.35)
img = blob(int(W * 0.74), int(H * 0.62), int(W * 0.34), (0x12, 0xA5, 0x94), 0.30)
img = blob(int(W * 0.24), int(H * 0.84), int(W * 0.26), (0xF7, 0x6B, 0x15), 0.20)
dots = ImageDraw.Draw(img, "RGBA")
gap, size = 22 * S, 4  # 1.5pt at 3x, rounded to whole pixels
for y in range(0, H, gap):
    for x in range(0, W, gap):
        dots.rectangle((x, y, x + size - 1, y + size - 1), fill=(0xB9, 0xC6, 0xD4, 153))
img.convert("RGB").save(sys.argv[1], optimize=True)
