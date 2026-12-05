# -*- coding: utf-8 -*-
"""程序化绘制像素风卡背（逻辑分辨率 156x208，最近邻放大 2x → 312x416）。

用法: python3 tools/gen-card-backs.py
输出: assets/ui/card_back_star.png / card_back_phoenix.png / card_back_clover.png
"""
import math, os, random
from PIL import Image, ImageDraw

W, H = 156, 208
CX, CY = W // 2, H // 2
SCALE = 2
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'ui')

def hx(c):
    c = c.lstrip('#'); return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16))

OUTLINE = hx('#140b12')
GOLD = [hx(c) for c in ['#4a2c0e', '#7a4c16', '#b07a22', '#dca63c', '#f8d470', '#fff3c4']]
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

class Canvas:
    def __init__(self):
        self.px = [[(0, 0, 0)] * W for _ in range(H)]
    def set(self, x, y, c):
        if 0 <= x < W and 0 <= y < H: self.px[y][x] = c
    def get(self, x, y): return self.px[y][x]
    def save(self, path):
        im = Image.new('RGB', (W, H))
        im.putdata([p for row in self.px for p in row])
        im = im.resize((W * SCALE, H * SCALE), Image.NEAREST)
        im.save(path, optimize=True)
        return im

# ---------- masks ----------
def mask_new(): return [[False] * W for _ in range(H)]
def mask_draw(fn):
    im = Image.new('L', (W, H), 0); fn(ImageDraw.Draw(im))
    d = im.load(); return [[d[x, y] > 127 for x in range(W)] for y in range(H)]
def mask_poly(pts): return mask_draw(lambda d: d.polygon([(round(x), round(y)) for x, y in pts], fill=255))
def mask_ellipse(cx, cy, rx, ry): return mask_draw(lambda d: d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255))
def mask_fn(f): return [[bool(f(x, y)) for x in range(W)] for y in range(H)]
def m_or(*ms): return [[any(m[y][x] for m in ms) for x in range(W)] for y in range(H)]
def m_sub(a, b): return [[a[y][x] and not b[y][x] for x in range(W)] for y in range(H)]
def inside(m, x, y): return 0 <= x < W and 0 <= y < H and m[y][x]

def shade(cv, m, ramp, field, outline=OUTLINE, rim=True, dither=False):
    """field(x,y)->0..1（越大越亮）。左上边缘提亮，右下边缘压暗，外圈1px描边。"""
    n = len(ramp)
    for y in range(H):
        for x in range(W):
            if not m[y][x]: continue
            t = max(0.0, min(1.0, field(x, y)))
            v = t * (n - 1)
            if dither: v += (BAYER[y & 3][x & 3] / 16 - 0.5) * 0.9
            i = max(0, min(n - 1, int(round(v))))
            if rim:
                if not inside(m, x - 1, y - 1) or not inside(m, x, y - 1): i = min(n - 1, i + 2)
                elif not inside(m, x + 1, y + 1) or not inside(m, x, y + 1): i = max(0, i - 1)
            cv.set(x, y, ramp[i])
    if outline:
        for y in range(H):
            for x in range(W):
                if m[y][x]: continue
                if inside(m, x - 1, y) or inside(m, x + 1, y) or inside(m, x, y - 1) or inside(m, x, y + 1):
                    cv.set(x, y, outline)

def bbox(m):
    ys = [y for y in range(H) if any(m[y])]; xs = [x for x in range(W) if any(m[y][x] for y in range(H))]
    return min(xs), min(ys), max(xs), max(ys)
def vgrad(m, top=1.0, bot=0.15):
    x0, y0, x1, y1 = bbox(m); h = max(1, y1 - y0)
    return lambda x, y: top + (bot - top) * (y - y0) / h
def diag(m, a=1.0, b=0.1):
    x0, y0, x1, y1 = bbox(m); s = max(1, (x1 - x0) + (y1 - y0))
    return lambda x, y: a + (b - a) * ((x - x0) + (y - y0)) / s

