"""30 秒粗剪：按 docs/宣传片-30秒分镜.md 把 trailer-clips/ 里的片段剪在一起，加字幕、画中画、主将群像和 Logo。

    python3 tools/trailer-rec/roughcut.py        # 输出 trailer-clips/roughcut-30s.mp4

这是给节奏和镜头顺序看的粗剪，不是成片：
  - 没有声音（游戏音效是实时合成的，没有音乐文件），音乐和音效在剪辑软件里配。
  - 字幕用系统自带的 Droid Sans Fallback；主将立绘用 assets/heroes/cutout/（现在的厚涂版，不是目标风格）。
  - 依赖：Pillow、numpy；ffmpeg 用 tools/trailer-rec/node_modules/ffmpeg-static。
片段的入点（秒）写在 SHOTS 里；重录片段后如果演出时间变了，改这里。
"""
import itertools
import math
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.abspath(os.path.join(HERE, '..', '..'))
CLIPS = os.path.join(GAME, 'trailer-clips')
FFMPEG = os.path.join(HERE, 'node_modules', 'ffmpeg-static', 'ffmpeg')
FONT_CJK = '/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf'
FONT_LATIN = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'  # Droid 没有英文、数字和「·」的字形
W, H, FPS = 1920, 1080, 60
OUT = os.path.join(CLIPS, 'roughcut-30s.mp4')

GOLD = (240, 200, 120)


_fonts = {}


def font(size, latin=False):
    key = (size, latin)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(FONT_LATIN if latin else FONT_CJK, int(size * 0.86) if latin else size)
    return _fonts[key]


def _runs(text, size):
    out = []
    for ch in text:
        latin = ord(ch) < 0x2E80
        if out and out[-1][1] == latin:
            out[-1][0] += ch
        else:
            out.append([ch, latin])
    return [(t, font(size, l), l) for t, l in out]


def text_width(d, text, size):
    return sum(d.textlength(t, font=f) for t, f, _ in _runs(text, size))


def draw_text(d, xy, text, size, **kw):
    """中英混排：中文用 Droid，其余用 DejaVu，基线对齐。"""
    x, y = xy
    for t, f, latin in _runs(text, size):
        d.text((x, y + (size * 0.10 if latin else 0)), t, font=f, **kw)
        x += d.textlength(t, font=f)


# ── 读片段帧 ──────────────────────────────────────────────────────
def clip_frames(name, start, dur):
    n = round(dur * FPS)
    cmd = [FFMPEG, '-loglevel', 'error', '-ss', f'{start:.3f}', '-i', os.path.join(CLIPS, f'{name}.mp4'),
           '-frames:v', str(n), '-vf', f'scale={W}:{H}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    size = W * H * 3
    for _ in range(n):
        buf = p.stdout.read(size)
        if len(buf) < size:
            break
        yield Image.frombuffer('RGB', (W, H), buf).copy()
    p.stdout.close()
    p.wait()


def clip(name, start, dur):
    """逐帧产出（不整段读进内存）；片段不够长时补最后一帧，保证时间线不错位。"""
    n = round(dur * FPS)
    last = Image.new('RGB', (W, H))
    k = 0
    for f in clip_frames(name, start, dur):
        last = f
        k += 1
        yield f
    for _ in range(n - k):
        yield last


def zoom(img, k, cx, cy):
    """以 (cx, cy) 为中心放大 k 倍。"""
    w, h = W / k, H / k
    x0 = min(max(cx - w / 2, 0), W - w)
    y0 = min(max(cy - h / 2, 0), H - h)
    return img.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + w, y0 + h))


# ── 字幕 ──────────────────────────────────────────────────────────
_cap_cache = {}


def caption_layer(text, size=74, y=0.60):
    key = (text, size, y)
    if key in _cap_cache:
        return _cap_cache[key]
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    bw = text_width(d, text, size)
    x, yy = (W - bw) / 2, H * y
    pad = 34
    band = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(band).rounded_rectangle([x - pad, yy - 18, x + bw + pad, yy + size + 26], 18, fill=(8, 6, 12, 165))
    layer = Image.alpha_composite(layer, band.filter(ImageFilter.GaussianBlur(3)))
    d = ImageDraw.Draw(layer)
    draw_text(d, (x, yy), text, size, fill=(255, 246, 228), stroke_width=3, stroke_fill=(20, 10, 6))
    _cap_cache[key] = layer
    return layer


