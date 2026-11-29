// 攻撃力と体力の入れ替えの演出(元動画: 11/30 手札のユニットの、赤青のエフェクトだけ。縦の光の筋は強化エフェクトなので含めない)。青 = 攻撃力 / 赤 = 体力
// ①青の弧は左から、赤の弧は右から、2本同時に、白く光る先端を先にして時計回りに約270°回る。細くくっきりした弧で、白い芯がある
// ②青と赤は色を変えず、場所を入れ替える(数字が切り替わるのは約0.3秒)。細い弧が斜めに交差し、光の粒が舞って、弧が消えていく。約1秒。
// 描くのはCSSの勾配だけ(画像なし)。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const BLUE = '80,150,255'
const RED = '255,70,90'
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
// 光の粒 [x%, y%, 遅延ms, 色(0=青 1=赤 2=白)]
const SPARKS = Array.from({ length: 40 }, (_, n) => [10 + ((n * 7919) % 81), 8 + ((n * 104729) % 83), 40 + ((n * 131) % 460), n % 3])
// 輪の太さの切り抜き(同心円)
const ring = (a, b, c, d) => `radial-gradient(circle closest-side, transparent ${a}%, #000 ${b}%, #000 ${c}%, transparent ${d}%)`
const MASK_HALO = ring(66, 84, 93, 100) // 弧のまわりのうっすらした光
const MASK_CORE = ring(82, 87, 94, 97) // くっきりした細い芯
const MASK_L2 = ring(78, 81, 83, 86) // 内側の細い線

