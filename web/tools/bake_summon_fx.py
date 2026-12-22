#!/usr/bin/env python3
"""汎用の召喚エフェクトの質感を、透過WebPに焼き込む(EFFECTS.md の3)。ゲーム実行中には使わない。
使い方: python3 web/tools/bake_summon_fx.py   → web/public/fx/sg_*.webp
参考動画の見た目(円形の盤・細かい放射の繊維・花びら状の模様・ガラス球の輪・長い弧)を、乱数と数式から作る(動画のコマを切り抜いたものではない)。"""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'fx')
N = 1024
OUT_SIZE = 512  # 出力は512px(スマホのメモリと描画の負担を減らす。表示は最大でも約350px)
rng = np.random.default_rng(20261221)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
cx = cy = (N - 1) / 2
X = (xx - cx) / (N / 2); Y = (yy - cy) / (N / 2)
R = np.hypot(X, Y); TH = np.arctan2(Y, X)  # R: 0〜1(画像の端)

def save(name, L, size=N):
    """L: 光の量(H,W,3, 0〜)。明るさをアルファに、色は割って戻す(重ねると加算に近い見た目になる)"""
    L = np.clip(L, 0, None)
    a = np.clip(L.max(axis=2), 0, 1)
    rgb = np.clip(L / np.maximum(a[..., None], 1e-4), 0, 1)
    img = np.dstack([rgb, a])
    im = Image.fromarray((img * 255).astype(np.uint8), 'RGBA')
    if size == N: size = OUT_SIZE
    if size != N: im = im.resize((size, size), Image.LANCZOS)
    im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=92, method=6, exact=True)
    print(name, os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'KB')

def polar_noise(nth, nr, rscale, sig=(0.6, 2.0), seed=0):
    """角度方向に細かく・半径方向に長く伸びた雑音(放射状の繊維)。角度は一周でつながる"""
    g = np.random.default_rng(seed).random((nth, nr)).astype(np.float32)
    g = gaussian_filter(g, sig, mode=('wrap', 'nearest'))
    g = (g - g.min()) / (g.max() - g.min())
    th = ((TH / (2 * np.pi)) % 1.0) * nth
    rr = np.clip(R * rscale, 0, nr - 1.001)
    return map_coordinates(g, [th, rr], order=1, mode='wrap')

