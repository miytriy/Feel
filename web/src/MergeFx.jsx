// アミュレットの統合(参考動画の再現): 古い【証拠】【土の印】が消えたあと、その場所から青白い光の輪(玉)が飛んで、新しいアミュレットへ入る。
// 玉が着いた瞬間、札の数字が増える(数字の切り替えは BattleScreen の CountBadge が、玉が着くまで待つ)。数が増える光(CountUpFx)は、数字が増えたときに CountBadge が出す。
// 動かすのは transform と opacity だけ(EFFECTS.md)。玉の出発点は、古いカードが画面にいたときの位置(AMULET_POS)を覚えておく。
import { useLayoutEffect, useRef } from 'react'

export const AMULET_POS = {} // uid → 画面上の中心 { x, y }(UnitCard が、アミュレットの描画のたびに更新する)
export const MERGE_HIT_MS = 560 // 玉が着く時刻(ms)。数字の切り替えもここに合わせる

const RAYS = [[8, 62, 0], [20, 88, 40], [33, 70, 15], [46, 100, 55], [58, 76, 25], [70, 92, 60], [82, 66, 10], [93, 80, 35]] // [左%, 高さ%, 遅れms]

export default function MergeFx({ from, big = false }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const me = el.getBoundingClientRect()
    const o = AMULET_POS[from]
    const mx = o ? o.x - (me.left + me.width / 2) : -me.width * 1.1
    const my = o ? o.y - (me.top + me.height / 2) : 0
    el.style.setProperty('--mx', `${mx}px`)
    el.style.setProperty('--my', `${my}px`)
  }, [from])
  const d = big ? 60 : 46 // 玉の大きさ
  const orb = (n) => {
    const k = n === 0 ? 1 : 0.62 - n * 0.07 // 尾(残像): 後ろほど小さく・薄く
    return (
      <span key={n} style={{ position: 'absolute', left: '50%', top: '50%', width: d, height: d, marginLeft: -d / 2, marginTop: -d / 2, opacity: 0, animation: `feel-mg-fly 0.64s linear ${n * 0.032}s both`, willChange: 'transform, opacity' }}>
        <span style={{ position: 'absolute', inset: 0, transform: `scale(${k})`, opacity: n === 0 ? 1 : 0.5 - n * 0.08 }}>
          <span style={{ position: 'absolute', inset: '-55%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(8,24,52,0.62) 0 38%, rgba(30,70,120,0.35) 58%, rgba(0,0,0,0) 74%)' }} />
          <span style={{ position: 'absolute', inset: '4%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0 14%, rgba(150,225,255,0.55) 30%, rgba(60,150,230,0.15) 52%, rgba(0,0,0,0) 62%)' }} />
          {n === 0 && <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'repeating-conic-gradient(rgba(200,248,255,0.98) 0 7deg, rgba(120,210,255,0.15) 7deg 16deg)', WebkitMask: 'radial-gradient(circle, transparent 50%, #000 53%, #000 72%, transparent 76%)', mask: 'radial-gradient(circle, transparent 50%, #000 53%, #000 72%, transparent 76%)', animation: 'feel-mg-spin 0.5s linear infinite', willChange: 'transform' }} />}
        </span>
      </span>
    )
  }
  return (
    <span ref={ref} aria-hidden="true" data-testid="fx-merge" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 9 }}>
      {[4, 3, 2, 1, 0].map(orb)}
    </span>
  )
}

