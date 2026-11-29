// 攻撃力と体力の入れ替えの演出(元動画: 11/30 手札のユニットの、赤青のエフェクトだけ。縦の光の筋は強化エフェクトなので含めない)。青 = 攻撃力 / 赤 = 体力
// ①青の弧は攻撃力の数値の位置(上)から、赤の弧は体力の数値の位置(下)から、2本同時に、白く光る先端を先にして時計回りに約270°回る。細くくっきりした弧で、白い芯がある
// ②青と赤は色を変えず、場所を入れ替える(数字が切り替わるのは約0.3秒)。光の粒が輪のまわりに舞って、弧が消えていく。約1秒。
// 描くのはCSSの勾配だけ(画像なし)。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const HEAD = 140 // 弧の中で、先頭(光の点)がある角度
const BLUE = '80,150,255'
const RED = '255,70,90'
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
// 光の粒 [x%, y%, 遅延ms, 色(0=青 1=赤 2=白)]
const SPARKS = Array.from({ length: 24 }, (_, n) => {
  const th = ((n * 137.5) % 360) * (Math.PI / 180), rf = 0.82 + ((n * 7) % 10) / 30 // 輪(半径 約72px)のまわりに散らす
  return [50 + ((72 * rf * Math.sin(th)) / 130) * 100, 50 - ((72 * rf * Math.cos(th)) / 190) * 100, 40 + ((n * 131) % 460), n % 3]
})
// 輪の太さの切り抜き(同心円)
const ring = (a, b, c, d) => `radial-gradient(circle closest-side, transparent ${a}%, #000 ${b}%, #000 ${c}%, transparent ${d}%)`

export default function SwapFx({ big = false }) { // atk / hp は受け取るだけ(使わない)
  // 発生源: 青 = 左上45°(上から反時計回りに45°の位置)、赤 = 右下(その反対側)。そこから時計回りに225°まわる(青は下、赤は上で止まる)
  const SPAN = 225, HEAD_BLUE = 315, HEAD_RED = 135 // 先頭の開始角(上から時計回り)
  const a0Blue = HEAD_BLUE - HEAD, a0Red = HEAD_RED - HEAD // 弧の開始角 = 先頭の角度 - 先頭が弧の中で占める角度(HEAD)
  // 三日月の弧: 真ん中が太く、両端は細く消える。進む側の先端が白く明るい
  // 軌跡: 後ろへ長く細く消え、先端(進む側)に向かって太く明るくなり、先端でぷつっと切れる(そこに光の点を置く)
    const arc = (rgb, glow, a0, a1, w, delay, ms, { anim = 'feel-swap-arc', peak = 1, sy = 1, len = 1, thin = false } = {}) => {
    const dot = (thin ? 6 : 19) * (big ? 1.2 : 1)
    const base = { ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `-${w / 2}%`, marginTop: `-${w / 2}%`, borderRadius: '50%', opacity: 0, '--a0': `${a0}deg`, '--a1': `${a1}deg`, '--s0': 0.95, '--s1': 1.05, '--sy': sy, animation: ani(anim, ms, delay, 'cubic-bezier(0.3, 0.1, 0.2, 1)') }
    // 軌跡は後ろへ向かって細くなる: 太さの違う帯を5枚重ね、太い帯ほど先端側だけに出す(先端の太さ = 点の大きさ)
    const LAYERS = 5
    const trail = Array.from({ length: LAYERS }, (_, k) => {
      const f = k / (LAYERS - 1) // 0 = 一番細い(全長) … 1 = 一番太い(先端だけ)
      const half = 3 + 9 * f, c = 90, start = HEAD * len * (0.02 + 0.62 * f), end = HEAD * len
      const mask = ring(c - half - 3, c - half, c + half, c + half + 3)
      const bg = `conic-gradient(from 0deg, rgba(${rgb},0) ${start}deg, rgba(${rgb},${(0.2 + 0.18 * f) * peak}) ${start + (end - start) * 0.35}deg, rgba(${rgb},${(0.55 + 0.2 * f) * peak}) ${end - 4}deg, rgba(${glow},${peak}) ${end}deg, rgba(${glow},0) ${end + 7 * len}deg)`
      return <span key={k} style={{ ...base, background: bg, WebkitMaskImage: mask, maskImage: mask }} />
    })
    return (
      <>
        {trail}
        {/* 白い芯の細い線(全長) */}
        <span style={{ ...base, background: `conic-gradient(from 0deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,${0.7 * peak}) ${HEAD * len - 2}deg, rgba(255,255,255,0) ${(HEAD + 7) * len}deg)`, WebkitMaskImage: ring(86, 89, 91, 94), maskImage: ring(86, 89, 91, 94) }} />
        {!thin && <span style={base}>
          <span style={{ position: 'absolute', left: `${50 + 45 * Math.sin((HEAD * len * Math.PI) / 180)}%`, top: `${50 - 45 * Math.cos((HEAD * len * Math.PI) / 180)}%`, width: dot, height: dot, marginLeft: -dot / 2, marginTop: -dot / 2, borderRadius: '50%', background: `radial-gradient(circle, #fff 0%, #fff 35%, rgba(${rgb},0.95) 62%, rgba(${rgb},0) 100%)`, boxShadow: `0 0 ${dot}px ${dot / 3}px rgba(${rgb},0.85)`, opacity: 1 }} />
        </span>}
      </>
    )
  }
  const MS = 640
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible', mixBlendMode: 'screen' }}>
      {/* 青(攻撃力): 左から */}
      {arc(BLUE, '215,235,255', a0Blue, a0Blue + SPAN, 124, 30, MS, {})}
      {/* 赤(体力): 右から */}
      {arc(RED, '255,215,225', a0Red, a0Red + SPAN, 124, 30, MS)}
      {SPARKS.map(([x, y, d, c], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: (big ? 6 : 4.5) + (n % 3), height: (big ? 6 : 4.5) + (n % 3), borderRadius: '50%', background: `radial-gradient(circle, #fff 0%, #fff 30%, rgba(${c === 1 ? RED : c === 0 ? BLUE : '210,225,255'},0.9) 65%, rgba(${c === 1 ? RED : c === 0 ? BLUE : '210,225,255'},0) 100%)`, opacity: 0, animation: ani('feel-swap-spark', 520, d) }} />
      ))}
    </span>
  )
}