def fbm(scale, octaves=4, seed=0):
    g = np.random.default_rng(seed)
    out = np.zeros((N, N), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        n = max(2, int(scale * 2 ** o))
        a = zoom(g.random((n, n)).astype(np.float32), N / n, order=3)[:N, :N]
        out += a * amp; tot += amp; amp *= 0.5
    out /= tot
    return (out - out.min()) / (out.max() - out.min())

def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

def col(r, g, b): return np.array([r, g, b], np.float32) / 255

# ---- ①光の玉(細かい放射と、尾の細いもや) ----
def orb():
    core = np.exp(-(R / 0.14) ** 2) + 0.45 * np.exp(-(R / 0.3) ** 2)
    fib = polar_noise(360, 40, 40, (0.7, 2.5), 1)
    rays = (0.35 + 0.9 * fib) * np.exp(-(R / 0.36) ** 2) * (R > 0.02)
    shell = np.exp(-((R - 0.3) / 0.025) ** 2) * (0.5 + 0.5 * np.cos(TH * 2 + 1)) * 0.55
    L = (core + rays)[..., None] * col(255, 246, 214) + shell[..., None] * col(190, 220, 255)
    # 尾: 左下へ細くたなびく青白いもや
    tx = X + 0.18; ty = Y - 0.22
    tail = np.exp(-((tx * 0.9 + ty * 0.8) ** 2) / 0.002) * smooth(0.0, 0.12, -tx) * np.exp(-((tx ** 2 + ty ** 2) / 0.05))
    L += tail[..., None] * col(180, 210, 255) * 0.5
    save('sg_orb', L * 1.1)

# ---- ②③円形の盤(クリーム / 緑) ----
def disc(name, center, mid, rim, petals=0, seed=3):
    r = R / 0.84  # 盤の半径 = 画像の84%
    inside = smooth(1.04, 0.7, r)  # 縁は輪郭線にせず、外へなだらかにとける
    fib = polar_noise(540, 60, 90, (0.6, 3.5), seed)           # 放射状の繊維
    cell = fbm(48, 3, seed + 1)                                  # 細かいまだら
    base = center * (1 - smooth(0, 0.8, r))[..., None] + mid * smooth(0, 0.8, r)[..., None]
    k = 0.22 if not petals else 0.3
    tex = (1 - k / 2 + k * fib) * (0.9 + 0.2 * cell)
    L = base * (tex * (1.3 - 0.3 * r))[..., None]
    if petals:  # 花びら状に明暗(外へ行くほど、花びらの間が暗く抜ける)
        w = 0.5 + 0.5 * np.cos(TH * petals / 2 * 2)
        w = gaussian_filter(w, 1.2)
        gap = 1 - smooth(0.45, 1.0, r) * (1 - w) * 0.28
        L *= gap[..., None]
    rimm = np.exp(-((r - 0.9) / 0.14) ** 2)
    L += rimm[..., None] * rim * (0.22 + 0.2 * fib[..., None])
    core = np.exp(-(r / 0.12) ** 2)[..., None] * col(255, 255, 255) * 0.9
    L = L * inside[..., None] + core * inside[..., None]
    save(name, L)

# ---- ③④中心からの細い放射線 ----
def burst():
    th = TH
    L = np.zeros((N, N), np.float32)
    for i in range(110):
        a0 = rng.uniform(-np.pi, np.pi); w = rng.uniform(0.0015, 0.006); ln = rng.uniform(0.25, 1.0); br = rng.uniform(0.35, 1.0)
        d = np.angle(np.exp(1j * (th - a0)))
        L += br * np.exp(-(d / w) ** 2) * smooth(ln, ln * 0.55, R) * smooth(0.03, 0.12, R)
    L = np.clip(L, 0, 1.2)
    rgb = L[..., None] * col(255, 255, 255)
    rgb += (L * np.exp(-(R / 0.3) ** 2))[..., None] * col(190, 255, 215) * 0.3
    save('sg_burst', rgb)

# ---- ④中心の青緑の点(十字と八方の光) ----
def core():
    c = np.exp(-(R / 0.05) ** 2) * 1.5 + np.exp(-(R / 0.16) ** 2) * 0.6
    sp = np.zeros((N, N), np.float32)
    for a in np.arange(0, np.pi, np.pi / 4):
        d = np.angle(np.exp(1j * (TH - a))); d = np.minimum(np.abs(d), np.pi - np.abs(d))
        sp += np.exp(-(d / 0.012) ** 2) * np.exp(-(R / (0.45 if a % (np.pi / 2) < 1e-3 else 0.25)))
    L = (c + sp * 0.7)[..., None] * col(210, 255, 240) + (np.exp(-(R / 0.22) ** 2) * 0.7)[..., None] * col(90, 230, 220)
    save('sg_core', L)

# ---- ガラス球の輪(虹色のふち・内側のやわらかい光・ハイライトの弧) ----
def bubble():
    r = R / 0.92
    rim = np.exp(-((r - 0.96) / 0.05) ** 2) * 0.4
    glow_in = smooth(0.55, 1.0, r) * smooth(1.08, 0.98, r) * 0.3
    hue = 0.5 + 0.5 * np.cos(TH * 2 + 0.6)
    tint = hue[..., None] * col(190, 235, 255) + (1 - hue[..., None]) * col(255, 236, 190)
    L = (rim * 1.0 + glow_in)[..., None] * tint
    for a0, span, rr, wd, br in [(-2.2, 1.1, 0.88, 0.012, 1.0), (0.7, 0.8, 0.86, 0.01, 0.8), (2.5, 0.6, 0.9, 0.008, 0.9)]:
        d = np.angle(np.exp(1j * (TH - a0)))
        L += (np.exp(-((r - rr) / (wd * 2.2)) ** 2) * smooth(span, span * 0.3, np.abs(d)) * br * 0.5)[..., None] * col(255, 255, 255)
    save('sg_bubble', L)

# ---- 長い細い弧(先が細くなる白い筋。ところどころ虹色) ----
def arcs():
    L = np.zeros((N, N, 3), np.float32)
    for i in range(5):
        rad = rng.uniform(0.35, 0.95); ctr = rng.uniform(-0.25, 0.25, 2)
        a0 = rng.uniform(-np.pi, np.pi); span = rng.uniform(0.8, 2.4)
        rr = np.hypot(X - ctr[0], Y - ctr[1]); th = np.arctan2(Y - ctr[1], X - ctr[0])
        d = np.angle(np.exp(1j * (th - a0))) / span
        taper = np.clip(1 - np.abs(d * 2 - 1) ** 1.5, 0, 1) * (d > 0) * (d < 1) if False else np.clip(1 - np.abs(d) ** 2, 0, 1) * (np.abs(d) < 1)
        wd = rng.uniform(0.0025, 0.006)
        line = np.exp(-((rr - rad) / wd) ** 2) * taper
        tint = np.array([1, 1, 1], np.float32) if i % 3 else np.array([0.8, 1.0, 0.9], np.float32)
        L += line[..., None] * tint * rng.uniform(0.6, 1.0)
    save('sg_arcs', L)

# ---- 青灰色のもや ----
def haze():
    n1 = fbm(6, 4, 11)
    m = smooth(1.0, 0.25, R / 0.9) * (0.45 + 0.7 * n1)
    L = m[..., None] * col(150, 178, 205) * 0.8
    save('sg_haze', L, 512)

# ---- 光の粒(四方に伸びる星) ----
def spark():
    c = np.exp(-(R / 0.07) ** 2) * 1.4 + (np.exp(-(np.abs(X) / 0.012) ** 2) * np.exp(-np.abs(Y) / 0.35) + np.exp(-(np.abs(Y) / 0.012) ** 2) * np.exp(-np.abs(X) / 0.35)) * 0.9
    L = c[..., None] * col(255, 244, 200)
    save('sg_spark', L, 128)

# ---- 【物理】被弾(参考動画のコマ送りから): ①ぎざぎざの白い爆発 → ②太い放射の光条のある円盤 → ③虹色の細長い光条 → ④緑金のもや ----
def ang_noise(nth, seed, sig):
    g = np.random.default_rng(seed).random(nth).astype(np.float32)
    g = gaussian_filter(g, sig, mode='wrap'); g = (g - g.min()) / (g.max() - g.min())
    return g

def hit_splat():
    th = ((TH / (2 * np.pi)) % 1.0) * 1440
    def n1(seed, sig): return np.interp(th, np.arange(1441), np.append(ang_noise(1440, seed, sig), ang_noise(1440, seed, sig)[0]))
    rad = 0.3 + 0.11 * n1(1, 40) + 0.07 * n1(2, 9) + 0.05 * n1(3, 2.5)
    for k in range(26):  # ところどころ長いとげ
        a0 = rng.uniform(0, 2 * np.pi); wd = rng.uniform(0.012, 0.03); ln = rng.uniform(0.06, 0.2)
        d = np.angle(np.exp(1j * (TH - a0))); rad = rad + ln * np.exp(-(d / wd) ** 2)
    inside = smooth(rad + 0.012, rad - 0.012, R)
    mott = fbm(30, 3, 41)
    white = inside * (0.9 + 0.1 * mott)
    edge = np.exp(-((R - rad) / 0.03) ** 2) * 0.5
    glow = np.exp(-np.maximum(R - rad, 0) / 0.05) * smooth(0, 0.01, R - rad + 0.02) * 0.5
    L = white[..., None] * col(255, 255, 255) + (edge + glow)[..., None] * col(190, 220, 255)
    L += (inside * np.maximum(mott - 0.62, 0) * 1.2)[..., None] * col(200, 215, 255) * 0.6  # 白の中の、わずかな青みの斑
    for i in range(70):  # 外へ飛ぶ細かい光の筋
        a0 = rng.uniform(-np.pi, np.pi); w = rng.uniform(0.002, 0.006); ln = rng.uniform(0.4, 0.95)
        d = np.angle(np.exp(1j * (TH - a0)))
        L += (np.exp(-(d / w) ** 2) * smooth(ln, ln * 0.6, R) * smooth(0.3, 0.5, R) * rng.uniform(0.3, 0.9))[..., None] * col(255, 250, 240)
    save('hb_splat', L)

def hit_disc():
    r = R / 0.62  # 円盤の半径は画像の62%(外に細かい光条を出すため)
    fib = polar_noise(540, 50, 70, (0.6, 2.5), 21)
    n = 40  # 太い三角の光条(長短を交互に)
    w = np.abs(np.cos(TH * n / 2))
    wedge = smooth(0.15, 0.85, w ** 0.8)
    longr = 0.55 + 0.45 * (0.5 + 0.5 * np.cos(TH * n / 2 * 0.5 * 2 + 0.7))
    spike = smooth(1.0, 0.0, np.clip(R / (0.62 * (0.82 + 0.3 * wedge)), 0, 1)) 
    inside = smooth(1.0, 0.94, r)
    body = (0.6 + 0.4 * wedge)[..., None] * col(255, 244, 214) * (0.85 + 0.2 * fib[..., None])
    L = inside[..., None] * body * (0.65 + 0.7 * np.exp(-(r / 0.5) ** 2))[..., None]
    L += (np.exp(-(r / 0.22) ** 2) * 1.2)[..., None] * col(255, 255, 255) * inside[..., None]
    rimm = np.exp(-((r - 0.98) / 0.09) ** 2) * (0.7 + 0.3 * fib)
    L += (rimm * 0.18)[..., None] * col(255, 214, 150)
    L += (np.exp(-((r - 1.05) / 0.25) ** 2) * 0.16)[..., None] * col(255, 200, 130)
    for i in range(150):  # 円盤の外へ伸びる細かい光条
        a0 = rng.uniform(-np.pi, np.pi); wd = rng.uniform(0.002, 0.005); ln = rng.uniform(0.7, 1.0)
        d = np.angle(np.exp(1j * (TH - a0)))
        L += (np.exp(-(d / wd) ** 2) * smooth(ln, 0.64, R) * smooth(0.5, 0.64, R) * rng.uniform(0.3, 0.9))[..., None] * col(255, 244, 220)
    save('hb_disc', L)

def hit_prism():
    L = np.zeros((N, N, 3), np.float32)
    pal = [col(255, 170, 215), col(150, 230, 255), col(170, 255, 190), col(210, 170, 255), col(255, 240, 150), col(255, 255, 255)]
    for i in range(46):
        a0 = rng.uniform(-np.pi, np.pi); wd = rng.uniform(0.003, 0.011); ln = rng.uniform(0.35, 1.0); br = rng.uniform(0.5, 1.0)
        d = np.angle(np.exp(1j * (TH - a0)))
        tint = pal[i % len(pal)] * 0.8 + 0.2
        line = np.exp(-(d / wd) ** 2) * smooth(ln, ln * 0.45, R) * smooth(0.06, 0.2, R)
        L += (line * br)[..., None] * tint
        L += (np.exp(-(d / (wd * 0.35)) ** 2) * smooth(ln, ln * 0.45, R) * smooth(0.06, 0.2, R) * br * 0.7)[..., None]
    halo = np.exp(-((R - 0.42) / 0.14) ** 2) * 0.22
    L += halo[..., None] * col(255, 200, 225)
    save('hb_prism', L)

def hit_haze():
    n1 = fbm(7, 4, 51); n2 = fbm(20, 3, 52)
    m = smooth(1.0, 0.2, R / 0.85) * (0.3 + 0.8 * n1)
    tint = (n2[..., None] * col(210, 235, 110) + (1 - n2[..., None]) * col(120, 200, 150))
    L = m[..., None] * tint * 0.75
    for i in range(140):  # 小さな光の粒
        px, py = rng.normal(0, 0.28, 2); sz = rng.uniform(0.004, 0.011)
        L += (np.exp(-((X - px) ** 2 + (Y - py) ** 2) / sz ** 2) * rng.uniform(0.5, 1.2))[..., None] * col(235, 255, 190)
    save('hb_haze', L)

# ---- 【必殺】(参考動画「必殺」のコマ送りから): 黒紫の球 → 白く濁った雲 → 白い爆発とガラスの破片 → 紫のもや ----
def save_solid(name, L, base, inside, opaque=0.95):
    """中が暗い(ほぼ黒の)ものは、明るさをアルファにすると透けてしまうので、中身は不透明にして、光は上に足す"""
    L = np.clip(L, 0, None); lum = np.clip(L.max(axis=2), 0, 1)
    body = inside * opaque
    a = np.clip(np.maximum(body, lum), 0, 1)
    rgb = np.clip((base[None, None, :] * body[..., None] + L) / np.maximum(a[..., None], 1e-4), 0, 1)
    im = Image.fromarray((np.dstack([rgb, a]) * 255).astype(np.uint8), 'RGBA').resize((OUT_SIZE, OUT_SIZE), Image.LANCZOS)
    im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=92, method=6, exact=True)
    print(name, os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'KB')