// 【証拠】の数が増えたときの演出(参考動画のコマ送り・20コマ/秒で確認): 数字が切り替わる瞬間に ①カードの中央に白い閃光 → ②カードの下から、細い光の筋が何十本も「カーテン」のように上へ伸びる
// ③カードの足元に、紫の渦の輪(ひらたい楕円)が回りながら広がる ④紫の結晶のかけらが舞い上がる ⑤全体が青紫に染まり、約0.9秒でゆっくり消える。統合で数が増えるときも、これが流れる。
// 動かすのは transform と opacity だけ(EFFECTS.md)。
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) } // 毎回同じになる擬似乱数
const STREAKS = Array.from({ length: 28 }, (_, i) => ({ x: 5 + (i / 27) * 90 + (rnd(i) - 0.5) * 5, h: 70 + rnd(i + 40) * 150, w: 2 + rnd(i + 80) * 2.8, d: rnd(i + 120) * 0.26, dur: 0.5 + rnd(i + 160) * 0.3 }))
const SHARDS = Array.from({ length: 12 }, (_, i) => ({ x: 14 + rnd(i + 200) * 72, y: 50 + rnd(i + 240) * 42, s: 5 + rnd(i + 280) * 7, dx: Math.round((rnd(i + 320) - 0.5) * 70), dy: -Math.round(50 + rnd(i + 360) * 90), r: Math.round((rnd(i + 400) - 0.5) * 300), d: 0.12 + rnd(i + 440) * 0.3, c: i % 3 ? 'rgba(196,160,255,0.95)' : 'rgba(255,255,255,0.95)' }))
export function CountUpFx() {
  // 渦の輪: 外側でひらたい楕円にしておき(固定)、中の円だけを回す。広がる動き(scale)は真ん中の層
  const swirl = (d, w, delay, spin) => (
    <span style={{ position: 'absolute', left: '50%', bottom: `${-w * 0.2 + 6}%`, width: `${w}%`, aspectRatio: '1', marginLeft: `${-w / 2}%`, transform: 'scaleY(0.42)' }}>
      <span style={{ position: 'absolute', inset: 0, opacity: 0, animation: `feel-cu-swirl 0.7s cubic-bezier(0.1, 0.7, 0.3, 1) ${delay}s both`, willChange: 'transform, opacity' }}>
        <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'conic-gradient(from 0deg, rgba(255,255,255,0.95), rgba(170,130,255,0.15) 22%, rgba(210,185,255,0.9) 46%, rgba(150,110,255,0.1) 70%, rgba(255,255,255,0.95))', WebkitMask: 'radial-gradient(closest-side, transparent 78%, #000 85%, #000 94%, transparent 100%)', mask: 'radial-gradient(closest-side, transparent 78%, #000 85%, #000 94%, transparent 100%)', animation: `feel-mg-spin ${spin} linear both`, willChange: 'transform' }} />
      </span>
    </span>
  )
  return (
    <span aria-hidden="true" data-testid="fx-countup" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 9 }}>
      {/* 全体が青紫に染まる */}
      <span style={{ position: 'absolute', inset: '-20%', borderRadius: '40%', background: 'radial-gradient(circle at 50% 62%, rgba(176,140,255,0.55) 0%, rgba(120,110,255,0.32) 45%, rgba(100,90,255,0) 75%)', opacity: 0, animation: 'feel-cu-glow 0.9s ease-out 0s both', willChange: 'opacity' }} />
      {/* 中央の白い閃光 */}
      <span style={{ position: 'absolute', inset: '-10%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(235,222,255,0.85) 28%, rgba(180,150,255,0.35) 56%, rgba(150,110,255,0) 78%)', opacity: 0, animation: 'feel-mg-flash 0.42s ease-out 0s both', willChange: 'transform, opacity' }} />
      {/* 足元の渦の輪(2つ) */}
      {swirl(0, 150, 0.03, '0.9s')}
      {swirl(1, 112, 0.14, '0.8s')}
      {/* 光の筋のカーテン */}
      {STREAKS.map((q, i) => (
        <span key={i} style={{ position: 'absolute', left: `${q.x}%`, bottom: '6%', width: q.w, height: `${q.h}%`, marginLeft: -q.w / 2, borderRadius: 3, background: 'linear-gradient(to top, rgba(240,228,255,0.95), rgba(190,155,255,0.6) 50%, rgba(255,255,255,0))', transformOrigin: '50% 100%', opacity: 0, animation: `feel-cu-streak ${q.dur}s ease-out ${q.d}s both`, willChange: 'transform, opacity' }} />
      ))}
      {/* 舞い上がる結晶のかけら */}
      {SHARDS.map((q, i) => (
        <span key={i} style={{ position: 'absolute', left: `${q.x}%`, top: `${q.y}%`, width: q.s, height: q.s * 1.6, marginLeft: -q.s / 2, background: q.c, clipPath: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)', boxShadow: '0 0 6px rgba(190,150,255,0.9)', opacity: 0, '--dx': `${q.dx}px`, '--dy': `${q.dy}px`, '--r': `${q.r}deg`, animation: `feel-cu-shard 0.7s ease-out ${q.d}s both`, willChange: 'transform, opacity' }} />
      ))}
    </span>
  )
}

