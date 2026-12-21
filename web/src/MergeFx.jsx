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

// 【物理】被弾のエフェクト(参考動画「500ダメージ未満/以上」をコマ送りで見て作成):
// ①0〜0.17秒: ぎざぎざの白い爆発(外へ飛ぶ細かい光条つき) → ②0.11〜0.45秒: 太い放射の光条がある円盤(縁は橙がかったクリーム色・外へ細い光条)。数字はここで出る
// → ③0.19〜0.6秒: 虹色の細長い光条が外へ伸びて消える → ④0.23〜0.75秒: 緑金のもやと小さな光の粒が残って薄れる。
// 500以上(heavy): 全体が約1.3倍、光条の層が1つ増える。質感は画像に焼き込んである(tools/bake_summon_fx.py → public/fx/hb_*.webp)。動かすのは transform と opacity だけ
const HBImg = ({ src, w, anim, style }) => <img src={`/fx/${src}.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `${-w / 2}%`, marginTop: `${-w / 2}%`, pointerEvents: 'none', opacity: 0, willChange: 'transform, opacity', animation: anim, ...style }} />
if (typeof Image !== 'undefined') ['hb_splat', 'hb_disc', 'hb_prism', 'hb_haze'].forEach((n) => { const i = new Image(); i.src = `/fx/${n}.webp`; if (i.decode) i.decode().catch(() => {}) })
const hb = (name, ms, delay, s0, s1, o = 1, extra = {}) => ({ '--s0': s0, '--s1': s1, '--o': o, animation: `${name} ${ms}ms cubic-bezier(0.15, 0.7, 0.3, 1) ${delay}ms both`, ...extra })
export function HitBurstFx({ heavy = false }) {
  const k = heavy ? 1.3 : 1
  return (
    <span aria-hidden="true" data-testid="fx-hitburst" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8 }}>
      <HBImg src="hb_splat" w={190 * k} style={hb('feel-sg', 280, 0, 0.7, 1.18, 1)} />
      <HBImg src="hb_disc" w={250 * k} style={hb('feel-sg', 380, 110, 0.62, 1.12, 1)} />
      <HBImg src="hb_prism" w={300 * k} style={hb('feel-sg-late', 430, 190, 0.5, 1.1, 0.95)} />
      {heavy && <HBImg src="hb_prism" w={380 * k} style={hb('feel-sg-late', 450, 220, 0.5, 1.1, 0.85, { '--r0': '11deg', '--r1': '16deg' })} />}
      <HBImg src="hb_haze" w={200 * k} style={hb('feel-sg-late', 520, 230, 0.85, 1.12, 0.9)} />
    </span>
  )
}
