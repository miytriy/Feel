// 攻撃力と体力の入れ替えの演出(元動画: 11/29 下の手札のユニットの、赤青のエフェクトだけ。縦の光の筋は強化エフェクトなので含めない)。青 = 攻撃力 / 赤 = 体力
// ①青の弧は左から、赤の弧は右から、2本同時に、白く光る先端を先にして時計回りに270°回る(光の粒が舞う)
// ②数字が切り替わる約0.3秒のあたりで、カードの光が青から赤へ移り、弧がゆっくり消えていく。約1秒。
// 描くのはCSSの勾配だけ(画像なし)。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const BLUE = '90,165,255'
const RED = '255,72,92'
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
// [x%, y%, delay ms, 青か赤か]: 青の粒は前半、赤の粒は後半に舞う
const SPARKS = [[18, 34, 40, 0], [82, 24, 80, 0], [30, 72, 120, 0], [70, 64, 60, 0], [52, 16, 160, 0], [12, 56, 200, 0], [90, 48, 140, 0], [58, 84, 220, 0], [40, 28, 100, 0], [66, 40, 180, 0],
  [24, 44, 300, 1], [78, 30, 340, 1], [34, 80, 380, 1], [64, 72, 320, 1], [48, 20, 420, 1], [14, 62, 460, 1], [88, 56, 360, 1], [56, 90, 440, 1], [72, 22, 400, 1], [22, 26, 500, 1]]
// 輪の太さの切り抜き: 外側の縁はくっきり、内側へはやわらかく消える(元動画の光の帯)。細い線は同心円で重ねる
const ring = (a, b, c, d) => `radial-gradient(circle closest-side, transparent ${a}%, #000 ${b}%, #000 ${c}%, transparent ${d}%)`
const MASK_WIDE = 'radial-gradient(circle closest-side, transparent 60%, rgba(0,0,0,0.45) 74%, rgba(0,0,0,0.9) 86%, #000 92%, transparent 96%)'
const MASK_CORE = ring(84, 89, 93, 97)
const MASK_L2 = ring(77, 79, 81, 83)
const MASK_L3 = ring(68, 70, 71, 73)

export default function SwapFx({ big = false }) { // atk / hp は受け取るだけ(使わない)
  // 三日月の弧: 真ん中が太く、両端は細く消える。先端(進む側)は白く明るい。太いぼんやりした光の上に、細い白い芯の線を重ねる
  const arc = (rgb, glow, a0, a1, s0, s1, w, delay, ms, peak = 1) => {
    const crescent = (k, head) => `conic-gradient(from 0deg, rgba(${rgb},0) 0deg, rgba(${rgb},${0.2 * k}) 27deg, rgba(${rgb},${0.8 * k}) 78deg, rgba(${rgb},${k}) 98deg, rgba(${head},${k}) 117deg, rgba(${rgb},${0.5 * k}) 134deg, rgba(${rgb},0) 152deg)`
    const base = { ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `-${w / 2}%`, marginTop: `-${w / 2}%`, borderRadius: '50%', opacity: 0, '--a0': `${a0}deg`, '--a1': `${a1}deg`, '--s0': s0, '--s1': s1, animation: ani('feel-swap-arc', ms, delay, 'cubic-bezier(0.25, 0.1, 0.2, 1)') }
    return (
      <>
        <span style={{ ...base, background: crescent(1.0 * peak, rgb), WebkitMaskImage: MASK_WIDE, maskImage: MASK_WIDE }} />
        <span style={{ ...base, background: crescent(peak, '255,255,255'), WebkitMaskImage: MASK_CORE, maskImage: MASK_CORE }} />
        <span style={{ ...base, background: crescent(0.7 * peak, glow), WebkitMaskImage: MASK_L2, maskImage: MASK_L2 }} />
        <span style={{ ...base, background: crescent(0.5 * peak, glow), WebkitMaskImage: MASK_L3, maskImage: MASK_L3 }} />
      </>
    )
  }
  const wash = (rgb, a, delay, ms) => ( // カード全体が色の光に包まれる
    <span style={{ ...abs, inset: '2%', borderRadius: 10, background: `radial-gradient(ellipse at 55% 50%, rgba(${rgb},${a}) 0%, rgba(${rgb},${a * 0.5}) 50%, rgba(${rgb},0) 90%)`, opacity: 0, animation: ani('feel-swap-wash', ms, delay, 'ease-in-out') }} />
  )
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible', mixBlendMode: 'screen' }}>
      {wash(BLUE, 0.2, 0, 520)}
      {wash(RED, 0.3, 260, 740)}
      {/* 青(攻撃力)は左から、赤(体力)は右から。2本同時に時計回りで270°回る(白い先端が進む向き) */}
      {arc(BLUE, '210,235,255', 120, 390, 0.95, 1.06, 128, 40, 760)}
      {arc(BLUE, '190,225,255', 95, 365, 0.86, 1.0, 104, 90, 720, 0.6)}
      {arc(RED, '255,215,225', -60, 210, 0.95, 1.06, 128, 40, 760)}
      {arc(RED, '255,200,210', -85, 185, 0.86, 1.0, 104, 90, 720, 0.6)}
      {SPARKS.map(([x, y, d, c], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: big ? 4 : 3, height: big ? 4 : 3, borderRadius: '50%', background: '#fff', boxShadow: `0 0 6px 1px rgba(${c ? RED : BLUE},0.95)`, opacity: 0, animation: ani('feel-swap-spark', 520, d) }} />
      ))}
    </span>
  )
}