// 【物理】被弾のエフェクト(参考動画「500ダメージ未満/以上」の再現): ①当たった所に白い閃光 → ②白い円盤が広がり(細かい放射の模様つき)、細い輪が重なる
// → ③虹色がかった細い放射線が外へ伸びて消える。500以上(heavy)は、円盤が約1.3倍で明るく、線が増え、輪が1本増える。動かすのは transform と opacity だけ
const HB_HUES = [0, 40, 120, 190, 260, 310]
export function HitBurstFx({ heavy = false }) {
  const n = heavy ? 30 : 22
  const k = heavy ? 1.3 : 1
  const spokes = Array.from({ length: n }, (_, i) => ({ a: (360 / n) * i + (i % 2 ? 3 : 0), len: 150 + ((i * 37) % 50), h: i % 3 === 0 ? 1.8 : 1.1, hue: HB_HUES[i % HB_HUES.length], d: 0.17 + (i % 4) * 0.012 }))
  const disc = (size, delay) => (
    <span style={{ position: 'absolute', left: '50%', top: '50%', width: `${size}%`, aspectRatio: '1', marginLeft: `${-size / 2}%`, marginTop: `${-size / 2}%`, opacity: 0 }}>
      <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', opacity: 0, background: 'radial-gradient(circle, #fff 0%, #fff 52%, rgba(255,252,236,0.9) 66%, rgba(255,236,190,0.45) 80%, rgba(255,230,170,0) 100%)', animation: `feel-hb-disc 0.5s cubic-bezier(0.1, 0.7, 0.3, 1) ${delay}s both`, willChange: 'transform, opacity' }} />
    </span>
  )
  return (
    <span aria-hidden="true" data-testid="fx-hitburst" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8 }}>
      {/* ①当たった瞬間の小さな閃光 */}
      <span style={{ position: 'absolute', left: '50%', top: '50%', width: `${70 * k}%`, aspectRatio: '1', marginLeft: `${-35 * k}%`, marginTop: `${-35 * k}%`, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, rgba(255,255,255,0.95) 22%, rgba(190,225,255,0.5) 52%, rgba(190,225,255,0) 74%)', opacity: 0, animation: 'feel-hb-core 0.3s ease-out both', willChange: 'transform, opacity' }} />
      {/* ②白い円盤(放射の細かい模様つき)と、細い輪 */}
      {disc(118 * k, 0.1)}
      <span style={{ position: 'absolute', left: '50%', top: '50%', width: `${118 * k}%`, aspectRatio: '1', marginLeft: `${-59 * k}%`, marginTop: `${-59 * k}%`, opacity: 0 }}>
        <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', opacity: 0, background: 'repeating-conic-gradient(rgba(255,236,190,0.7) 0deg 1.4deg, rgba(255,255,255,0) 1.4deg 5deg)', WebkitMaskImage: 'radial-gradient(circle, transparent 52%, #000 66%, #000 90%, transparent 100%)', maskImage: 'radial-gradient(circle, transparent 52%, #000 66%, #000 90%, transparent 100%)', animation: 'feel-hb-disc 0.5s ease-out 0.1s both', willChange: 'transform, opacity' }} />
      </span>
      <span style={{ position: 'absolute', left: '50%', top: '50%', width: `${122 * k}%`, aspectRatio: '1', marginLeft: `${-61 * k}%`, marginTop: `${-61 * k}%`, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.95)', boxShadow: '0 0 10px 2px rgba(255,248,220,0.8)', opacity: 0, animation: 'feel-hb-ring 0.5s ease-out 0.13s both', willChange: 'transform, opacity' }} />
      {heavy && <span style={{ position: 'absolute', left: '50%', top: '50%', width: `${150 * k}%`, aspectRatio: '1', marginLeft: `${-75 * k}%`, marginTop: `${-75 * k}%`, borderRadius: '50%', border: '3px solid rgba(255,255,255,0.85)', boxShadow: '0 0 14px 3px rgba(255,236,190,0.7)', opacity: 0, animation: 'feel-hb-ring 0.55s ease-out 0.19s both', willChange: 'transform, opacity' }} />}
      {/* ③虹色がかった放射線 */}
      {spokes.map((q, i) => (
        <span key={i} style={{ position: 'absolute', left: '50%', top: '50%', width: `${q.len * k}%`, height: q.h, marginTop: -q.h / 2, '--a': `${q.a}deg`, transformOrigin: '0 50%', opacity: 0, background: `linear-gradient(to right, rgba(255,255,255,0) 0%, rgba(255,255,255,0) 26%, rgba(255,255,255,0.8) 44%, hsla(${q.hue},90%,78%,0.65) 72%, hsla(${q.hue},90%,75%,0) 100%)`, animation: `feel-hb-spoke 0.5s ease-out ${q.d}s both`, willChange: 'transform, opacity' }} />
      ))}
    </span>
  )
}
