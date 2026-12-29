#!/usr/bin/env python3
"""
Decoupled Sdorica Pipeline V2.1 (Pure-Black #000000 Key + Vision Neural Matte + Interior Black-Gap Punch + Luminous VFX Alpha Recovery):
- Fixes black-blob artifacts trapped inside hair/water/weapon loops when viewing *_char.png on a white background!
- Uses flood-fill + interior pure-black hole detection so trapped pure-black (#000000) background gaps become 100% transparent,
  while solid dark clothing/hair inside the character stays 100% opaque, and all glowing VFX/slashes/sparks keep smooth translucent alpha!
"""
import os, subprocess, sys
from collections import deque
from PIL import Image

PIPELINE_DIR = os.path.dirname(os.path.abspath(__file__))
SWIFT_SRC = os.path.join(PIPELINE_DIR, 'vision_cutout.swift')
SWIFT_BIN = os.path.join(PIPELINE_DIR, 'vision_cutout_bin')


def ensure_swift_bin():
    if not os.path.exists(SWIFT_BIN) or os.path.getmtime(SWIFT_SRC) > os.path.getmtime(SWIFT_BIN):
        subprocess.run(['swiftc', '-O', SWIFT_SRC, '-o', SWIFT_BIN], check=True)


def extract_black_key_with_vfx(raw_path: str, vision_png_path: str) -> Image.Image:
    raw = Image.open(raw_path).convert('RGB')
    vis = Image.open(vision_png_path).convert('RGBA')
    w, h = raw.size
    if vis.size != (w, h):
        vis = vis.resize((w, h), Image.Resampling.LANCZOS)

    rpx = raw.load()
    vpx = vis.load()

    corners = [rpx[4, 4], rpx[w - 5, 4], rpx[4, h - 5], rpx[w - 5, h - 5]]
    bg_floor = min(max(c) for c in corners)
    pure_black_cut = min(12, max(6, bg_floor + 6))
    vfx_noise_cut = min(18, max(10, bg_floor + 10))

    # 1. Mark all pure-black pixels (candidates for true #000000 studio background, including holes trapped inside water/hair/spear!)
    # Connected-component filter:
    # - Border-touching pure-black components are ALWAYS background.
    # - Interior pure-black components are background ONLY if:
    #     (a) >= 40% of their pixels are outside Vision foreground (va < 180), OR
    #     (b) they are ultra-deep pure #000000 void (len >= 50 and mean max-RGB <= 4.5, e.g., black gap trapped inside glowing VFX loop).
    #   This protects rich dark plum/velvet/charcoal clothing folds inside the character from ever getting punched!
    is_black = [[max(rpx[x, y]) <= pure_black_cut for x in range(w)] for y in range(h)]
    visited = [[False] * w for _ in range(h)]
    bg_mask = [[False] * w for _ in range(h)]

    for y in range(h):
        for x in range(w):
            if is_black[y][x] and not visited[y][x]:
                comp = []
                touches_edge = False
                outside_vis = 0
                sum_m = 0
                q = deque([(x, y)])
                visited[y][x] = True
                while q:
                    cx, cy = q.popleft()
                    comp.append((cx, cy))
                    if vpx[cx, cy][3] < 180:
                        outside_vis += 1
                    sum_m += max(rpx[cx, cy])
                    if cx == 0 or cy == 0 or cx == w - 1 or cy == h - 1:
                        touches_edge = True
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx] and is_black[ny][nx]:
                            visited[ny][nx] = True
                            q.append((nx, ny))
                n = len(comp)
                if touches_edge or (n >= 35 and (outside_vis / n >= 0.35 or (n >= 60 and (sum_m / n) <= 4.5))):
                    for cx, cy in comp:
                        bg_mask[cy][cx] = True

    # 2. Distance-1/2 soft fringe check around bg_mask so dark halo borders around glowing water/hair convert cleanly to straight-alpha glow!
    near_bg = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if not bg_mask[y][x]:
                for dy in (-2, -1, 0, 1, 2):
                    ny = y + dy
                    if 0 <= ny < h:
                        for dx in (-2, -1, 0, 1, 2):
                            nx = x + dx
                            if 0 <= nx < w and bg_mask[ny][nx]:
                                near_bg[y][x] = True
                                break
                    if near_bg[y][x]:
                        break

    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    opx = out.load()

    for y in range(h):
        for x in range(w):
            if bg_mask[y][x]:
                opx[x, y] = (0, 0, 0, 0)
                continue

            r, g, b = rpx[x, y]
            vr, vg, vb, va = vpx[x, y]
            m = max(r, g, b)

            # Luminance-based translucent VFX alpha
            if m <= vfx_noise_cut:
                vfx_a = 0
            else:
                t = min(1.0, (m - vfx_noise_cut) / max(1.0, 255.0 - vfx_noise_cut))
                vfx_a = int(255 * (t ** 0.85))

            if near_bg[y][x] and m < 120:
                # Edge bordering pure-black background: treat as black-keyed glow/anti-aliased fringe (prevents dark black halo on white!)
                if vfx_a > 0:
                    af = vfx_a / 255.0
                    opx[x, y] = (min(255, int(r / af)), min(255, int(g / af)), min(255, int(b / af)), vfx_a)
                else:
                    opx[x, y] = (0, 0, 0, 0)
            elif va >= 235:
                opx[x, y] = (r, g, b, va)
            elif va > 0 and va >= vfx_a:
                opx[x, y] = (r, g, b, va)
            elif vfx_a > 0:
                af = vfx_a / 255.0
                opx[x, y] = (min(255, int(r / af)), min(255, int(g / af)), min(255, int(b / af)), vfx_a)
            else:
                opx[x, y] = (0, 0, 0, 0)
    return out