def blob_radius(base, amp, seed):
    th = ((TH / (2 * np.pi)) % 1.0) * 1440
    g = np.append(ang_noise(1440, seed, 30), ang_noise(1440, seed, 30)[0])
    g2 = np.append(ang_noise(1440, seed + 1, 8), ang_noise(1440, seed + 1, 8)[0])
    return base + amp * (np.interp(th, np.arange(1441), g) - 0.5) + amp * 0.5 * (np.interp(th, np.arange(1441), g2) - 0.5)

def fin_orb(name, hot):
    r = R / 0.8
    inside = smooth(1.02, 0.9, r)
    neb = fbm(14, 4, 61); fine = fbm(60, 2, 62)
    # 中は、ほぼ黒の紫。縁へ向かって、星雲のような紫が濃くなる
    core = 0.0 + (smooth(0.25 if hot else 0.35, 0.95, r) * (0.18 + 0.55 * neb))
    L = core[..., None] * col(120, 50, 215) + (smooth(0.4, 1.0, r) * 0.08)[..., None] * col(40, 10, 90)
    # 縁の光: 通常は赤紫(255,110,235)、できたては白
    rimw = 0.30 if hot else 0.16
    rim = np.exp(-((r - (0.86 if hot else 0.93)) / rimw) ** 2) * smooth(0.45, 0.9, r)
    rimcol = col(255, 236, 255) if hot else col(255, 112, 236)
    L += (rim * (0.9 if hot else 0.75) * (0.8 + 0.4 * fine))[..., None] * rimcol
    L += (np.exp(-((r - 1.0) / 0.1) ** 2) * (0.6 if hot else 0.45))[..., None] * col(255, 160, 245)
    # 中の小さな星
    for i in range(70):
        a = rng.uniform(0, 2 * np.pi); rr = rng.uniform(0.1, 0.9); sz = rng.uniform(0.004, 0.009)
        px, py = rr * 0.8 * np.cos(a), rr * 0.8 * np.sin(a)
        L += (np.exp(-((X - px) ** 2 + (Y - py) ** 2) / sz ** 2) * rng.uniform(0.4, 1.0))[..., None] * col(225, 205, 255)
    L *= smooth(1.25, 0.9, r)[..., None]
    # 中身は、ほぼ黒の紫で不透明。輪郭線にせず、縁の光が球の外へ少しにじむ
    save_solid(name, L, col(8, 0, 20), inside, 0.96)

