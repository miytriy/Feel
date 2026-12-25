# 【威圧】の盤面エフェクトのテクスチャを作る(元動画: 絵はそのまま見える。窓より少し外側に、ガラスのような乳白色の太い縁が2重にめぐり、その外に黄緑の光のもやがふんわり広がる。
#  左右の真ん中と、上の頂点が強い)。もやのゆらぎは8コマを順に切り替えて出す。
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
    cxw = 0.5
    out = np.clip(D, 0, None)
    ang = (ANG + np.pi) / (2 * np.pi)
    # --- 黄緑のもや: 窓の外にふんわり広がる。左右の真ん中と、上の頂点に強い。炎のようなギザギザではなく、羽毛のような細かい毛羽立ち
    soft = gaussian_filter(rng.random((H, W)), 9)
    soft = (soft - soft.min()) / (soft.max() - soft.min())
    fine = gaussian_filter(rng.random((H, W)), 2.0)
    fine = (fine - fine.min()) / (fine.max() - fine.min())
    side = 0.55 + 0.75 * np.abs(np.cos(np.arctan2(yy / W - 0.55, xx / W - 0.5))) ** 1.5
    dens = np.exp(-np.clip(D - 0.018, 0, None) / (0.075 + 0.055 * soft)) * (D > 0.0)
    dens *= side * (0.55 + 0.9 * soft) * (0.7 + 0.6 * fine)
    # 上の頂点: 小さな尖った炎(元動画: 窓の上の中央に、黄緑の光がとがって出る)
    x = xx / W; y = yy / W
    peak_top = 0.115 * H / W
    pk = np.exp(-((x - 0.5) / (0.028 + 0.012 * rng.random())) ** 2) * np.clip(1 - np.clip(peak_top - y, 0, None) / (0.085 + 0.03 * rng.random()), 0, 1) * (y < peak_top + 0.05)
    dens = np.clip(dens + pk * 0.9, 0, 1.2)
    a_glow = np.clip(dens * 0.8, 0, 0.8)
    t = np.clip(out / 0.12, 0, 1)
    gr = 236 * (1 - t) + 186 * t; gg = 255 * (1 - t) + 240 * t; gb = 120 * (1 - t) + 54 * t
    rgb = np.dstack([gr, gg, gb]); a = a_glow
    # --- ガラスのような縁: 窓より少し外側の、乳白色〜淡い青緑の太い縁(2重)。内側は、うっすら白く光る
    ring = gaussian_filter(np.exp(-((D - 0.036) / 0.0135) ** 2), 2.2)
    ring2 = gaussian_filter(np.exp(-((D - 0.064) / 0.0042) ** 2), 1.6) * 0.55
    inner = smooth(-0.01, 0.036, D) * (1 - smooth(0.036, 0.05, D)) * 0.22
    tone = np.clip(0.5 + 0.5 * np.cos((xx / W - 0.5) * 3.0 + k * 0.1), 0, 1)
    rc = np.dstack([196 + 59 * tone, 252 + 3 * tone, 236 + 14 * tone])
    la = np.clip(ring * 0.42 + ring2 * 0.35 + inner * 0.8, 0, 0.9)
    low = 1 - 0.85 * smooth(0.60, 0.80, yy / H)   # 下(攻撃力・HPの印の高さ)では、縁ももやも弱める
    la *= low
    a_glow = a_glow * (1 - 0.6 * smooth(0.62, 0.84, yy / H))
    a = a_glow
    rgb = rgb * (1 - la[..., None]) + rc * la[..., None]
    a = np.clip(a + la * (1 - a), 0, 1)
    # 窓の中は空ける(絵がそのまま見える)。縁の内側のうっすら光る所だけ残す
    a = np.where(D < -0.01, 0, a)
    edge = smooth(0, 0.07, np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy)) / W)   # 画像の端では0にして、四角い縁が見えないようにする
    a = a * edge
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8), 'RGBA')

for k in range(8):
    frame(k).save(OUT + f'intimidate2-{k}.webp', quality=86, method=6)
print('done')
