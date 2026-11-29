// 攻撃力と体力の入れ替えの演出(元動画: 11/30 手札のユニットの、赤青のエフェクトだけ。縦の光の筋は強化エフェクトなので含めない)。青 = 攻撃力 / 赤 = 体力
// ①青の弧は左から、赤の弧は右から、2本同時に、白く光る先端を先にして時計回りに約270°回る。細くくっきりした弧で、白い芯がある
// ②青の弧は回る途中で赤に変わる(数字が切り替わる約0.3秒のあたり)。細い弧が斜めに交差し、光の粒が舞って、弧が消えていく。約1秒。
// 描くのはCSSの勾配だけ(画像なし)。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const BLUE = '80,150,255'
const RED = '255,70,90'
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
// 光の粒 [x%, y%, 遅延ms, 色(0=青 1=赤 2=白)]
const SPARKS = Array.from({ length: 30 }, (_, n) => [10 + ((n * 7919) % 81), 8 + ((n * 104729) % 83), 40 + ((n * 131) % 420), n % 3])
// 輪の太さの切り抜き(同心円)
const ring = (a, b, c, d) => `radial-gradient(circle closest-side, transparent ${a}%, #000 ${b}%, #000 ${c}%, transparent ${d}%)`
const MASK_HALO = ring(72, 88, 92, 100) // 弧のまわりのうっすらした光
const MASK_CORE = ring(85, 89, 93, 96) // くっきりした細い芯
const MASK_L2 = ring(78, 81, 83, 86) // 内側の細い線

export default function SwapFx({ big = false }) { // atk / hp は受け取るだけ(使わない)
  // 三日月の弧: 真ん中が太く、両端は細く消える。進む側の先端が白く明るい
  const crescent = (rgb, k, head, len = 1) => `conic-gradient(from 0deg, rgba(${rgb},0) 0deg, rgba(${rgb},${0.2 * k}) ${27 * len}deg, rgba(${rgb},${0.8 * k}) ${78 * len}deg, rgba(${rgb},${k}) ${98 * len}deg, rgba(${head},${k}) ${117 * len}deg, rgba(${rgb},${0.5 * k}) ${134 * len}deg, rgba(${rgb},0) ${152 * len}deg)`
  // anim: 'feel-swap-arc'(そのまま) / 'feel-swap-arcb'(青から赤へ変わる前半) / 'feel-swap-arcr'(その後半の赤)
  const arc = (rgb, glow, a0, a1, w, delay, ms, { anim = 'feel-swap-arc', peak = 1, sy = 1, len = 1, thin = false } = {}) => {
    const base = { ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `-${w / 2}%`, marginTop: `-${w / 2}%`, borderRadius: '50%', opacity: 0, '--a0': `${a0}deg`, '--a1': `${a1}deg`, '--s0': 0.95, '--s1': 1.05, '--sy': sy, animation: ani(anim, ms, delay, 'cubic-bezier(0.3, 0.1, 0.2, 1)') }
    return (
      <>
        {!thin && <span style={{ ...base, background: crescent(rgb, 0.85 * peak, glow, len), WebkitMaskImage: MASK_HALO, maskImage: MASK_HALO }} />}
        <span style={{ ...base, background: crescent(rgb, peak, '255,255,255', len), WebkitMaskImage: MASK_CORE, maskImage: MASK_CORE }} />
        {!thin && <span style={{ ...base, background: crescent(rgb, 0.7 * peak, glow, len), WebkitMaskImage: MASK_L2, maskImage: MASK_L2 }} />}
      </>
    )
  }
  const MS = 640
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible', mixBlendMode: 'screen' }}>
      {/* 青(攻撃力): 左から。途中で赤に変わる */}
      {arc(BLUE, '215,235,255', 120, 390, 124, 30, MS, { anim: 'feel-swap-arcb' })}
      {arc(RED, '255,215,225', 120, 390, 124, 30, MS, { anim: 'feel-swap-arcr' })}
      {/* 赤(体力): 右から */}
      {arc(RED, '255,215,225', -60, 210, 124, 30, MS)}
      {/* 斜めに交差する細い弧(青 → 赤 / 赤) */}
      {arc(BLUE, '200,225,255', 60, 330, 112, 70, MS - 40, { anim: 'feel-swap-arcb', peak: 0.8, sy: 0.6, thin: true })}
      {arc(RED, '255,200,215', 60, 330, 112, 70, MS - 40, { anim: 'feel-swap-arcr', peak: 0.8, sy: 0.6, thin: true })}
      {arc(RED, '255,200,215', -120, 150, 112, 70, MS - 40, { peak: 0.8, sy: 0.6, thin: true })}
      {arc(BLUE, '200,225,255', 150, 420, 100, 110, MS - 80, { anim: 'feel-swap-arcb', peak: 0.6, sy: 0.45, thin: true })}
      {arc(RED, '255,200,215', 150, 420, 100, 110, MS - 80, { anim: 'feel-swap-arcr', peak: 0.6, sy: 0.45, thin: true })}
      {arc(RED, '255,200,215', -30, 240, 100, 110, MS - 80, { peak: 0.6, sy: 0.45, thin: true })}
      {SPARKS.map(([x, y, d, c], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: big ? 4 : 3, height: big ? 4 : 3, borderRadius: '50%', background: '#fff', boxShadow: `0 0 6px 1px rgba(${c === 1 ? RED : c === 0 ? BLUE : '255,255,255'},0.95)`, opacity: 0, animation: ani('feel-swap-spark', 520, d) }} />
      ))}
    </span>
  )
}