def fin_pale():
    rad = blob_radius(0.64, 0.12, 71)
    inside = smooth(rad + 0.05, rad - 0.05, R)
    neb = fbm(10, 4, 72); fine = fbm(50, 2, 73)
    t = np.clip(R / np.maximum(rad, 0.05), 0, 1)
    c = col(88, 64, 150) * (1 - t[..., None]) + col(214, 200, 244) * t[..., None]
    L = inside[..., None] * c * (0.7 + 0.5 * neb[..., None]) * (0.9 + 0.2 * fine[..., None])
    L += (np.exp(-((R - rad) / 0.07) ** 2) * 0.18)[..., None] * col(206, 214, 255)
    save_solid('fn_pale', L, col(0, 0, 0), inside * 0.0, 0.0)
    # (上の L は、中身の色を含んでいる。不透明にするため、色と不透明度を別に作り直す)
    a = np.clip(np.maximum(inside * 0.93, np.clip(L.max(axis=2), 0, 1)), 0, 1)
    rgb = np.clip(L / np.maximum(inside[..., None] * 0.93, 0.05), 0, 1) * inside[..., None] + (L * (1 - inside[..., None]))
    Image.fromarray((np.dstack([np.clip(rgb, 0, 1), a]) * 255).astype(np.uint8), 'RGBA').resize((OUT_SIZE, OUT_SIZE), Image.LANCZOS).save(os.path.join(OUT, 'fn_pale.webp'), 'WEBP', quality=92, method=6, exact=True)