def sparkle(cv, x, y, c, arm=2, core=None):
    core = core or (255, 255, 240)
    for k in range(1, arm + 1):
        cc = c if k < arm else tuple(v // 2 + 40 for v in c)
        for dx, dy in ((k, 0), (-k, 0), (0, k), (0, -k)): cv.set(x + dx, y + dy, cc)
    cv.set(x, y, core)

def rot(px, py, ang, cx=0, cy=0):
    c, s = math.cos(ang), math.sin(ang)
    return cx + px * c - py * s, cy + px * s + py * c

# ---------- frame (shared across set) ----------
def frame(cv, gem, gem_hi, gem_lo, gap_col):
    edge = hx('#0a070c')
    for y in range(H):
        for x in range(W):
            d = min(x, y, W - 1 - x, H - 1 - y)
            if d <= 1: cv.set(x, y, edge)
            elif d <= 4:
                tl = (x == d or y == d)  # top/left side of band
                cv.set(x, y, [GOLD[2], GOLD[4], GOLD[3]][d - 2] if tl else [GOLD[1], GOLD[3], GOLD[2]][d - 2])
            elif d == 5: cv.set(x, y, OUTLINE)
            elif d <= 7: cv.set(x, y, gap_col)
            elif d == 8: cv.set(x, y, GOLD[3] if (x == d or y == d) else GOLD[2])
            elif d == 9: cv.set(x, y, OUTLINE)
    # 角饰：L形金件+宝石
    for (sx, sy) in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
        ox = 10 if sx > 0 else W - 11; oy = 10 if sy > 0 else H - 11
        for k in range(0, 12):
            for w in range(2):
                cv.set(ox + sx * k, oy + sy * w, GOLD[4] if w == 0 else GOLD[2])
                cv.set(ox + sx * w, oy + sy * k, GOLD[4] if w == 0 else GOLD[2])
        for k in range(3, 7):
            cv.set(ox + sx * k, oy + sy * 4, GOLD[3]); cv.set(ox + sx * 4, oy + sy * k, GOLD[3])
        gx, gy = ox + sx * 7, oy + sy * 7
        for dx, dy, c in ((0, -1, gem_hi), (-1, 0, gem), (0, 0, gem), (1, 0, gem_lo), (0, 1, gem_lo)):
            cv.set(gx + dx, gy + dy, c)
        for dx, dy in ((0, -2), (-2, 0), (2, 0), (0, 2), (-1, -1), (1, -1), (-1, 1), (1, 1)):
            cv.set(gx + dx, gy + dy, OUTLINE)
    # 上下中点菱形饰
    for cy_, s in ((5, 1), (H - 6, -1)):
        for r in range(5, -1, -1):
            for dx in range(-r, r + 1):
                cv.set(CX + dx, cy_ + s * (5 - r) - s * 0, None or (OUTLINE if abs(dx) == r else GOLD[4 if dx < 0 else 3]))
                cv.set(CX + dx, cy_ - s * (5 - r), OUTLINE if abs(dx) == r else GOLD[4 if dx < 0 else 3])
        cv.set(CX, cy_, gem_hi); cv.set(CX - 1, cy_, gem); cv.set(CX + 1, cy_, gem_lo)
        cv.set(CX, cy_ - 1, gem_hi); cv.set(CX, cy_ + 1, gem_lo)

def fill_bg(cv, f):
    for y in range(H):
        for x in range(W): cv.set(x, y, f(x, y))

# =====================================================================
# 1) 星辉幻彩：紫夜放射光 + 双层星芒 + 青晶核心 + 彩色星屑
# =====================================================================
def draw_star():
    cv = Canvas(); rnd = random.Random(7)
    pal = [hx(c) for c in ['#120828', '#1c0d3c', '#2a1656', '#3a2172', '#4c2d8e']]
    def bg(x, y):
        dx, dy = x - CX, y - CY; a = math.atan2(dy, dx); r = math.hypot(dx, dy * 0.85)
        ray = 1 if int((a + math.pi) / (2 * math.pi) * 20) % 2 == 0 else 0
        v = 3.4 - r / 30 + ray * 0.9 + (BAYER[y & 3][x & 3] / 16 - 0.5) * 0.9
        return pal[max(0, min(4, int(v)))]
    fill_bg(cv, bg)
    # 光环：点状圆环两圈
    for R, col, step in ((50, hx('#8d6be0'), 7), (58, hx('#5b3ea8'), 5)):
        for k in range(0, 360, step):
            a = math.radians(k); cv.set(round(CX + R * math.cos(a)), round(CY + R * math.sin(a) * 1.05), col)
    # 星屑
    cols = [hx('#7af0ff'), hx('#ff8ad8'), hx('#ffe27a'), hx('#b6a0ff')]
    placed = []
    while len(placed) < 26:
        x, y = rnd.randint(16, W - 17), rnd.randint(16, H - 17)
        if math.hypot(x - CX, (y - CY) * 0.8) < 46: continue
        if any(math.hypot(x - a, y - b) < 13 for a, b in placed): continue
        placed.append((x, y)); c = rnd.choice(cols)
        if rnd.random() < 0.35: sparkle(cv, x, y, c, 2)
        elif rnd.random() < 0.5: sparkle(cv, x, y, c, 1)
        else: cv.set(x, y, c)
    # 背层斜向星芒（品红）
    MAG = [hx(c) for c in ['#4a0f3c', '#7c1a5e', '#b52d86', '#e45aae', '#ff9ad4', '#ffe0f2']]
    pts = []
    for k in range(8):
        a = math.radians(45 + k * 45); r = 40 if k % 2 == 0 else 9
        pts.append((CX + r * math.cos(a), CY + r * math.sin(a)))
    m2 = mask_poly(pts); shade(cv, m2, MAG, diag(m2))
    # 主星芒（金，四角长星）
    pts = [(CX, CY - 60), (CX + 9, CY - 9), (CX + 44, CY), (CX + 9, CY + 9), (CX, CY + 60), (CX - 9, CY + 9), (CX - 44, CY), (CX - 9, CY - 9)]
    m1 = mask_poly(pts); shade(cv, m1, GOLD, diag(m1, 1.0, 0.15))
    # 主星中脊高光（切面感）
    for t in range(8, 58):
        cv.set(CX - 1, CY - t, GOLD[5] if t < 50 else GOLD[4]); cv.set(CX, CY + t, GOLD[1])
    for t in range(8, 42):
        cv.set(CX - t, CY - 1, GOLD[5] if t < 36 else GOLD[4]); cv.set(CX + t, CY, GOLD[1])
    # 青晶核心
    CY_ = [hx(c) for c in ['#0a3a52', '#13628a', '#1e9ac4', '#4ed4f0', '#a8f6ff', '#ffffff']]
    mc = mask_poly([(CX, CY - 11), (CX + 9, CY), (CX, CY + 11), (CX - 9, CY)])
    shade(cv, mc, CY_, diag(mc, 1.0, 0.0))
    for dx, dy in ((-3, -3), (-2, -4), (-4, -2), (-3, -2)): cv.set(CX + dx, CY + dy, CY_[5])
    # 环绕小星
    for (x, y, c) in ((CX - 30, CY - 34, cols[1]), (CX + 32, CY + 30, cols[0]), (CX + 30, CY - 36, cols[2]), (CX - 32, CY + 34, cols[3])):
        sparkle(cv, x, y, c, 3)
    frame(cv, hx('#2ec4e8'), hx('#b8f8ff'), hx('#13628a'), hx('#1a0c34'))
    return cv

# =====================================================================
# 2) 炽焰凤凰：熔红渐变 + 余烬 + 展翼凤凰
# =====================================================================
def draw_phoenix():
    cv = Canvas(); rnd = random.Random(11)
    pal = [hx(c) for c in ['#1c060a', '#2c0a10', '#430f14', '#621816', '#86261a', '#a8381c']]
    def bg(x, y):
        r = math.hypot(x - CX, (y - CY - 6) * 0.9)
        v = 5.2 - r / 17 + (BAYER[y & 3][x & 3] / 16 - 0.5) * 1.0
        return pal[max(0, min(5, int(v)))]
    fill_bg(cv, bg)
    # 太阳光芒线
    for k in range(24):
        a = math.radians(k * 15 + 7.5)
        for r in range(56, 68 if k % 2 else 74):
            cv.set(round(CX + r * math.cos(a)), round(CY + r * math.sin(a)), hx('#7a2a18') if r % 3 else hx('#b8481e'))
    FIRE = [hx(c) for c in ['#5a0c0c', '#9a1e12', '#d4421a', '#f27a22', '#ffbe3c', '#fff0a0']]
    # 日轮
    disc = mask_ellipse(CX, CY - 4, 34, 34)
    ring = m_sub(disc, mask_ellipse(CX, CY - 4, 30, 30))
    shade(cv, ring, [hx('#6a1a10'), hx('#a8381c'), hx('#e0682a'), hx('#ffb24a')], vgrad(ring, 1, 0.1), outline=None)
    # 余烬
    for _ in range(40):
        x, y = rnd.randint(14, W - 15), rnd.randint(14, H - 15)
        if math.hypot(x - CX, y - CY) < 50: continue
        c = rnd.choice([FIRE[3], FIRE[4], FIRE[5], FIRE[2]])
        cv.set(x, y, c)
        if rnd.random() < 0.4: cv.set(x, y + 1, FIRE[2]); cv.set(x, y + 2, FIRE[1])
    DEEP = [hx(c) for c in ['#3a0608', '#6a1010', '#a0241a', '#d0461e', '#f07a2a', '#ffb850']]
    # 翅膀：后排长飞羽 + 前排短覆羽，两侧镜像
    def feather(ox, oy, ang, L, wdt, ramp, base=0.1):
        nx, ny = -math.sin(ang), math.cos(ang)
        tip = (ox + L * math.cos(ang), oy + L * math.sin(ang))
        m1 = (ox + L * 0.35 * math.cos(ang), oy + L * 0.35 * math.sin(ang))
        m2 = (ox + L * 0.78 * math.cos(ang), oy + L * 0.78 * math.sin(ang))
        pts = [(ox, oy), (m1[0] + nx * wdt, m1[1] + ny * wdt), (m2[0] + nx * wdt * 0.8, m2[1] + ny * wdt * 0.8), tip,
               (m2[0] - nx * wdt * 0.5, m2[1] - ny * wdt * 0.5), (m1[0] - nx * wdt * 0.6, m1[1] - ny * wdt * 0.6)]
        m = mask_poly(pts)
        shade(cv, m, ramp, lambda x, y: base + math.hypot(x - ox, y - oy) / L * (1.05 - base))
        # 羽轴
        for t in range(4, int(L * 0.85)):
            cv.set(round(ox + t * math.cos(ang)), round(oy + t * math.sin(ang)), ramp[max(0, min(len(ramp) - 1, int((base + t / L) * (len(ramp) - 1)) - 1))])
    def bez(t, P0, P1, P2):
        return ((1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0],
                (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1])
    for side in (-1, 1):
        S0, C0, E0 = (CX + side * 6, CY - 12), (CX + side * 30, CY - 8), (CX + side * 44, CY - 48)
        N = 9
        for i in range(N - 1, -1, -1):
            t = i / (N - 1)
            bx, by = bez(0.12 + t * 0.88, S0, C0, E0)
            dg = 78 - t * 150                     # 下垂 → 外翻上扬
            ang = math.radians(dg) if side > 0 else math.radians(180 - dg)
            L = 18 + t * 26 - (6 if i == N - 1 else 0)
            feather(bx, by, ang, L, 5 + t * 2, FIRE, 0.05)
        # 覆羽：沿翼骨的粗带 + 鳞片
        arm = mask_draw(lambda d, S0=S0, C0=C0, E0=E0: d.line([bez(k / 12, S0, C0, E0) for k in range(13)], fill=255, width=9, joint='curve'))
        shade(cv, arm, DEEP, lambda x, y: 0.28 + (CY - y) / 160)
        for k in range(1, 11):
            x, y = bez(k / 11, S0, C0, E0)
            for dx in range(-2, 3): cv.set(round(x) + dx, round(y) + 3 - abs(dx) // 2, DEEP[2])
            cv.set(round(x), round(y) - 2, DEEP[5])
    # 尾焰：五条波浪火舌
    for k, (tx, L, w0) in enumerate(((-26, 56, 6), (26, 56, 6), (-13, 70, 8), (13, 70, 8), (0, 82, 9))):
        pts_l, pts_r = [], []
        for s_ in range(0, L + 1, 2):
            t = s_ / L; wob = math.sin(t * 6.5 + k * 1.7) * 5 * t
            cx_ = CX + tx * t + wob; wdt = w0 * (1 - t) ** 0.8 + 0.6
            pts_l.append((cx_ - wdt, CY + 8 + s_)); pts_r.append((cx_ + wdt, CY + 8 + s_))
        m = mask_poly(pts_l + pts_r[::-1])
        shade(cv, m, FIRE, lambda x, y, L=L: 0.78 - (y - CY - 8) / L * 0.7)
        # 尾端火珠
        ex, ey = round(pts_l[-1][0] + 0.6), round(pts_l[-1][1])
        for j, c in enumerate((FIRE[3], FIRE[2], FIRE[1])): cv.set(ex + (k % 2) * 2 - 1, ey + 4 + j * 3, c)
    # 身体
    body = mask_poly([(CX, CY - 22), (CX + 9, CY - 10), (CX + 8, CY + 6), (CX, CY + 18), (CX - 8, CY + 6), (CX - 9, CY - 10)])
    shade(cv, body, FIRE, lambda x, y: 1.15 - abs(x - CX) / 16 - (y - CY + 22) / 110)
    for k in range(4):
        for dx in range(-4 + k, 5 - k): cv.set(CX + dx, CY - 8 + k * 5 + abs(dx) // 2, FIRE[3])
    # 冠羽
    for dx, L, lean in ((-5, 14, -6), (0, 19, -1), (5, 14, 5)):
        m = mask_poly([(CX + dx - 2, CY - 28), (CX + dx + lean, CY - 28 - L), (CX + dx + 2, CY - 28)])
        shade(cv, m, FIRE, vgrad(m, 1.0, 0.5))
        cv.set(CX + dx + lean, CY - 28 - L - 1, FIRE[5])
    head = mask_poly([(CX - 7, CY - 31), (CX + 7, CY - 31), (CX + 8, CY - 26), (CX + 3, CY - 19), (CX - 3, CY - 19), (CX - 8, CY - 26)])
    shade(cv, head, FIRE, vgrad(head, 1.0, 0.55))
    beak = mask_poly([(CX - 2, CY - 21), (CX + 2, CY - 21), (CX, CY - 14)])
    shade(cv, beak, [hx('#6a3a08'), hx('#c08020'), hx('#fff0a0')], vgrad(beak), outline=hx('#3a0608'))
    for sgn in (-1, 1):  # 斜眼，凌厉
        for (dx, dy) in ((2, -27), (3, -27), (4, -26), (2, -26), (3, -26), (5, -25)):
            cv.set(CX + sgn * dx, CY + dy, hx('#2a0404'))
        cv.set(CX + sgn * 3, CY - 27, hx('#ffffff'))
    frame(cv, hx('#e8402a'), hx('#ffb0a0'), hx('#8a1a12'), hx('#1c060a'))
    return cv

# =====================================================================
# 3) 翡翠幸运：花色菱格底纹 + 四叶草 + 金币 + 翻滚骰子
# =====================================================================
SUITS = {
    'S': ['..#..', '.###.', '#####', '#.#.#', '..#..'],
    'H': ['.#.#.', '#####', '#####', '.###.', '..#..'],
    'D': ['..#..', '.###.', '#####', '.###.', '..#..'],
    'C': ['.###.', '.###.', '#####', '#.#.#', '..#..'],
}
def draw_clover():
    cv = Canvas(); rnd = random.Random(3)
    A, B, Cc = hx('#0b2a22'), hx('#0f3a2e'), hx('#16503f')
    def bg(x, y):
        u, v = (x + y) // 13, (x - y + 400) // 13
        return B if (u + v) % 2 == 0 else A
    fill_bg(cv, bg)
    # 菱格中心花色
    keys = 'SHDC'
    for u in range(0, 30):
        for v in range(0, 50):
            if (u + v) % 2: continue
            x = (u * 13 + 6 + v * 13 + 6 - 400) // 2; y = (u * 13 + 6 - (v * 13 + 6 - 400)) // 2
            x = round(((u + .5) * 13 + (v + .5) * 13 - 400) / 2); y = round(((u + .5) * 13 - (v + .5) * 13 + 400) / 2)
            if not (8 <= x < W - 8 and 8 <= y < H - 8): continue
            g = SUITS[keys[(u + v // 2) % 4]]
            for j, row in enumerate(g):
                for i, ch in enumerate(row):
                    if ch == '#': cv.set(x - 2 + i, y - 2 + j, Cc)
    # 柔光圆
    for y in range(H):
        for x in range(W):
            r = math.hypot(x - CX, y - CY)
            if r < 60 and (BAYER[y & 3][x & 3] / 16) < (1 - r / 60) * 0.7:
                cv.set(x, y, hx('#1b5c46') if r > 30 else hx('#237256'))
    GRN = [hx(c) for c in ['#0c3a20', '#17602e', '#24903e', '#46c052', '#8ae66a', '#d6ffb0']]
    # 茎
    stem = mask_draw(lambda d: d.line([(CX, CY), (CX + 8, CY + 32), (CX + 20, CY + 54)], fill=255, width=4))
    shade(cv, stem, GRN, vgrad(stem, 0.7, 0.3))
    # 四片心形叶
    leaves = []
    for k in range(4):
        ang = math.radians(-90 + k * 90 + 0)
        def f(x, y, ang=ang):
            u, v = rot(x - CX, y - CY, -ang)
            return (math.hypot(u - 23, v - 10) <= 12 or math.hypot(u - 23, v + 10) <= 12 or
                    (0 <= u <= 24 and abs(v) <= u * 0.95))
        leaves.append(mask_fn(f))
    allm = m_or(*leaves)
    shade(cv, allm, GRN, lambda x, y: 1.0 - (math.hypot(x - CX + 12, y - CY + 12) / 70))
    # 叶间分隔（对角线暗缝）
    for k in range(4):
        ang = math.radians(-45 + k * 90)
        for t in range(6, 40):
            x, y = rot(t, 0, ang, CX, CY); x, y = round(x), round(y)
            if inside(allm, x, y):
                cv.set(x, y, OUTLINE if t > 12 else GRN[0])
                if inside(allm, x + 1, y): cv.set(x + 1, y, GRN[0])
    # 叶脉
    for k in range(4):
        ang = math.radians(-90 + k * 90)
        for t in range(4, 32):
            x, y = rot(t, 0, ang, CX, CY); cv.set(round(x), round(y), GRN[4] if t < 18 else GRN[3])
        for t in range(6, 28, 2):
            for s in (-1, 1):
                x, y = rot(t + 3, s * (t * 0.35), ang, CX, CY); cv.set(round(x), round(y), GRN[3])
    # 叶片高光点
    for k in range(4):
        ang = math.radians(-90 + k * 90)
        for (u, v) in ((27, -15), (26, -16), (28, -14), (27, -14)):
            x, y = rot(u, v, ang, CX, CY); cv.set(round(x), round(y), GRN[5])
    # 金币
    coin = mask_ellipse(CX, CY, 9, 9)
    shade(cv, coin, GOLD, diag(coin, 1.0, 0.1))
    inner = m_sub(mask_ellipse(CX, CY, 6, 6), mask_ellipse(CX, CY, 5, 5))
    for y in range(H):
        for x in range(W):
            if inner[y][x]: cv.set(x, y, GOLD[2])
    for dx, dy in ((0, -3), (-1, -1), (0, -1), (1, -1), (-3, 0), (-2, 0), (-1, 0), (0, 0), (1, 0), (2, 0), (3, 0), (-1, 1), (1, 1), (-2, 2), (2, 2), (0, 1), (0, -2)):
        cv.set(CX + dx, CY + dy, GOLD[5])
    # 骰子
    WHT = [hx(c) for c in ['#6a7a86', '#9fb0ba', '#d0dce2', '#f2f8fa', '#ffffff']]
    def die(cx, cy, s, ang, pips, pipcol):
        h = s / 2
        pts = [rot(px, py, ang, cx, cy) for px, py in ((-h, -h), (h, -h), (h, h), (-h, h))]
        # 侧面厚度
        side = mask_poly([(x + 3, y + 3) for x, y in pts]); shade(cv, side, WHT[:2], lambda x, y: 0.5, rim=False)
        m = mask_poly(pts); shade(cv, m, WHT, diag(m, 1.0, 0.35))
        g = s / 4
        for (pu, pv) in pips:
            x, y = rot(pu * g, pv * g, ang, cx, cy); x, y = round(x), round(y)
            sz = 3 if len(pips) == 1 else 2
            for dx in range(sz):
                for dy in range(sz): cv.set(x + dx - sz // 3, y + dy - sz // 3, pipcol)
            cv.set(x, y, tuple(min(255, c + 70) for c in pipcol))
    die(CX - 42, CY - 60, 24, math.radians(-16), [(-1, -1), (0, 0), (1, 1), (-1, 1), (1, -1)], hx('#1a1a2a'))
    die(CX + 42, CY + 62, 24, math.radians(18), [(0, 0)], hx('#d02838'))
    # 星光
    for (x, y, a) in ((CX + 38, CY - 46, 3), (CX - 40, CY + 44, 3), (CX - 22, CY - 34, 1), (CX + 26, CY + 30, 1), (CX + 18, CY - 62, 2), (CX - 16, CY + 64, 2)):
        sparkle(cv, x, y, hx('#ffe27a'), a)
    frame(cv, hx('#30c060'), hx('#c8ffb8'), hx('#16602e'), hx('#082018'))
    return cv

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    ims = []
    for name, fn in (('star', draw_star), ('phoenix', draw_phoenix), ('clover', draw_clover)):
        p = os.path.join(OUT, f'card_back_{name}.png'); ims.append(fn().save(p)); print('wrote', p)
    sheet = Image.new('RGB', (W * SCALE * 3 + 40, H * SCALE + 20), (30, 30, 36))
    for i, im in enumerate(ims): sheet.paste(im, (10 + i * (W * SCALE + 10), 10))
    sp = os.environ.get('CB_PREVIEW')
    if sp: sheet.save(sp); print('preview', sp)