def with_caption(img, text, t_in_shot, size=74, y=0.60):
    """字幕：0.12 秒淡入。"""
    layer = caption_layer(text, size, y)
    a = min(1.0, t_in_shot / 0.12)
    if a < 1:
        layer = layer.copy()
        layer.putalpha(layer.getchannel('A').point(lambda v: int(v * a)))
    out = img.convert('RGBA')
    out.alpha_composite(layer)
    return out.convert('RGB')


def label(img, text, xy, size=40, color=(255, 240, 210)):
    d = ImageDraw.Draw(img)
    draw_text(d, xy, text, size, fill=color, stroke_width=3, stroke_fill=(10, 6, 4))
    return img


# ── 主将卡（群像用） ─────────────────────────────────────────────
HEROES = [  # (文件, 名字, 称号, 强调色)
    ('hero_01', '露西娅', '绯红之刃', (184, 50, 63)),
    ('hero_02', '克莱尔', '霜晶壁垒', (95, 182, 214)),
    ('hero_03', '莱拉', '幻影荷官', (47, 138, 100)),
    ('hero_07', '薇洛', '暗夜蔷薇', (122, 79, 194)),
    ('hero_10', '卡米拉', '深渊王冠', (142, 47, 90)),
    ('hero_06', '尤莉', '绯日舞者', (201, 87, 127)),
]
ALL_TEN = ['hero_01', 'hero_02', 'hero_03', 'hero_05', 'hero_07', 'hero_08', 'hero_09', 'hero_10', 'hero_04', 'hero_06']
_cut = {}


def cutout(hid):
    if hid not in _cut:
        _cut[hid] = Image.open(os.path.join(GAME, 'assets', 'heroes', 'cutout', f'{hid}.webp')).convert('RGBA')
    return _cut[hid]


def smoke_bg(color, seed):
    """深色底 + 主将强调色的烟雾（随机柔光团）。"""
    rng = np.random.default_rng(seed)
    bg = Image.new('RGB', (W, H), (14, 11, 16))
    glow = Image.new('RGB', (W, H), (0, 0, 0))
    d = ImageDraw.Draw(glow)
    for _ in range(14):
        cx, cy = rng.uniform(0.35, 0.95) * W, rng.uniform(0.1, 1.0) * H
        r = rng.uniform(120, 380)
        k = rng.uniform(0.25, 0.6)
        d.ellipse([cx - r, cy - r * 0.7, cx + r, cy + r * 0.7], fill=tuple(int(c * k) for c in color))
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    return Image.fromarray(np.clip(np.asarray(bg, np.int16) + np.asarray(glow, np.int16), 0, 255).astype(np.uint8))


def hero_card_frames(idx, dur, seed):
    hid, name, title, color = HEROES[idx]
    bg = smoke_bg(color, seed)
    cut = cutout(hid)
    n = round(dur * FPS)
    base_h = int(H * 1.08)
    frames = []
    name_layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(name_layer)
    d.text((W * 0.11, H * 0.56), name, font=font(124), fill=GOLD, stroke_width=4, stroke_fill=(30, 16, 8))
    d.text((W * 0.115, H * 0.56 + 150), title, font=font(52), fill=(236, 226, 214), stroke_width=3, stroke_fill=(20, 10, 6))
    for i in range(n):
        t = i / max(1, n - 1)
        k = 1.0 + 0.05 * t  # 缓慢推近
        hh = int(base_h * k)
        ww = int(cut.width * hh / cut.height)
        im = cut.resize((ww, hh), Image.LANCZOS)
        frame = bg.copy().convert('RGBA')
        x = int(W * 0.60 - ww / 2 + 40 * (1 - t))
        frame.alpha_composite(im, (x, int(H - hh * 0.93)))
        frame.alpha_composite(name_layer)
        frame = frame.convert('RGB')
        # 进场：对角线笔刷擦除（前 0.15 秒）
        wipe = min(1.0, (i / FPS) / 0.15)
        if wipe < 1 and frames_prev[0] is not None:
            mask = Image.new('L', (W, H), 0)
            edge = -0.4 * W + wipe * 1.8 * W
            ImageDraw.Draw(mask).polygon([(0, 0), (edge + 0.4 * W, 0), (edge, H), (0, H)], fill=255)
            mask = mask.filter(ImageFilter.GaussianBlur(28))
            frame = Image.composite(frame, frames_prev[0], mask)
        frames.append(frame)
    frames_prev[0] = frames[-1]
    return frames