export default function SwapFx({ big = false }) { // atk / hp は受け取るだけ(使わない)
  // 三日月の弧: 真ん中が太く、両端は細く消える。進む側の先端が白く明るい
  // 軌跡: 後ろへ長く細く消え、先端(進む側)に向かって太く明るくなり、先端でぷつっと切れる(そこに光の点を置く)
  const HEAD = 140
  const crescent = (rgb, k, head, len = 1) => `conic-gradient(from 0deg, rgba(${rgb},0) 0deg, rgba(${rgb},${0.12 * k}) ${30 * len}deg, rgba(${rgb},${0.45 * k}) ${75 * len}deg, rgba(${rgb},${0.85 * k}) ${115 * len}deg, rgba(${head},${k}) ${HEAD * len}deg, rgba(${head},0) ${(HEAD + 7) * len}deg)`
  const arc = (rgb, glow, a0, a1, w, delay, ms, { anim = 'feel-swap-arc', peak = 1, sy = 1, len = 1, thin = false } = {}) => {
    const dot = (thin ? 6 : 12) * (big ? 1.2 : 1)
    const base = { ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `-${w / 2}%`, marginTop: `-${w / 2}%`, borderRadius: '50%', opacity: 0, '--a0': `${a0}deg`, '--a1': `${a1}deg`, '--s0': 0.95, '--s1': 1.05, '--sy': sy, animation: ani(anim, ms, delay, 'cubic-bezier(0.3, 0.1, 0.2, 1)') }
    return (
      <>
        {!thin && <span style={{ ...base, background: crescent(rgb, 1.0 * peak, glow, len), WebkitMaskImage: MASK_HALO, maskImage: MASK_HALO }} />}
        <span style={{ ...base, background: crescent(rgb, peak, '255,255,255', len), WebkitMaskImage: MASK_CORE, maskImage: MASK_CORE }} />
        {!thin && <span style={{ ...base, background: crescent(rgb, 0.7 * peak, glow, len), WebkitMaskImage: MASK_L2, maskImage: MASK_L2 }} />}
        <span style={base}>
          <span style={{ position: 'absolute', left: `${50 + 45 * Math.sin((HEAD * len * Math.PI) / 180)}%`, top: `${50 - 45 * Math.cos((HEAD * len * Math.PI) / 180)}%`, width: dot, height: dot, marginLeft: -dot / 2, marginTop: -dot / 2, borderRadius: '50%', background: `radial-gradient(circle, #fff 0%, #fff 35%, rgba(${rgb},0.95) 62%, rgba(${rgb},0) 100%)`, boxShadow: `0 0 ${dot}px ${dot / 3}px rgba(${rgb},0.85)`, opacity: peak > 0.9 ? 1 : 0.85 }} />
        </span>
      </>
    )
  }
  const MS = 640
  // カードを包む色の光: 左に青、右に赤。弧といっしょに半周して、場所を入れ替える
  const wash = (
    <span style={{ ...abs, left: '50%', top: '50%', width: '150%', aspectRatio: '1', marginLeft: '-75%', marginTop: '-75%', borderRadius: '50%', WebkitMaskImage: 'radial-gradient(circle closest-side, #000 45%, transparent 98%)', maskImage: 'radial-gradient(circle closest-side, #000 45%, transparent 98%)', background: `radial-gradient(circle at 30% 50%, rgba(${BLUE},0.55) 0%, rgba(${BLUE},0.2) 22%, rgba(${BLUE},0) 42%), radial-gradient(circle at 70% 50%, rgba(${RED},0.6) 0%, rgba(${RED},0.22) 22%, rgba(${RED},0) 42%)`, opacity: 0, '--a0': '0deg', '--a1': '200deg', '--s0': 0.95, '--s1': 1.05, animation: ani('feel-swap-arc', MS + 80, 10, 'cubic-bezier(0.3, 0.1, 0.2, 1)') }} />
  )
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible', mixBlendMode: 'screen' }}>
      {wash}
      {/* 青(攻撃力): 左から */}
      {arc(BLUE, '215,235,255', 120, 390, 124, 30, MS, {})}
      {/* 赤(体力): 右から */}
      {arc(RED, '255,215,225', -60, 210, 124, 30, MS)}
      {/* 斜めに交差する細い弧(青と赤) */}
      {arc(BLUE, '200,225,255', 60, 330, 112, 70, MS - 40, { peak: 0.8, sy: 0.6, thin: true })}
      {arc(RED, '255,200,215', -120, 150, 112, 70, MS - 40, { peak: 0.8, sy: 0.6, thin: true })}
      {arc(BLUE, '200,225,255', 150, 420, 100, 110, MS - 80, { peak: 0.6, sy: 0.45, thin: true })}
      {arc(RED, '255,200,215', -30, 240, 100, 110, MS - 80, { peak: 0.6, sy: 0.45, thin: true })}
      {/* 流れる細い線(長い尾・いろいろな傾き) */}
      {arc(BLUE, '230,240,255', 20, 340, 126, 50, MS - 20, { peak: 0.7, sy: 0.75, len: 1.35, thin: true })}
      {arc(RED, '255,225,235', -160, 160, 126, 50, MS - 20, { peak: 0.7, sy: 0.75, len: 1.35, thin: true })}
      {arc(BLUE, '230,240,255', 100, 400, 108, 90, MS - 60, { peak: 0.55, sy: 0.35, len: 1.4, thin: true })}
      {arc(RED, '255,225,235', -80, 220, 108, 90, MS - 60, { peak: 0.55, sy: 0.35, len: 1.4, thin: true })}
      {arc(BLUE, '230,240,255', 200, 470, 92, 130, MS - 100, { peak: 0.5, sy: 0.55, len: 1.2, thin: true })}
      {arc(RED, '255,225,235', 20, 290, 92, 130, MS - 100, { peak: 0.5, sy: 0.55, len: 1.2, thin: true })}
      {SPARKS.map(([x, y, d, c], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: (big ? 6 : 4.5) + (n % 3), height: (big ? 6 : 4.5) + (n % 3), borderRadius: '50%', background: `radial-gradient(circle, #fff 0%, #fff 30%, rgba(${c === 1 ? RED : c === 0 ? BLUE : '210,225,255'},0.9) 65%, rgba(${c === 1 ? RED : c === 0 ? BLUE : '210,225,255'},0) 100%)`, opacity: 0, animation: ani('feel-swap-spark', 520, d) }} />
      ))}
    </span>
  )
}