def fin_burst():
    rad = blob_radius(0.34, 0.05, 81)
    inside = smooth(rad + 0.04, rad - 0.04, R)
    neb = fbm(12, 3, 82)
    L = inside[..., None] * (col(255, 252, 255) * (0.78 + 0.22 * neb[..., None]))
    L += (np.exp(-np.maximum(R - rad, 0) / 0.07) * (R > rad) * 0.55)[..., None] * col(225, 215, 255)
    for i in range(60):
        a0 = rng.uniform(-np.pi, np.pi); w = rng.uniform(0.003, 0.009); ln = rng.uniform(0.45, 1.0)
        d = np.angle(np.exp(1j * (TH - a0)))
        L += (np.exp(-(d / w) ** 2) * smooth(ln, ln * 0.55, R) * smooth(0.22, 0.4, R) * rng.uniform(0.4, 1.0))[..., None] * col(255, 250, 255)
    save('fn_burst', L)

def fin_shards():
    S = 1024; cell = 256
    sheet = np.zeros((S, S, 4), np.float32)
    pal = [((255, 255, 255), (255, 205, 240)), ((255, 255, 255), (190, 235, 255)), ((245, 235, 255), (200, 180, 255)), ((255, 255, 255), (255, 240, 190)), ((215, 246, 255), (255, 200, 232))]
    yy2, xx2 = np.mgrid[0:cell, 0:cell].astype(np.float32)
    for k in range(16):
        n = int(rng.integers(3, 6)); ang = np.sort(rng.uniform(0, 2 * np.pi, n)); rr = rng.uniform(0.35, 0.95, n) * 0.46 * cell
        pts = np.stack([cell / 2 + rr * np.cos(ang), cell / 2 + rr * np.sin(ang)], 1)
        from matplotlib.path import Path
        path = Path(pts); P = np.stack([xx2.ravel(), yy2.ravel()], 1)
        m = path.contains_points(P).reshape(cell, cell).astype(np.float32); m = gaussian_filter(m, 0.7)
        c0, c1 = pal[k % len(pal)]; g = (xx2 + yy2) / (2 * cell)
        rgb = np.stack([c0[i] / 255 * (1 - g) + c1[i] / 255 * g for i in range(3)], -1)
        edge = np.clip(m - gaussian_filter(m, 3), 0, 1) * 2
        rgb = np.clip(rgb + edge[..., None] * 0.4, 0, 1)
        cx, cy = (k % 4) * cell, (k // 4) * cell
        sheet[cy:cy + cell, cx:cx + cell, :3] = rgb; sheet[cy:cy + cell, cx:cx + cell, 3] = m * 0.96
    Image.fromarray((sheet * 255).astype(np.uint8), 'RGBA').resize((OUT_SIZE, OUT_SIZE), Image.LANCZOS).save(os.path.join(OUT, 'fn_shards.webp'), 'WEBP', quality=92, method=6, exact=True)
    print('fn_shards ok')

def fin_mist():
    n1 = fbm(7, 4, 91); n2 = fbm(18, 3, 92)
    m = smooth(1.0, 0.18, R / 0.88) * (0.25 + 0.85 * n1)
    L = m[..., None] * (n2[..., None] * col(120, 70, 190) + (1 - n2[..., None]) * col(70, 40, 130)) * 0.9
    for i in range(110):
        px, py = rng.normal(0, 0.27, 2); sz = rng.uniform(0.003, 0.009)
        L += (np.exp(-((X - px) ** 2 + (Y - py) ** 2) / sz ** 2) * rng.uniform(0.5, 1.2))[..., None] * col(235, 225, 255)
    save('fn_mist', L)


# ---- 【魔法】被弾(参考動画「魔法500以上/未満」): ①発動側に紫の魔法陣と光の玉 → ②光の柱が相手へ伸びる → ③相手に星形の光条の爆発 → ④紫のもやと回る弧が残って薄れる ----
mrng = np.random.default_rng(20261222)  # 魔法用の乱数(ほかの画像が変わらないように、別に持つ)
VIO = col(150, 96, 255); LAV = col(205, 178, 255); WHT = col(250, 244, 255); DEEP = col(88, 40, 190)

def save_rect(name, L, w, h):
    L = np.clip(L, 0, None); a = np.clip(L.max(axis=2), 0, 1)
    rgb = np.clip(L / np.maximum(a[..., None], 1e-4), 0, 1)
    im = Image.fromarray((np.dstack([rgb, a]) * 255).astype(np.uint8), 'RGBA').resize((w, h), Image.LANCZOS)
    im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=92, method=6, exact=True); print(name, os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'KB')

