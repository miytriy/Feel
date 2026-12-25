# 【威圧】の盤面エフェクトのテクスチャを作る(元動画: 絵の窓の縁に、淡い青緑の光の線。窓の外へ、黄緑の炎のような光がギザギザと立ち上り、
#  窓の中は、青緑がかって、細い光の筋がきらめく)。炎のゆらぎは8コマを順に切り替えて出す。
#  使い方: python3 web/tools/bake-intimidate.py  →  web/public/fx/intimidate2-{0..7}.webp (窓のまわり12%を含む縦長の画像)
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

W, H = 512, 640
OUT = __file__.rsplit('/tools/', 1)[0] + '/public/fx/'
yy, xx = np.mgrid[0:H, 0:W].astype(float)

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def window_dist():
    x = xx / W; y = yy / W
    x0, x1, y0, y1 = 0.125, 0.875, 0.115 * H / W, 0.885 * H / W
    r = (x1 - x0) / 2; cx = (x0 + x1) / 2; cy = y0 + r
    dxv, dyv = np.abs(x - cx) - r, y - y1
    d_low = np.hypot(np.maximum(dxv, 0), np.maximum(dyv, 0)) + np.minimum(np.maximum(dxv, dyv), 0)
    d_up = np.hypot(x - cx, y - cy) - r
    return np.where(y < cy, d_up, d_low), np.arctan2(y - (cy + 0.25), x - cx)

D, ANG = window_dist()

def noise1d(rng, n):
    g = rng.random(n + 3)
    t = np.linspace(0, n, 4096, endpoint=False)
    i = t.astype(int); f = t - i
    f = f * f * (3 - 2 * f)
    return g[i + 1] * (1 - f) + g[i + 2] * f

def frame(k):
    rng = np.random.default_rng(900 + k)
    # 炎: 角度ごとに長さが違う(ギザギザ)。細かい筋と、大きなうねりを足す
    ang = (ANG + np.pi) / (2 * np.pi)
    tab = 0.55 * noise1d(rng, 14) + 0.45 * noise1d(rng, 41)
    spike = np.interp(ang, np.linspace(0, 1, 4096, endpoint=False), tab)
    reach = 0.055 + 0.105 * spike                      # 窓の外へ伸びる長さ(幅を1とした単位)
    out = np.clip(D, 0, None)
    flame = np.clip(1 - out / reach, 0, 1) ** 1.6
    grain = gaussian_filter(rng.random((H, W)), 2.2)
    grain = (grain - grain.min()) / (grain.max() - grain.min())
    flame *= 0.5 + 1.0 * grain
    flame = gaussian_filter(flame, 1.3) * (D > -0.004)
    glow = np.exp(-np.clip(D, 0, None) / 0.05) * (D > -0.004) * 0.5
    # 色: 縁は白っぽい黄、外は黄緑
    t = np.clip(out / (reach + 1e-6), 0, 1)
    r = 238 * (1 - t) + 178 * t; g = 252 * (1 - t) + 232 * t; b = 150 * (1 - t) + 60 * t
    a_out = np.clip(flame * 1.1 + glow, 0, 0.92)
    # 窓の中: 青緑のもや + 細い光の筋(上の中央から放射状)
    inside = (D < 0)
    mist = 0.12 + 0.05 * gaussian_filter(rng.random((H, W)), 14) * 6
    cx, cy = W / 2, H * 0.22
    theta = np.arctan2(yy - cy, xx - cx)
    rays = np.interp((theta + np.pi) / (2 * np.pi), np.linspace(0, 1, 4096, endpoint=False), noise1d(rng, 230))
    rays = smooth(0.80, 0.97, rays) * np.exp(-np.hypot(xx - cx, yy - cy) / (0.55 * W))
    sparkle = (rng.random((H, W)) > 0.9995).astype(float)
    sparkle = gaussian_filter(sparkle, 1.4) * 28
    a_in = np.where(inside, np.clip(mist + rays * 0.28 + sparkle, 0, 0.75), 0)
    ci = np.array([70, 225, 175.]); cw = np.array([225, 255, 240.])
    k_in = np.clip(rays * 1.2 + sparkle, 0, 1)[..., None]
    rgb_in = ci * (1 - k_in) + cw * k_in
    rgb_out = np.dstack([r, g, b])
    # 縁の線(淡い青緑)
    line = np.exp(-(D / 0.0045) ** 2)
    rgb = np.where(inside[..., None], rgb_in, rgb_out)
    a = np.where(inside, a_in, a_out)
    # 線を重ねる
    la = np.clip(line * 0.95, 0, 1)
    lc = np.array([176, 252, 226.])
    rgb = rgb * (1 - la[..., None]) + lc * la[..., None]
    a = np.clip(a + la * (1 - a), 0, 1)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8), 'RGBA')

for k in range(8):
    frame(k).save(OUT + f'intimidate2-{k}.webp', quality=86, method=6)
print('done')
