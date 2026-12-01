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

// 【証拠】の数が増えたときの演出(参考動画の「上へ登る」光): 紫白の閃光・紫の波紋・上へのびる光の筋。統合で数が増えるときも、これが流れる。
export function CountUpFx() {
  return (
    <span aria-hidden="true" data-testid="fx-countup" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 9 }}>
      {/* 着いた瞬間: 紫がかった光が、カードを包む */}
      <span style={{ position: 'absolute', inset: '-14%', borderRadius: '30%', background: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(214,190,255,0.75) 34%, rgba(150,110,255,0.35) 62%, rgba(120,80,255,0) 80%)', opacity: 0, animation: `feel-mg-flash 0.46s ease-out 0s both`, willChange: 'transform, opacity' }} />
      {/* 紫の波紋 */}
      <span style={{ position: 'absolute', left: '50%', top: '50%', width: '120%', aspectRatio: '1', marginLeft: '-60%', marginTop: '-60%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(0,0,0,0) 52%, rgba(190,150,255,0.85) 60%, rgba(150,110,255,0.4) 68%, rgba(0,0,0,0) 76%)', opacity: 0, animation: `feel-mg-ring 0.55s cubic-bezier(0.1, 0.7, 0.3, 1) 0.03s both`, willChange: 'transform, opacity' }} />
      {/* 上へのびる光の筋 */}
      {RAYS.map(([x, h, dl], i) => (
        <span key={i} style={{ position: 'absolute', left: `${x}%`, bottom: '8%', width: i % 2 ? 3 : 5, height: `${h}%`, marginLeft: -2, borderRadius: 3, background: 'linear-gradient(to top, rgba(235,215,255,0.95), rgba(190,150,255,0.55) 55%, rgba(255,255,255,0))', transformOrigin: '50% 100%', opacity: 0, animation: `feel-mg-ray 0.5s ease-out ${dl / 1000}s both`, willChange: 'transform, opacity' }} />
      ))}
    </span>
  )
}