def _line(d, wd):  # 細い線(距離dの、なだらかな山)
    return np.exp(-(d / wd) ** 2)

def _seg(ax, ay, bx, by, wd):  # 線分までの距離から作る細い線
    px, py = X - ax, Y - ay; vx, vy = bx - ax, by - ay
    t = np.clip((px * vx + py * vy) / (vx * vx + vy * vy), 0, 1)
    return _line(np.hypot(px - t * vx, py - t * vy), wd)

def mg_ring():  # 魔法陣(上から見た円。表示のとき、相手のほうへ向けて楕円につぶす): 細い二重の輪・六芒星・六つの頂点の小円・目盛り・文様の弧。線は細く、ほのかな光をまとう
    L = np.zeros((N, N, 3), np.float32)
    CY = col(196, 232, 255)
    for rad, wd, br in [(0.94, 0.0055, 1.0), (0.89, 0.0035, 0.7), (0.74, 0.0045, 0.8), (0.52, 0.0035, 0.6), (0.20, 0.0035, 0.6)]:
        L += (_line(R - rad, wd) * br)[..., None] * LAV
    L += (_line(R - 0.915, 0.05) * 0.2)[..., None] * VIO
    tick = (0.5 + 0.5 * np.cos(TH * 90)) ** 10 * smooth(0.89, 0.895, R) * smooth(0.94, 0.935, R)  # 二重の輪の間の細かい目盛り
    L += (tick * 0.75)[..., None] * LAV
    ang = [np.pi / 2 + k * np.pi / 3 for k in range(6)]  # 六芒星
    V = [(0.74 * np.cos(a_), 0.74 * np.sin(a_)) for a_ in ang]
    star = np.zeros((N, N), np.float32)
    for k in range(6):
        ax, ay = V[k]; bx, by = V[(k + 2) % 6]; star = np.maximum(star, _seg(ax, ay, bx, by, 0.0035))
    L += (star * 0.75)[..., None] * CY
    for ax, ay in V:  # 頂点の小さな円
        L += (_line(np.hypot(X - ax, Y - ay) - 0.07, 0.004) * 0.8)[..., None] * LAV
    rune = (0.5 + 0.5 * np.cos(TH * 14 + 4 * np.cos(TH * 5))) ** 4 * smooth(0.54, 0.56, R) * smooth(0.72, 0.70, R) * (0.4 + 0.6 * fbm(12, 3, 301))  # 輪の間の文様(細い弧の連なり)
    L += (rune * 0.5)[..., None] * CY
    spoke = (0.5 + 0.5 * np.cos(TH * 6 + 0.5)) ** 80 * smooth(0.08, 0.2, R) * smooth(0.5, 0.45, R)
    L += (spoke * 0.55)[..., None] * LAV
    L += (np.exp(-(R / 0.16) ** 2) * 0.55 + np.exp(-(R / 0.5) ** 2) * 0.12)[..., None] * WHT
    L += (smooth(1.0, 0.35, R) * 0.07)[..., None] * VIO  # 面のほのかな色
    save('mg_ring', L)

def mg_rim():  # 魔法陣の外縁で回る明るい太めの輪(にじむ光の帯。部分的に明るい)。動画の輪は、動きのぶん太くにじむ
    L = np.zeros((N, N, 3), np.float32)
    seg = 0.45 + 0.55 * (0.5 + 0.5 * np.cos(TH * 2 + 1.0)) ** 2
    L += (_line(R - 0.94, 0.02) * seg * 1.0)[..., None] * LAV
    L += (_line(R - 0.94, 0.07) * seg * 0.45)[..., None] * VIO
    L += (_line(R - 0.9, 0.012) * (0.5 + 0.5 * np.cos(TH * 3 + 2)) ** 3 * 0.8)[..., None] * WHT
    L *= smooth(1.0, 0.9, R)[..., None]  # 画像の端で切れないように
    save('mg_rim', L)

def mg_petals():  # 魔法陣のまわりを飛ぶ、青紫の細い雫(花びら)8枚。先がとがって、円周の向きに曲がる
    L = np.zeros((N, N, 3), np.float32)
    BL = col(120, 130, 255)
    for k in range(8):
        a0 = k * 2 * np.pi / 8 + mrng.uniform(-0.15, 0.15); r0 = mrng.uniform(0.62, 0.82); ln = mrng.uniform(0.2, 0.32)
        u = np.angle(np.exp(1j * (TH - a0))) / ln  # 円周に沿った位置(-1〜1)
        wdt = 0.03 * np.clip(1 - np.abs(u + 0.25), 0, 1) ** 0.8 + 0.004
        petal = np.exp(-((R - r0 - 0.04 * u * u) / wdt) ** 2) * (np.abs(u) < 1) * np.clip(1 - np.abs(u), 0, 1) ** 0.5
        L += (petal * 1.1)[..., None] * BL + (petal * 0.5)[..., None] * WHT
    save('mg_petals', L)