frames_prev = [None]


def lineup_frames(dur):
    n = round(dur * FPS)
    bg = smoke_bg((150, 110, 60), 99)
    cap = caption_layer('10 位主将 · 各有打法', 70, 0.80)
    frames = []
    hh = int(H * 0.74)
    imgs = []
    for hid in ALL_TEN:
        c = cutout(hid)
        imgs.append(c.resize((int(c.width * hh / c.height), hh), Image.LANCZOS))
    step = W / (len(imgs) + 0.6)
    for i in range(n):
        t = i / FPS
        frame = bg.copy().convert('RGBA')
        order = sorted(range(len(imgs)), key=lambda j: -abs(j - 4.5))  # 外侧先画，中间压在上面
        for j in order:
            appear = min(1.0, max(0.0, (t - j * 0.05) / 0.25))
            if appear <= 0:
                continue
            im = imgs[j]
            if appear < 1:
                im = im.copy()
                im.putalpha(im.getchannel('A').point(lambda v: int(v * appear)))
            x = int(step * (j + 0.8) - im.width / 2)
            y = int(H * 0.08 + (1 - appear) * 40)
            frame.alpha_composite(im, (x, y))
        shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(shade).rectangle([0, int(H * 0.70), W, H], fill=(10, 8, 12, 150))
        frame.alpha_composite(shade.filter(ImageFilter.GaussianBlur(40)))
        if t > 0.3:
            frame.alpha_composite(cap)
        frames.append(frame.convert('RGB'))
    return frames


def logo_frames(dur, backdrop):
    n = round(dur * FPS)
    bg = backdrop.filter(ImageFilter.GaussianBlur(14))
    bg = Image.fromarray((np.asarray(bg, np.float32) * 0.32).astype(np.uint8))
    title = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(title)
    f = font(210)
    tw = d.textlength('王牌小队', font=f)
    tx, ty = (W - tw) / 2, H * 0.30
    d.text((tx, ty), '王牌小队', font=f, fill=GOLD, stroke_width=6, stroke_fill=(40, 20, 8))
    sub = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ds = ImageDraw.Draw(sub)
    st = 'TapTap 免费 · 立即预约'
    sw = text_width(ds, st, 64)
    draw_text(ds, ((W - sw) / 2, H * 0.62), st, 64, fill=(250, 240, 226), stroke_width=3, stroke_fill=(16, 8, 4))
    frames = []
    for i in range(n):
        t = i / FPS
        frame = bg.copy().convert('RGBA')
        # 标题：从左到右的笔刷显现（0.7 秒）
        k = min(1.0, t / 0.7)
        if k > 0:
            mask = Image.new('L', (W, H), 0)
            edge = tx - 80 + k * (tw + 240)
            ImageDraw.Draw(mask).polygon([(0, 0), (edge + 60, 0), (edge - 60, H), (0, H)], fill=255)
            mask = mask.filter(ImageFilter.GaussianBlur(24))
            lay = title.copy()
            lay.putalpha(Image.fromarray(np.minimum(np.asarray(lay.getchannel('A')), np.asarray(mask))))
            frame.alpha_composite(lay)
        a = min(1.0, max(0.0, (t - 0.9) / 0.3))
        if a > 0:
            lay = sub.copy()
            lay.putalpha(lay.getchannel('A').point(lambda v: int(v * a)))
            frame.alpha_composite(lay)
        frames.append(frame.convert('RGB'))
    # 结尾 0.4 秒淡出到黑
    for i in range(round(0.4 * FPS)):
        j = n - 1 - i
        frames[j] = Image.fromarray((np.asarray(frames[j], np.float32) * (i / (0.4 * FPS))).astype(np.uint8))
    return frames


