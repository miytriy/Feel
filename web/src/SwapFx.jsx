// 攻撃力と体力の入れ替えの演出(元動画: 11/29 下の手札のユニットの、赤と青の演出)。青 = 攻撃力 / 赤 = 体力
// ①横の光の筋が走り、青い三日月の弧がカードのまわりを半周する ②縦の細い光の筋がカードを駆け抜け、数字が切り替わる(約0.3秒)
// ③青の弧が消え、内側から赤い弧が逆向きに回り、赤い光がカードに残って消える。光の粒が舞う。約1秒。
// 描くのはCSSの勾配だけ(画像なし)。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const BLUE = '70,150,255'
const RED = '255,70,90'
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
const SPARKS = [[16, 30, 160], [84, 26, 200], [30, 76, 240], [72, 70, 120], [50, 14, 280], [10, 56, 320], [90, 52, 260], [58, 86, 340], [38, 22, 180], [66, 36, 300], [22, 50, 380], [78, 44, 420]]
const MASK = 'radial-gradient(circle closest-side, transparent 78%, #000 85%, #000 90%, transparent 97%)'
const MASK_THIN = 'radial-gradient(circle closest-side, transparent 86%, #000 91%, #000 93%, transparent 98%)'

export default function SwapFx({ big = false }) { // atk / hp は受け取るだけ(使わない)
  // 三日月の弧: 真ん中が太く明るく、両端は細く消える。縁に白い芯の線を重ねる
  const arc = (rgb, a0, a1, s0, s1, w, delay, ms) => {
    const crescent = (peak, core) => `conic-gradient(from 0deg, rgba(${rgb},0) 0deg, rgba(${rgb},${0.25 * peak}) 40deg, rgba(${rgb},${peak}) 105deg, rgba(${core},${peak}) 135deg, rgba(${rgb},${0.55 * peak}) 165deg, rgba(${rgb},0) 190deg)`
    const base = { ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `-${w / 2}%`, marginTop: `-${w / 2}%`, borderRadius: '50%', opacity: 0, '--a0': `${a0}deg`, '--a1': `${a1}deg`, '--s0': s0, '--s1': s1, animation: ani('feel-swap-arc', ms, delay, 'cubic-bezier(0.25, 0.1, 0.2, 1)') }
    return (
      <>
        <span style={{ ...base, background: crescent(0.95, '200,225,255'), WebkitMaskImage: MASK, maskImage: MASK, filter: 'blur(0.6px)' }} />
        <span style={{ ...base, background: crescent(1, '255,255,255'), WebkitMaskImage: MASK_THIN, maskImage: MASK_THIN }} />
      </>
    )
  }
  const vlines = (rgb, delay) => ( // 縦の細い光の筋(上下はぼかして消える)
    <span style={{ ...abs, left: '4%', right: '4%', top: '-4%', bottom: '-4%', background: `repeating-linear-gradient(90deg, rgba(255,255,255,0.9) 0, rgba(${rgb},0.75) 1px, rgba(${rgb},0) 3px, rgba(${rgb},0) 5px, rgba(255,255,255,0.6) 6px, rgba(${rgb},0) 7px, rgba(${rgb},0) 11px, rgba(${rgb},0.5) 12px, rgba(${rgb},0) 14px, rgba(${rgb},0) 19px)`, WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent), linear-gradient(transparent, #000 25%, #000 75%, transparent)', maskImage: 'linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent), linear-gradient(transparent, #000 25%, #000 75%, transparent)', WebkitMaskComposite: 'source-in', maskComposite: 'intersect', opacity: 0, filter: 'blur(0.5px)', animation: ani('feel-swap-streak', 420, delay) }} />
  )
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible' }}>
      {/* 最初の横の光の筋 */}
      <span style={{ ...abs, left: '-22%', right: '-22%', top: '22%', bottom: '22%', background: `repeating-linear-gradient(0deg, rgba(255,255,255,0.7) 0, rgba(190,215,255,0.5) 1px, rgba(${BLUE},0) 3px, rgba(${BLUE},0) 5px, rgba(220,235,255,0.45) 6px, rgba(${BLUE},0) 7px, rgba(${BLUE},0) 13px)`, WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent), linear-gradient(transparent, #000 30%, #000 70%, transparent)', maskImage: 'linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent), linear-gradient(transparent, #000 30%, #000 70%, transparent)', WebkitMaskComposite: 'source-in', maskComposite: 'intersect', opacity: 0, animation: ani('feel-swap-hline', 360, 0) }} />
      {/* 青い弧(攻撃力)→ 赤い弧(体力): 青は時計回り、赤は内側から逆回り */}
      {arc(BLUE, -80, 120, 0.9, 1.08, 132, 0, 640)}
      {arc(RED, 200, 20, 0.82, 1.0, 118, 240, 640)}
      {vlines(BLUE, 120)}
      {vlines(RED, 300)}
      {/* 赤い光がカードに残る */}
      <span style={{ ...abs, inset: '4%', borderRadius: 10, background: `radial-gradient(ellipse at 50% 55%, rgba(${RED},0.5) 0%, rgba(${RED},0.18) 55%, rgba(${RED},0) 85%)`, opacity: 0, animation: ani('feel-swap-wash', 700, 330, 'ease-in-out') }} />
      {SPARKS.map(([x, y, d], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: big ? 4 : 3, height: big ? 4 : 3, borderRadius: '50%', background: '#fff', boxShadow: `0 0 6px 1px rgba(${n % 2 ? BLUE : RED},0.95)`, opacity: 0, animation: ani('feel-swap-spark', 520, d) }} />
      ))}
    </span>
  )
}
