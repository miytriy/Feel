// 攻撃力と体力の入れ替えの演出(元動画: 11/29 カードの上で、光の球が渦を巻いて広がる)。青 = 攻撃力 / 赤 = 体力(動画のカードの、左の青いバッジ・右の赤いバッジの色)
// ①白紫の核が灯り、星のような細かい光の輪が広がる ②青と赤の光が、それぞれ尾を引きながら、中心のまわりを半周して場所を入れ替える
// ③入れ替わる瞬間(約0.3秒)に、数字が切り替わり、白紫の閃光と輪が走る ④光の粒が舞って消える。約1.1秒。
// 描くのはCSSの勾配だけ(画像なし)。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const BLUE = '74,168,255'
const RED = '255,84,104'
const CORE = '232,222,255'
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
const SPARKS = [[16, 30, 160], [84, 26, 200], [30, 76, 240], [72, 70, 120], [50, 14, 280], [10, 56, 320], [90, 52, 260], [58, 86, 340], [38, 22, 180], [66, 36, 300]]

export default function SwapFx({ big = false }) { // atk / hp は受け取るだけ(使わない)
  // 渦の尾: 円の縁だけを、色のついた弧にして、半周ぶん回す(弧の先が明るく、後ろへ消えていく)
  const tail = (rgb, from, delay, len = 1, w = 112, a = 1, head = '255,255,255') => (
    <span style={{ ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `-${w / 2}%`, marginTop: `-${w / 2}%`, borderRadius: '50%',
      background: `conic-gradient(from ${from}deg, rgba(${rgb},0) 0deg, rgba(${rgb},${0.22 * a}) ${50 * len}deg, rgba(${rgb},${0.6 * a}) ${115 * len}deg, rgba(${rgb},${0.95 * a}) ${190 * len}deg, rgba(${head},${a}) ${204 * len}deg, rgba(${rgb},0) ${214 * len}deg)`,
      WebkitMaskImage: 'radial-gradient(circle closest-side, transparent 72%, #000 77%, #000 91%, transparent 96%)', maskImage: 'radial-gradient(circle closest-side, transparent 72%, #000 77%, #000 91%, transparent 96%)',
      opacity: 0, animation: ani('feel-swap-tail', 700, delay, 'cubic-bezier(0.35, 0.05, 0.25, 1)') }} />
  )
  // 光の球: 青は左から右へ、赤は右から左へ(中心のまわりの半周)
  const orb = (rgb, side, delay) => (
    <span style={{ ...abs, left: '50%', top: '50%', width: '112%', aspectRatio: '1', marginLeft: '-56%', marginTop: '-56%', opacity: 0, animation: ani('feel-swap-orbit', 700, delay, 'cubic-bezier(0.35, 0.05, 0.25, 1)'), '--from': side === 'l' ? '0deg' : '180deg' }}>
      <span style={{ position: 'absolute', left: '-5%', top: '50%', width: big ? 24 : 18, height: big ? 24 : 18, marginTop: big ? -12 : -9, borderRadius: '50%', background: `radial-gradient(circle, #fff 0%, rgba(${rgb},1) 45%, rgba(${rgb},0) 75%)`, boxShadow: `0 0 14px 4px rgba(${rgb},0.9)` }} />
    </span>
  )
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible' }}>
      {/* 白紫の核(渦の中心): ふくらんで灯り、入れ替わる瞬間に最も強くなる */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '96%', aspectRatio: '1', marginLeft: '-48%', marginTop: '-48%', borderRadius: '50%', background: `radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(${CORE},0.7) 22%, rgba(150,120,255,0.38) 50%, rgba(120,90,255,0) 72%)`, opacity: 0, animation: ani('feel-swap-core', 1000, 0, 'ease-in-out') }} />
      {/* 光の輪: 細かい光が連なった輪が、中心から広がる(2本) */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '104%', aspectRatio: '1', marginLeft: '-52%', marginTop: '-52%', borderRadius: '50%', border: `${big ? 2 : 1.5}px solid rgba(${CORE},0.95)`, boxShadow: `0 0 8px 1px rgba(150,130,255,0.8), inset 0 0 8px rgba(${CORE},0.5)`, opacity: 0, animation: ani('feel-swap-ring', 700, 0, 'cubic-bezier(0.2, 0.7, 0.25, 1)') }} />
      <span style={{ ...abs, left: '50%', top: '50%', width: '104%', aspectRatio: '1', marginLeft: '-52%', marginTop: '-52%', borderRadius: '50%', border: `${big ? 2 : 1.5}px solid rgba(255,255,255,0.95)`, boxShadow: `0 0 12px 3px rgba(${CORE},0.9)`, opacity: 0, animation: ani('feel-swap-burst', 520, 300, 'cubic-bezier(0.15, 0.7, 0.25, 1)') }} />
      {/* 青(攻撃力)と赤(体力): それぞれ尾を引きながら、半周して入れ替わる */}
      {tail(BLUE, 66, 60)}
      {tail(RED, 246, 60)}
      {tail(BLUE, 88, 100, 0.8, 100, 0.55, BLUE)}
      {tail(RED, 268, 100, 0.8, 100, 0.55, RED)}
      {orb(BLUE, 'l', 60)}
      {orb(RED, 'r', 60)}
      {/* 入れ替わる瞬間の閃光 */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '70%', aspectRatio: '1', marginLeft: '-35%', marginTop: '-35%', borderRadius: '50%', background: `radial-gradient(circle, #fff 0%, rgba(${CORE},0.85) 30%, rgba(${CORE},0) 70%)`, opacity: 0, animation: ani('feel-swap-flash', 360, 270, 'ease-out') }} />
      {SPARKS.map(([x, y, d], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: big ? 4 : 3, height: big ? 4 : 3, borderRadius: '50%', background: '#fff', boxShadow: `0 0 6px 1px rgba(${n % 2 ? BLUE : RED},0.95)`, opacity: 0, animation: ani('feel-swap-spark', 520, d) }} />
      ))}
    </span>
  )
}
