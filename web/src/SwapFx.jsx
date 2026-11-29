// 攻撃力と体力の入れ替えの演出(元動画: 11/29 下の手札のユニットの、赤青のエフェクトだけ。縦の光の筋は強化エフェクトなので含めない)。青 = 攻撃力 / 赤 = 体力
// ①カード全体が青い光に包まれ、青い三日月の弧が、白く光る先端を先にして半周する(光の粒が舞う)
// ②数字が切り替わる約0.3秒のあたりで、青から赤へ。カードが赤い光に包まれ、赤い弧が太く渦を巻いて、ゆっくり消えていく。約1秒。
// 描くのはCSSの勾配だけ(画像なし)。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const BLUE = '70,150,255'
const RED = '255,64,84'
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
// [x%, y%, delay ms, 青か赤か]: 青の粒は前半、赤の粒は後半に舞う
const SPARKS = [[18, 34, 40, 0], [82, 24, 80, 0], [30, 72, 120, 0], [70, 64, 60, 0], [52, 16, 160, 0], [12, 56, 200, 0], [90, 48, 140, 0], [58, 84, 220, 0], [40, 28, 100, 0], [66, 40, 180, 0],
  [24, 44, 300, 1], [78, 30, 340, 1], [34, 80, 380, 1], [64, 72, 320, 1], [48, 20, 420, 1], [14, 62, 460, 1], [88, 56, 360, 1], [56, 90, 440, 1], [72, 22, 400, 1], [22, 26, 500, 1]]
const MASK_WIDE = 'radial-gradient(circle closest-side, transparent 66%, rgba(0,0,0,0.5) 74%, #000 82%, #000 90%, transparent 99%)'
const MASK_CORE = 'radial-gradient(circle closest-side, transparent 80%, #000 87%, #000 91%, transparent 97%)'

export default function SwapFx({ big = false }) { // atk / hp は受け取るだけ(使わない)
  // 三日月の弧: 真ん中が太く、両端は細く消える。先端(進む側)は白く明るい。太いぼんやりした光の上に、細い白い芯の線を重ねる
  const arc = (rgb, glow, a0, a1, s0, s1, w, delay, ms, peak = 1) => {
    const crescent = (k, head) => `conic-gradient(from 0deg, rgba(${rgb},0) 0deg, rgba(${rgb},${0.2 * k}) 35deg, rgba(${rgb},${0.8 * k}) 100deg, rgba(${rgb},${k}) 125deg, rgba(${head},${k}) 150deg, rgba(${rgb},${0.5 * k}) 172deg, rgba(${rgb},0) 196deg)`
    const base = { ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `-${w / 2}%`, marginTop: `-${w / 2}%`, borderRadius: '50%', opacity: 0, '--a0': `${a0}deg`, '--a1': `${a1}deg`, '--s0': s0, '--s1': s1, animation: ani('feel-swap-arc', ms, delay, 'cubic-bezier(0.25, 0.1, 0.2, 1)') }
    return (
      <>
        <span style={{ ...base, background: crescent(0.9 * peak, glow), WebkitMaskImage: MASK_WIDE, maskImage: MASK_WIDE, filter: 'blur(1.5px)' }} />
        <span style={{ ...base, background: crescent(peak, '255,255,255'), WebkitMaskImage: MASK_CORE, maskImage: MASK_CORE }} />
      </>
    )
  }
  const wash = (rgb, a, delay, ms) => ( // カード全体が色の光に包まれる
    <span style={{ ...abs, inset: '2%', borderRadius: 10, background: `radial-gradient(ellipse at 55% 50%, rgba(${rgb},${a}) 0%, rgba(${rgb},${a * 0.5}) 50%, rgba(${rgb},0) 90%)`, opacity: 0, animation: ani('feel-swap-wash', ms, delay, 'ease-in-out') }} />
  )
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible' }}>
      {wash(BLUE, 0.5, 0, 520)}
      {wash(RED, 0.62, 260, 740)}
      {/* 青い弧(攻撃力): 時計回りに半周 */}
      {arc(BLUE, '210,235,255', -70, 115, 0.9, 1.08, 128, 0, 600)}
      {arc(BLUE, '190,225,255', -35, 150, 0.82, 1.0, 104, 70, 540, 0.6)}
      {/* 赤い弧(体力): 逆回りに渦を巻く */}
      {arc(RED, '255,215,225', 210, 25, 0.9, 1.06, 124, 250, 680)}
      {arc(RED, '255,200,210', 245, 60, 0.8, 1.0, 102, 320, 620, 0.65)}
      {SPARKS.map(([x, y, d, c], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: big ? 4 : 3, height: big ? 4 : 3, borderRadius: '50%', background: '#fff', boxShadow: `0 0 6px 1px rgba(${c ? RED : BLUE},0.95)`, opacity: 0, animation: ani('feel-swap-spark', 520, d) }} />
      ))}
    </span>
  )
}