def mg_runeorbs():  # 魔法陣の中の、六つの丸い光の玉(縁が明るく、中はやわらかい紫)
    L = np.zeros((N, N, 3), np.float32)
    for k in range(6):
        a_ = np.pi / 2 + k * np.pi / 3; ax, ay = 0.74 * np.cos(a_), 0.74 * np.sin(a_)
        d = np.hypot(X - ax, Y - ay)
        L += (np.exp(-(d / 0.07) ** 2) * 0.9 + _line(d - 0.07, 0.012) * 0.8 + np.exp(-(d / 0.17) ** 2) * 0.35)[..., None] * (LAV if k % 2 else VIO)
        L += (np.exp(-(d / 0.025) ** 2))[..., None] * WHT
    save('mg_runeorbs', L)

def mg_lead():  # 飛んでいく光の玉(白い芯・紫の球・明るい縁・短い尾はアニメ側)
    d = R / 0.5
    L = (np.exp(-(R / 0.09) ** 2) * 1.7)[..., None] * WHT + (smooth(0.5, 0.0, R) * 0.7)[..., None] * VIO
    L += (_line(R - 0.3, 0.035) * 0.9)[..., None] * LAV + (np.exp(-(R / 0.5) ** 2) * 0.35)[..., None] * VIO
    save('mg_lead', L)

def mg_orb():  # 発動側の光の玉(白い芯・紫の暈・短い光条)
    fib = polar_noise(360, 40, 40, (0.7, 2.5), 311)
    L = (np.exp(-(R / 0.1) ** 2) * 1.6 + np.exp(-(R / 0.26) ** 2) * 0.7)[..., None] * WHT
    L += (np.exp(-(R / 0.5) ** 2) * 0.55)[..., None] * VIO
    L += ((0.25 + 0.9 * fib) * np.exp(-(R / 0.4) ** 2) * (R > 0.03))[..., None] * LAV * 0.8
    save('mg_orb', L)

def mg_beam():  # 光の柱(縦長。太い芯とやわらかい暈、縦の細い筋)。表示は 横=太さ・縦=長さ に引き伸ばす
    W, H = 256, 1024
    gx = (np.mgrid[0:H, 0:W][1].astype(np.float32) - (W - 1) / 2) / (W / 2)
    gy = np.mgrid[0:H, 0:W][0].astype(np.float32) / (H - 1)
    stripe = zoom(mrng.random((1, 40)).astype(np.float32), (H, W / 40), order=1)[:H, :W]; stripe = gaussian_filter(stripe, (60, 1.2)); stripe = (stripe - stripe.min()) / (stripe.max() - stripe.min())
    core = np.exp(-(gx / 0.3) ** 2); halo = np.exp(-(gx / 0.75) ** 2)
    L = core[..., None] * LAV * (0.8 + 0.25 * stripe[..., None]) + halo[..., None] * VIO * 0.5 + (np.exp(-(gx / 0.8) ** 2) * 0.18)[..., None] * DEEP
    L *= (0.55 + 0.45 * smooth(0, 0.25, gy))[..., None]  # 発動側のほうが明るい(y=0が発動側)
    L *= (smooth(0.0, 0.03, gy) * smooth(1.0, 0.94, gy) * smooth(1.0, 0.55, np.abs(gx)))[..., None]
    save_rect('mg_beam', L, 128, 512)

def mg_glint():  # 当たる直前: 相手の上に、濃い紫の暈と四方へ伸びる白い星
    n = fbm(8, 4, 321)
    halo = smooth(1.0, 0.1, R / 0.8) * (0.55 + 0.7 * n)
    L = halo[..., None] * DEEP * 0.95 + (np.exp(-(R / 0.4) ** 2) * 0.5)[..., None] * VIO
    cross = np.exp(-(np.abs(X) / 0.012) ** 2) * np.exp(-np.abs(Y) / 0.4) + np.exp(-(np.abs(Y) / 0.012) ** 2) * np.exp(-np.abs(X) / 0.4)
    d1 = np.exp(-(np.abs(X - Y) / 0.02) ** 2) * np.exp(-R / 0.25) * 0.6 + np.exp(-(np.abs(X + Y) / 0.02) ** 2) * np.exp(-R / 0.25) * 0.6
    L += ((np.exp(-(R / 0.07) ** 2) * 1.8 + cross * 0.9 + d1)[..., None]) * WHT
    save('mg_glint', L)

