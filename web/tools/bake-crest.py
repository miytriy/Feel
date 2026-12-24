"""クレストの演出(設置の光・発動の波紋)の質感を、透過WebPに焼き込む。
ゲーム中に動かすのは transform と opacity だけ(EFFECTS.md)。変えるときは、このスクリプトを実行する:
  python3 web/tools/bake-crest.py
出力: web/public/fx/crest/{ripple,flash,streak}.webp
"""
import numpy as np
from PIL import Image
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'fx', 'crest')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def smooth_noise(shape, scale, seed):
    r = np.random.default_rng(seed)
    small = r.random((shape[0] // scale + 2, shape[1] // scale + 2))
    im = Image.fromarray((small * 255).astype(np.uint8)).resize((shape[1], shape[0]), Image.BICUBIC)
    return np.asarray(im, dtype=float) / 255.0

def save(rgb, a, name):
    img = np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)])
    Image.fromarray((img * 255).astype(np.uint8), 'RGBA').save(os.path.join(OUT, name), 'WEBP', quality=92, method=6)

# --- 波紋(発動): 白い円盤。縁がはっきり、縁はゆらぎ、中は薄く、外にやわらかい光 ---
N = 1024
y, x = np.mgrid[0:N, 0:N]
cx = cy = (N - 1) / 2
r = np.hypot(x - cx, y - cy) / (N / 2)           # 0..1(円の縁が1)
th = np.arctan2(y - cy, x - cx)
wob = (smooth_noise((N, N), 64, 1) - 0.5) * 0.008 + 0.002 * np.sin(th * 5 + 1.3) + 0.0015 * np.sin(th * 11)  # 縁のゆらぎ
rr = r + wob
disc = np.clip(1 - rr / 0.8, 0, 1) ** 0.8 * 0.35 + 0.35 * (rr < 0.8)   # 中の白(縁に向かって少し濃い)
rim = np.exp(-((rr - 0.79) / 0.012) ** 2) * 1.0                          # 縁
rim2 = np.exp(-((rr - 0.66) / 0.02) ** 2) * 0.18                         # 内側のうすい輪
halo = np.exp(-((rr - 0.84) / 0.07) ** 2) * 0.45                         # 外のやわらかい光
core = np.exp(-(rr / 0.35) ** 2) * 0.12                                  # 中心だけ少し明るい
grain = (smooth_noise((N, N), 3, 2) - 0.5) * 0.06
a = (disc * (rr < 0.8) + rim + rim2 + halo + core + grain * (rr < 0.9))
a *= np.clip((1.0 - r) / 0.06, 0, 1)                                     # 画像の端で必ず0
tint = np.clip((rr - 0.5) / 0.4, 0, 1)[..., None] * np.array([-0.08, 0.0, 0.04])
save(np.ones((N, N, 3)) + tint, a, 'ripple.webp')

# --- 設置の光(丸い光): 白い芯、水色のかさ、放射状の細い光の筋 ---
rr = r
core = np.exp(-(rr / 0.10) ** 2) * 1.0
mid = np.exp(-(rr / 0.28) ** 2) * 0.75
halo = np.exp(-(rr / 0.55) ** 2) * 0.42
spokes = (smooth_noise((N, N), 1, 3)[:1, :1] * 0)  # placeholder
ang = (np.sin(th * 24 + 3 * np.sin(th * 3)) * 0.5 + 0.5) ** 6 * 0.5 + (np.sin(th * 9 + 1) * 0.5 + 0.5) ** 8 * 0.5
rays = ang * np.exp(-(rr / 0.62) ** 1.6) * 0.55 * np.clip(rr / 0.04, 0, 1)
ring = np.exp(-((rr - 0.46) / 0.012) ** 2) * 0.35                         # 光の輪のなごり
a = (core + mid + halo + rays + ring) * np.clip((1.0 - rr) / 0.08, 0, 1)
col = np.dstack([0.78 + 0.22 * np.clip(core + mid, 0, 1), 0.93 + 0.07 * np.clip(core + mid, 0, 1), np.ones((N, N))])
save(col, a, 'flash.webp')

# --- 横の光の筋(アナモルフィック): 細い白い芯、水色のにじみ、左右へ消える ---
W, H = 1024, 96
yy, xx = np.mgrid[0:H, 0:W]
u = (xx - (W - 1) / 2) / (W / 2)                                         # -1..1
v = (yy - (H - 1) / 2)
fall = np.exp(-np.abs(u) ** 1.4 * 3.2) * np.clip((1 - np.abs(u)) / 0.1, 0, 1)
core = np.exp(-(v / 2.2) ** 2) * 1.0
glow = np.exp(-(v / 9.0) ** 2) * 0.55
soft = np.exp(-(v / 24.0) ** 2) * 0.22
ghost = np.exp(-((u - 0.52) / 0.05) ** 2) * np.exp(-(v / 3.0) ** 2) * 0.5 + np.exp(-((u + 0.38) / 0.04) ** 2) * np.exp(-(v / 3.0) ** 2) * 0.35  # 光の染み
a = (core + glow + soft) * fall + ghost * fall
col = np.dstack([0.82 + 0.18 * np.clip(core, 0, 1), 0.95 + 0.05 * np.clip(core, 0, 1), np.ones((H, W))])
save(col, a, 'streak.webp')
print('ok', os.listdir(OUT))
