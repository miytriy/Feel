// 【必殺】の演出(参考動画の再現。約1.0秒 / 60fps)。transform と opacity だけで動かす(web/EFFECTS.md)
//  前半 FinisherA(0〜0.5秒): 対象に、鎌のマーク入りの黒紫の球が広がる → 鎌が回る → 球が暗くなる → 白い雲に変わる
//  後半 FinisherB(0.5〜1.0秒): 白い閃光 → 輪と光の筋 → ガラスのような破片が飛び散る → 暗い紫のもやと星が走る
// どちらも、カードの中心を基準に、カード幅の1.4倍の「球の箱」の中に置く(カードの大きさが違っても、同じ見た目になる)
const BOX = { position: 'absolute', left: '50%', top: '50%', width: '130%', aspectRatio: '1', transform: 'translate(-50%, -50%)', pointerEvents: 'none', zIndex: 9 }
const FILL = { position: 'absolute', inset: 0, borderRadius: '50%', willChange: 'transform, opacity' }

// 鎌のマーク(うすい紫)
function Scythe({ style }) {
  return (
    <svg viewBox="0 0 100 100" style={{ position: 'absolute', left: '27%', top: '27%', width: '46%', height: '46%', overflow: 'visible', willChange: 'transform, opacity', ...style }}>
      <defs><linearGradient id="fin-sc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d7bcff" /><stop offset="1" stopColor="#9a6cf0" /></linearGradient></defs>
      <path d="M84 12 C44 2 10 30 13 68 C24 44 50 31 86 34 L76 23 Z" fill="url(#fin-sc)" stroke="#efe2ff" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M58 34 L69 33 L90 94 L82 97 Z" fill="url(#fin-sc)" stroke="#efe2ff" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M77 62 L65 66 L77 71 Z M82 75 L70 79 L82 84 Z M87 88 L75 92 L87 97 Z" fill="#efe2ff" />
    </svg>
  )
}

const STARS_A = Array.from({ length: 16 }, (_, n) => { const a = n * 2.39996; const r = 8 + (n % 5) * 8; return { x: 50 + Math.cos(a) * r, y: 50 + Math.sin(a) * r, s: 1.5 + (n % 3), d: (n % 7) * 0.03 } })

// 質感は画像に焼き込んである(tools/bake_summon_fx.py → public/fx/fn_*.webp。EFFECTS.md の3)。ここでは重ねて、transform と opacity だけを動かす。
// 輪郭を主役にしない: 球は「ほぼ黒の紫の中身+縁のにじむ光」、雲は「ふわっとした塊」。白い細い輪の線は使わない
const FNImg = ({ src, w = 100, style }) => <img src={`${import.meta.env?.BASE_URL || '/'}fx/${src}.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `${-w / 2}%`, marginTop: `${-w / 2}%`, pointerEvents: 'none', opacity: 0, willChange: 'transform, opacity', userSelect: 'none', ...style }} />
if (typeof Image !== 'undefined') ['fn_orb_hot', 'fn_orb_dark', 'fn_pale', 'fn_burst', 'fn_shards', 'fn_mist'].forEach((n) => { const i = new Image(); i.src = `${import.meta.env?.BASE_URL || '/'}fx/${n}.webp`; if (i.decode) i.decode().catch(() => {}) }) // 先に読み込んで、描く準備(デコード)までしておく(初回のカクつき対策)
const fn = (name, ms, delay = 0, extra = {}) => ({ animation: `${name} ${ms}ms cubic-bezier(0.2, 0.7, 0.3, 1) ${delay}ms both`, ...extra })

export function FinisherA() {
  return (
    <span aria-hidden="true" data-testid="fx-finisher-a" style={BOX}>
      <FNImg src="fn_orb_hot" w={122} style={fn('feel-fn-hot', 440)} />
      <FNImg src="fn_orb_dark" w={122} style={fn('feel-fn-dark', 440)} />
      <FNImg src="fn_pale" w={104} style={fn('feel-fn-pale', 440)} />
      <Scythe style={{ opacity: 0, animation: 'feel-fin-scythe 0.44s cubic-bezier(.15,.7,.25,1) both' }} />
    </span>
  )
}

// 破片: ガラスのようなかけら(白・桃・水色・薄紫・薄黄の淡いグラデーション)
const SHARD_CLIP = ['polygon(50% 0, 100% 80%, 0 100%)', 'polygon(0 20%, 100% 0, 80% 100%)', 'polygon(10% 0, 100% 30%, 60% 100%, 0 70%)', 'polygon(30% 0, 100% 50%, 40% 100%)', 'polygon(0 0, 100% 40%, 50% 100%)']
const SHARD_BG = [
  'linear-gradient(135deg, #ffffff, #ffd2f0)', 'linear-gradient(135deg, #ffffff, #bfeaff)', 'linear-gradient(135deg, #f4eaff, #c9b4ff)',
  'linear-gradient(135deg, #ffffff, #fff1b8)', 'linear-gradient(135deg, #d8f6ff, #ffc6e8)',
]
const SHARDS = Array.from({ length: 34 }, (_, n) => {
  const a = n * 2.39996 + (n % 3) * 0.3; const far = 0.9 + ((n * 37) % 11) / 11 * 0.9
  return { n, w: 4.5 + ((n * 13) % 9) * 1.0, ar: 0.8 + ((n * 7) % 5) * 0.2, dx: Math.round(Math.cos(a) * far * 100), dy: Math.round(Math.sin(a) * far * 92), r: ((n * 53) % 9 - 4) * 60, d: ((n * 5) % 6) * 0.012, dur: 0.34 + ((n * 3) % 5) * 0.05, clip: SHARD_CLIP[n % 5], bg: SHARD_BG[(n * 3) % 5], x0: 50 + Math.cos(a) * 12, y0: 50 + Math.sin(a) * 12 }
})
const DUST = Array.from({ length: 30 }, (_, n) => { const a = n * 2.39996; const r = 10 + (n % 6) * 9; return { x: 50 + Math.cos(a) * r, y: 50 + Math.sin(a) * r, s: 1.5 + (n % 3) * 1.1, d: 0.04 + (n % 8) * 0.03, c: n % 3 === 0 ? '#ffffff' : n % 3 === 1 ? '#cdb6ff' : '#9fd8ff' } })

const SHEET = `${import.meta.env?.BASE_URL || '/'}fx/fn_shards.webp`
const SHARD16 = Array.from({ length: 12 }, (_, n) => {
  const a = n * 2.39996 + (n % 3) * 0.3; const far = 0.7 + ((n * 37) % 11) / 11 * 0.9; const k = n % 16
  return { n, k, w: 9 + ((n * 13) % 7) * 1.6, dx: Math.round(Math.cos(a) * far * 100), dy: Math.round(Math.sin(a) * far * 92), r: ((n * 53) % 9 - 4) * 60, d: ((n * 5) % 6) * 0.012, dur: 0.36 + ((n * 3) % 5) * 0.05, x0: 50 + Math.cos(a) * 10, y0: 50 + Math.sin(a) * 10 }
})

export function FinisherB() {
  return (
    <span aria-hidden="true" data-testid="fx-finisher-b" style={BOX}>
      {/* 紫のもやと光の粒(のこる) */}
      <FNImg src="fn_mist" w={150} style={fn('feel-fn-mist', 600, 60)} />
      {/* 白く濁った雲が、ふくらんで散る + 鎌の残像 */}
      <FNImg src="fn_pale" w={104} style={fn('feel-fn-paleout', 300)} />
      <Scythe style={{ opacity: 0, animation: 'feel-fin-ghost 0.3s ease-out both', filter: 'saturate(0.8)' }} />
      {/* 白い爆発(細い光条つき) */}
      <FNImg src="fn_burst" w={170} style={fn('feel-fn-burst', 340)} />
      {/* ガラスの破片(画像の1枚から切り出す) */}
      {SHARD16.map((q) => (
        <span key={q.n} style={{ position: 'absolute', left: `${q.x0}%`, top: `${q.y0}%`, width: `${q.w}%`, aspectRatio: '1', marginLeft: `${-q.w / 2}%`, marginTop: `${-q.w / 2}%`, backgroundImage: `url(${SHEET})`, backgroundSize: '400% 400%', backgroundPosition: `${(q.k % 4) * 100 / 3}% ${Math.floor(q.k / 4) * 100 / 3}%`, opacity: 0, '--dx': `${q.dx}%`, '--dy': `${q.dy}%`, '--r': `${q.r}deg`, animation: `feel-fin-shard ${q.dur}s cubic-bezier(0.1, 0.7, 0.3, 1) ${q.d}s both` }} />
      ))}
    </span>
  )
}