def mg_burst():  # 爆発: 青白い芯・細かい無数の光条(長短)・幅広い淡い光の束・大きな紫の暈。輪の線は使わない(光の塊が主役)
    L = np.zeros((N, N, 3), np.float32)
    ICE = col(232, 238, 255)
    for i in range(190):
        a0 = mrng.uniform(-np.pi, np.pi); wd = mrng.uniform(0.0018, 0.008); ln = mrng.uniform(0.3, 1.0); br = mrng.uniform(0.35, 1.0)
        d = np.angle(np.exp(1j * (TH - a0)))
        line = np.exp(-(d / wd) ** 2) * smooth(ln, ln * 0.3, R) * smooth(0.02, 0.1, R)
        L += (line * br)[..., None] * (ICE if i % 3 == 0 else LAV)
    for i in range(34):  # 幅広い、淡い光の束(光の塊感)
        a0 = mrng.uniform(-np.pi, np.pi); wd = mrng.uniform(0.03, 0.09); ln = mrng.uniform(0.35, 0.85)
        d = np.angle(np.exp(1j * (TH - a0)))
        L += (np.exp(-(d / wd) ** 2) * smooth(ln, 0.0, R) * 0.16)[..., None] * VIO
    L += (np.exp(-(R / 0.07) ** 2) * 2.6 + np.exp(-(R / 0.2) ** 2) * 1.3 + np.exp(-(R / 0.36) ** 2) * 0.55)[..., None] * ICE
    edge = smooth(1.0, 0.7, R)[..., None]
    L += ((np.exp(-(R / 0.6) ** 2) * 0.62)[..., None] * VIO + (np.exp(-(R / 0.8) ** 2) * 0.28)[..., None] * DEEP) * edge
    L *= np.where(R[..., None] > 0.7, edge, 1.0)
    save('mg_burst', L)

def mg_smoke():  # 紫のもや: 濃い藍紫の塊に、角ばった明るい薄紫の筋(放射の繊維+渦)・少数の光の粒
    n1 = fbm(5, 5, 331); n2 = fbm(14, 4, 332)
    fib = polar_noise(180, 40, 14, (1.2, 3.0), 335)
    m = smooth(1.0, 0.2, R / 0.9) * (0.4 + 0.8 * n1)
    m = np.clip(m * 1.9, 0, 1)
    INK = col(34, 16, 96)
    tint = n2[..., None] * VIO * 0.5
    L = m[..., None] * tint
    sliv = np.maximum(0.5 * n2 + 0.7 * fib - 0.78, 0) * 3.0 * smooth(0.85, 0.15, R)
    L += sliv[..., None] * LAV * 0.9
    for i in range(40):
        px, py = mrng.normal(0, 0.3, 2); sz = mrng.uniform(0.003, 0.007)
        L += (np.exp(-((X - px) ** 2 + (Y - py) ** 2) / sz ** 2) * mrng.uniform(0.5, 1.2))[..., None] * WHT
    save_solid('mg_smoke', L, INK, m * smooth(0.9, 0.35, R), opaque=0.9)

def mg_arcs():  # 回る弧: 細い輪の一部(太さは先へ向けて細く)を、半径をずらして重ねる
    L = np.zeros((N, N, 3), np.float32)
    for i in range(9):
        rad = mrng.uniform(0.38, 0.9); a0 = mrng.uniform(-np.pi, np.pi); span = mrng.uniform(0.9, 2.6); wd = mrng.uniform(0.012, 0.03)
        d = np.angle(np.exp(1j * (TH - a0))) / span
        taper = np.clip(1 - np.abs(d) ** 1.6, 0, 1) * (np.abs(d) < 1)
        L += (np.exp(-((R - rad) / wd) ** 2) * taper * mrng.uniform(0.5, 1.0))[..., None] * (LAV if i % 2 else VIO) * 1.1
    save('mg_arcs', L)

def mg_dome():  # 発動の直前: 発動側に出る、白くにごった半透明のかまぼこ形の光(中心が明るい)
    ax = np.abs(X) / 0.62; top = np.clip((Y + 0.7) / 1.0, 0, 1)
    body = smooth(1.0, 0.82, np.maximum(ax, np.where(Y < -0.05, np.hypot(X / 0.62, (Y + 0.05) / 0.65), 0))) * smooth(0.78, 0.6, Y)
    edge = smooth(1.0, 0.5, np.maximum(ax, np.where(Y < -0.05, np.hypot(X / 0.62, (Y + 0.05) / 0.65), 0)))
    L = (body * (0.35 + 0.35 * (1 - edge)))[..., None] * col(250, 240, 255)
    L += (np.exp(-(np.hypot(X, Y - 0.05) / 0.2) ** 2) * 1.4 + np.exp(-(np.hypot(X, Y - 0.05) / 0.45) ** 2) * 0.4)[..., None] * WHT
    save('mg_dome', L)

def magic():
    mg_dome(); mg_ring(); mg_rim(); mg_petals(); mg_runeorbs(); mg_lead(); mg_orb(); mg_beam(); mg_glint(); mg_burst(); mg_smoke(); mg_arcs()

if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1 and sys.argv[1] == 'magic':
        os.makedirs(OUT, exist_ok=True); magic(); raise SystemExit
    os.makedirs(OUT, exist_ok=True)
    orb()
    disc('sg_disc_cream', col(255, 250, 222), col(255, 240, 175), col(235, 235, 120), petals=0, seed=3)
    disc('sg_disc_green', col(210, 255, 222), col(140, 235, 175), col(235, 228, 110), petals=36, seed=7)
    burst(); core(); bubble(); arcs(); haze(); spark(); hit_splat(); hit_disc(); hit_prism(); hit_haze()
    fin_orb('fn_orb_dark', False); fin_orb('fn_orb_hot', True); fin_pale(); fin_burst(); fin_shards(); fin_mist()
    magic()
