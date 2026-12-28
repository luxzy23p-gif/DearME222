# Membuat ikon aplikasi (PNG) ke assets/icon/mipmap-*. Dijalankan manual; hasilnya sudah dimasukkan ke repo.
from PIL import Image, ImageDraw
import os

def art(size, with_bg):
    S = size * 4
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if with_bg:
        for y in range(S):
            t = y / S
            c = (int(31 + (244 - 31) * t * t), int(111 + (178 - 111) * t), int(139 + (102 - 139) * t), 255)
            d.line([(0, y), (S, y)], fill=c)
    # gambar berada di zona aman (tengah 66%)
    m = S * 0.17
    w = S - 2 * m
    def P(x, y): return (m + x * w, m + y * w)
    d.ellipse([*P(0.62, 0.08), *P(0.88, 0.34)], fill=(255, 236, 160, 255))
    d.polygon([P(0.0, 0.85), P(0.32, 0.22), P(0.52, 0.55), P(0.66, 0.38), P(1.0, 0.85)], fill=(38, 78, 104, 255))
    d.polygon([P(0.32, 0.22), P(0.27, 0.34), P(0.32, 0.31), P(0.37, 0.35)], fill=(255, 255, 255, 255))
    d.polygon([P(0.0, 0.85), P(1.0, 0.85), P(1.0, 1.0), P(0.0, 1.0)], fill=(76, 160, 80, 255))
    d.polygon([P(0.2, 1.0), P(0.8, 1.0), P(0.56, 0.85), P(0.44, 0.85)], fill=(74, 74, 82, 255))
    return im.resize((size, size), Image.LANCZOS)

def round_mask(im):
    s = im.size[0]
    mask = Image.new('L', (s * 4, s * 4), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, s * 4 - 1, s * 4 - 1], fill=255)
    mask = mask.resize((s, s), Image.LANCZOS)
    out = Image.new('RGBA', (s, s), (0, 0, 0, 0)); out.paste(im, (0, 0), mask); return out

dens = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for name, px in dens.items():
    d = f'assets/icon/mipmap-{name}'; os.makedirs(d, exist_ok=True)
    full = art(px, True)
    full.save(f'{d}/ic_launcher.png'); round_mask(full).save(f'{d}/ic_launcher_round.png')
    art(round(px * 108 / 48), False).save(f'{d}/os_fg.png')
art(512, True).save('assets/icon/icon-512.png')
print('ikon dibuat')