# ── 时间线（秒）：(名称, 时长, 生成函数) ────────────────────────────
def shots():
    cap = with_caption

    def s1():  # 冷开场：计分板倍率连跳
        return (zoom(f, 1.35, 960, 330) for f in clip('climax', 12.0, 1.0))

    def s2():  # 结算近 2 万
        fr = clip('climax', 16.1, 1.5)
        return (cap(f, '派 3 个人，一手近 2 万', i / FPS) for i, f in enumerate(fr))

    def s3():  # 露西娅终结斩杀切入（游戏自带）
        return clip('climax', 14.35, 1.5)

    def s4():  # 规则：选 3 人
        fr = clip('rules', 1.4, 2.7)
        return (cap(f, '6 张手牌，选 3 人出战', i / FPS) for i, f in enumerate(fr))

    def s5():  # 规则：依次出手 + 秘宝叠倍率
        fr = clip('rules', 5.4, 3.2)
        return (cap(f, '秘宝层层叠倍率', i / FPS) for i, f in enumerate(fr))

    def s7():  # 商店买秘宝
        fr = clip('shop', 1.2, 1.5)
        return (cap(f, '一件秘宝……', i / FPS, y=0.42) for i, f in enumerate(fr))

    def s8():  # 前后对比：主画面「之后」，右上小窗「之前」
        main = clip('after', 4.3, 3.0)
        pip = clip('before', 4.3, 3.0)
        pw, ph = 576, 324
        for i, (m, p) in enumerate(zip(main, pip)):
            m = m.copy()
            small = p.resize((pw, ph), Image.LANCZOS)
            x, y = W - pw - 40, 150
            ImageDraw.Draw(m).rectangle([x - 6, y - 6, x + pw + 6, y + ph + 6], fill=(240, 200, 120))
            m.paste(small, (x, y))
            label(m, '买之前', (x + 14, y + ph - 58), 40)
            label(m, '买之后', (40, 150), 48, GOLD)
            yield cap(m, '……整套打法都变了', i / FPS)

    def s9():  # 流派快切
        out = itertools.chain(*(clip(name, t, 0.65) for name, t in FLAVOR_PEAKS))
        return (cap(f, '8 大流派 · 52 件秘宝', i / FPS) for i, f in enumerate(out))

    def s10():  # 高潮完整版
        return itertools.chain(clip('climax', 10.2, 0.7), clip('climax', 15.6, 2.3))

    def s11():
        out = []
        frames_prev[0] = None
        for i in range(6):
            out += hero_card_frames(i, 4.0 / 6, seed=i + 1)
        return out

    def s12():
        return lineup_frames(2.0)

    def s13():
        back = next(clip('climax', 16.6, 1 / FPS))
        return logo_frames(4.0, back)

    return [('1 冷开场', s1), ('2 近 2 万', s2), ('3 露西娅', s3), ('4 选人', s4), ('5-6 叠倍率', s5),
            ('7 商店', s7), ('8 前后对比', s8), ('9 流派', s9), ('10 高潮', s10), ('11 群像', s11),
            ('12 合影', s12), ('13 Logo', s13)]


# 流派快切的入点：每个片段里最好看的 0.65 秒（重录后请重新挑）
FLAVOR_PEAKS = [('frost', 7.4), ('poison', 7.7), ('blood', 8.1), ('dice', 7.4)]


def main():
    os.makedirs(CLIPS, exist_ok=True)
    enc = subprocess.Popen([FFMPEG, '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
                            '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p',
                            '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
    total = 0
    for name, fn in shots():
        k = -1
        for k, f in enumerate(fn()):
            if total + k < round(0.25 * FPS):  # 开头 0.25 秒从黑淡入
                a = (total + k) / (0.25 * FPS)
                f = Image.fromarray((np.asarray(f, np.float32) * a).astype(np.uint8))
            enc.stdin.write(np.asarray(f.convert('RGB'), np.uint8).tobytes())
        total += k + 1
        print(f'  {name:<10} {(k + 1) / FPS:5.2f}s  累计 {total / FPS:5.2f}s', flush=True)
    enc.stdin.close()
    enc.wait()
    print(f'完成：{os.path.relpath(OUT, GAME)}，{total / FPS:.2f} 秒')


if __name__ == '__main__':
    sys.exit(main())