def decontaminate_light_edges(rgba: Image.Image, bg_rgb=(232, 232, 232)) -> Image.Image:
    rgba = rgba.convert('RGBA')
    px = rgba.load()
    w, h = rgba.size
    br, bg, bb = bg_rgb
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if 0 < a < 245:
                af = a / 255.0
                nr = max(0, min(255, int((r - br * (1.0 - af)) / max(af, 0.25))))
                ng = max(0, min(255, int((g - bg * (1.0 - af)) / max(af, 0.25))))
                nb = max(0, min(255, int((b - bb * (1.0 - af)) / max(af, 0.25))))
                px[x, y] = (nr, ng, nb, a)
    return rgba


def add_bottom_mist(img: Image.Image, mist_rgb=(36, 28, 22), height_ratio=0.22, max_alpha=215) -> Image.Image:
    w, h = img.size
    mist = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = mist.load()
    start_y = int(h * (1.0 - height_ratio))
    span = max(1, h - start_y)
    mr, mg, mb = mist_rgb
    for y in range(start_y, h):
        t = (y - start_y) / span
        a = int(max_alpha * (t ** 1.85))
        for x in range(w):
            px[x, y] = (mr, mg, mb, a)
    return Image.alpha_composite(img.convert('RGBA'), mist).convert('RGB')


def process_hero(raw_char_path: str, bg_plate_path: str, out_char_png: str, out_card_jpg: str):
    ensure_swift_bin()
    raw = Image.open(raw_char_path).convert('RGB')
    rw, rh = raw.size
    corners = [raw.getpixel((5, 5)), raw.getpixel((rw - 6, 5)), raw.getpixel((5, rh - 6)), raw.getpixel((rw - 6, rh - 6))]
    dark_corner_count = sum(1 for c in corners if max(c) < 35)
    avg_luma = sum(sum(c) for c in corners) / 12.0

    tmp_vis = out_char_png + '.vis.png'
    subprocess.run([SWIFT_BIN, raw_char_path, tmp_vis], check=True)

    if dark_corner_count >= 2 or avg_luma < 45:
        cut = extract_black_key_with_vfx(raw_char_path, tmp_vis)
        mode = 'black-key+VFX-v2.1'
    else:
        bg_rgb = tuple(sum(c[i] for c in corners) // 4 for i in range(3))
        cut = decontaminate_light_edges(Image.open(tmp_vis), bg_rgb=bg_rgb)
        mode = 'light-key'

    if os.path.exists(tmp_vis):
        os.remove(tmp_vis)

    cut.save(out_char_png)

    bg = Image.open(bg_plate_path).convert('RGBA').resize(cut.size, Image.Resampling.LANCZOS)
    comp = Image.alpha_composite(bg, cut)
    final_card = add_bottom_mist(comp)
    final_card.save(out_card_jpg, quality=93)
    print(f'Done [{mode}]! char_png={out_char_png} ({cut.size}), card_jpg={out_card_jpg}')


if __name__ == '__main__':
    if len(sys.argv) != 5:
        print('Usage: composite_sdorica_card.py <raw_char_jpg> <bg_plate_jpg> <out_char_png> <out_card_jpg>')
        sys.exit(1)
    process_hero(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
