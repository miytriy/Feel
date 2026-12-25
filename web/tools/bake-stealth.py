# 【潜伏】の煙のテクスチャを作る(元動画: 青みがかった灰色の煙が、枠の縁に濃く、中央は薄くかかり、枠の外へ少しはみ出す。
#  時間とともに 灰色 → 青 → 青紫 へ色が移る)。3枚の別の形の煙を、色違いで焼いて、クロスフェードで見せる。
#  使い方: python3 web/tools/bake-stealth.py  →  web/public/fx/stealth2-{a,b,c}.webp
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter

W, H = 512, 640
OUT = __file__.rsplit('/tools/', 1)[0] + '/public/fx/'

def fbm(rng, octaves=6, base=3.0, gain=0.55, shape=(H, W)):
    out = np.zeros(shape)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        f = base * (2 ** o)
        gh, gw = int(f * shape[0] / shape[1]) + 3, int(f) + 3
        g = rng.random((gh, gw))
        yy, xx = np.mgrid[0:shape[0], 0:shape[1]]
        out += amp * map_coordinates(g, [yy / shape[0] * (gh - 3) + 1, xx / shape[1] * (gw - 3) + 1], order=3, mode='reflect')
        tot += amp; amp *= gain
    return out / tot

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def window_dist():
    # 絵の窓(上が半円のアーチ)からの符号つき距離(正=外側)。幅を1とした単位
    yy, xx = np.mgrid[0:H, 0:W]
    x = xx / W; y = yy / H * (H / W)
    x0, x1, y0, y1 = 0.125, 0.875, 0.115 * H / W, 0.885 * H / W
    r = (x1 - x0) / 2; cx = (x0 + x1) / 2; cy = y0 + r
    dx = np.abs(x - cx) - r
    dxv, dyv = np.abs(x - cx) - r, y - y1
    d_low = np.hypot(np.maximum(dxv, 0), np.maximum(dyv, 0)) + np.minimum(np.maximum(dxv, dyv), 0)  # 下半分は矩形
    d_up = np.hypot(x - cx, y - cy) - r                                                              # 上半分は円(アーチ)
    d = np.where(y < cy, d_up, d_low)
    return d

PAL = {
    'a': ((40, 46, 62), (190, 198, 212)),    # 灰色
    'b': ((30, 58, 86), (146, 184, 206)),    # 青み
    'c': ((46, 50, 112), (150, 150, 214)),   # 青紫
}

def bake(name, seed):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    cx, cy = W / 2, H / 2
    r = np.hypot((xx - cx) / W, (yy - cy) / W)
    th = 2.2 * np.exp(-(r / 0.42) ** 2)           # 中心ほど強く渦を巻く
    dx, dy = xx - cx, yy - cy
    c, s = np.cos(th), np.sin(th)
    wx, wy = cx + c * dx - s * dy, cy + s * dx + c * dy
    n1 = fbm(rng, 7, 3.4, 0.6)
    warp = (fbm(rng, 4, 2.0) - 0.5) * 90
    smoke = map_coordinates(n1, [np.clip(wy + warp, 0, H - 1), np.clip(wx - warp, 0, W - 1)], order=1, mode='reflect')
    ridge = 1 - np.abs(2 * fbm(rng, 5, 3.5) - 1)   # 明るい筋
    streak = smooth(0.62, 0.97, ridge) * 0.75 + smooth(0.55, 0.85, smoke) * 0.45
    lum = np.clip(0.04 + streak * 0.95, 0, 1)
    d = window_dist() + (fbm(rng, 5, 4.0) - 0.5) * 0.16   # 縁を雲のようにでこぼこに
    inner = 0.42 + 0.58 * smooth(-0.20, -0.015, d)         # 中央は薄く、縁に向かって濃く
    outer = 1 - smooth(0.0, 0.085, d)                       # 枠の外へ少しはみ出して消える
    dens = smooth(0.34, 0.62, smoke + 0.10 * ridge)
    alpha = np.clip(dens * inner * outer * 1.35, 0, 0.96)
    # 攻撃力・HPの印(左下・右下)には、煙をかけない(元動画: 数字の印は、煙の手前にくっきり見える)
    for bx, by in ((0.15, 0.84), (0.84, 0.83)):
        alpha *= smooth(0.10, 0.19, np.hypot((xx / W - bx), (yy / H - by) * H / W * 0.9))
    alpha = gaussian_filter(alpha, 1.1)
    for k, (sh, li) in PAL.items():
        sh, li = np.array(sh, float), np.array(li, float)
        rgb = sh[None, None, :] * (1 - lum[..., None]) + li[None, None, :] * lum[..., None]
        img = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
        if k == name:
            Image.fromarray(img, 'RGBA').save(OUT + f'stealth2-{k}.webp', quality=86, method=6)

for i, k in enumerate('abc'):
    bake(k, 100 + i * 17)
    # 同じ形・別の色にならないよう、色ごとに別の形で焼く
print('done')
