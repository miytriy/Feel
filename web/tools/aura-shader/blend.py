# 生のコマ(2N枚: t=0..2N-1)を、つなぎ目のないループ(N枚)にする: コマ i を、コマ i+N と、(1 - i/N) の割合で混ぜる(プリマルチプライ済みの値のまま)。
# 上下反転(readPixelsは下から)を直し、縦の向きをそろえて、透明WebPに書く。
import sys, numpy as np
from PIL import Image
tmp, N, W, H, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
fr = [np.frombuffer(open(f'{tmp}/f{i:02d}.rgba', 'rb').read(), np.uint8).reshape(H, W, 4)[::-1].astype(np.float32) / 255 for i in range(2 * N)]
for i in range(N):
    w = 1 - i / N   # コマ i を、コマ i+N(1周ぶん先)と混ぜる。0番目は i+N、最後は N-1 に近づく → 最後(N-1)から最初(0=N)へ、時間がそのままつながる
    m = fr[i] * (1 - w) + fr[i + N] * w
    a = m[..., 3:4]
    rgb = np.where(a > 1e-4, m[..., :3] / np.maximum(a, 1e-4), 0)   # プリマルチプライ → 通常
    img = np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)])
    Image.fromarray((img * 255).astype(np.uint8), 'RGBA').resize((W * 3 // 4, H * 3 // 4), Image.LANCZOS).save(f'{out}/aura-{i}.webp', quality=76, method=6)
print('done', N)
