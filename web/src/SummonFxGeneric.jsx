// 汎用の召喚の演出(参考動画「召喚汎用」を、30コマ/秒で1コマずつ見て作成。以前の召喚は SummonFx.jsx にそのまま残してある)
// 質感は画像に焼き込んである(EFFECTS.md の3。作り方は tools/bake_summon_fx.py)。ここでは、その画像を重ねて transform と opacity だけを動かす。
// ①0〜0.1秒: 出る場所に、白金の光の玉(細かい放射と、たなびく青白いもや)が現れ、ふくらむ。
// ②0.07〜0.2秒: 円形のクリーム白の盤(細かい放射の繊維・縁は金)。ガラス球のような青白い輪が2つ、少しずれて重なる。
// ③0.17〜0.4秒: 盤が淡い緑の花びら状の模様に変わり、中心から細い放射線がはっきり出る。
// ④0.23〜0.45秒: 中心が青緑の点になり、横へ細く長い光の筋が走る。長い細い弧が、盤を横切るように回る。
// ⑤0.3〜0.67秒: 青灰色のもやになって薄れ、中心に紫の小さな玉が残って消える。小さな光の粒がきらめく。カードは、もやごしに現れる。
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
// 1つの層: 大きさの出入り(s0→s1)・回転(r0→r1)・明るさの山(o)を、変数で渡す。late=true は山が中ほどに来る
const L = (ms, delay, s0, s1, o = 1, late = false, extra = {}) => ({ '--s0': s0, '--s1': s1, '--o': o, opacity: 0, animation: `${late ? 'feel-sg-late' : 'feel-sg'} ${ms}ms cubic-bezier(0.15, 0.7, 0.3, 1) ${delay}ms both`, ...extra })
const FX = '/fx/'
// 画像(カード幅に対する%の大きさで、中心に置く)
const Img = ({ src, w, dx = 0, dy = 0, style }) => <img src={`${FX}${src}.webp`} alt="" draggable={false} decoding="async" style={{ ...abs, left: `${50 + dx - w / 2}%`, top: '50%', width: `${w}%`, aspectRatio: '1', marginTop: `${-w / 2 + dy}%`, userSelect: 'none', ...style }} />
const SPARKS = [[22, 70, 330, 3], [38, 60, 360, 2], [52, 74, 390, 3], [66, 62, 350, 2], [78, 72, 410, 3], [30, 46, 420, 2], [60, 40, 440, 2], [46, 52, 380, 3], [72, 50, 460, 2], [18, 56, 400, 2]]
if (typeof Image !== 'undefined') ['sg_orb', 'sg_disc_cream', 'sg_disc_green', 'sg_burst', 'sg_core', 'sg_bubble', 'sg_arcs', 'sg_haze', 'sg_spark'].forEach((n) => { const i = new Image(); i.src = `${FX}${n}.webp`; if (i.decode) i.decode().catch(() => {}) }) // 最初の召喚で画像が間に合わないことがないよう、先に読んでおく

export default function SummonFxGeneric({ big = false }) {
  return (
    <span aria-hidden="true" data-testid="fx-summon-generic" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible' }}>
      {/* 主役: 輪郭のない大きなやわらかい光(クリーム→淡い緑→青灰)。輪や弧は、この上に薄く乗せるだけ */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '210%', aspectRatio: '1', marginLeft: '-105%', marginTop: '-105%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,250,215,0.85) 0%, rgba(255,240,180,0.45) 30%, rgba(255,235,170,0) 62%)', ...L(360, 60, 0.5, 1.1, 1) }} />
      <span style={{ ...abs, left: '50%', top: '50%', width: '230%', aspectRatio: '1', marginLeft: '-115%', marginTop: '-115%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(200,255,215,0.8) 0%, rgba(150,240,185,0.4) 32%, rgba(150,240,185,0) 62%)', ...L(420, 170, 0.6, 1.1, 0.9, true) }} />
      {/* ①光の玉 */}
      <Img src="sg_orb" w={120} style={L(280, 0, 0.35, 1.4, 1)} />
      {/* ②クリーム白の盤 */}
      <Img src="sg_disc_cream" w={142} style={L(340, 70, 0.7, 1.1, 1)} />
      {/* ガラス球の輪(少しずらして2つ) */}
      <Img src="sg_bubble" w={150} style={L(430, 90, 0.78, 1.16, 0.45)} />
      <Img src="sg_bubble" w={158} dx={9} style={L(450, 130, 0.76, 1.22, 0.3, false, { '--r0': '40deg', '--r1': '70deg' })} />
      {/* ③淡い緑の花びら状の盤 */}
      <Img src="sg_disc_green" w={146} style={L(400, 170, 0.86, 1.14, 1, true, { '--r0': '0deg', '--r1': '16deg' })} />
      {/* ③④放射線 */}
      <Img src="sg_burst" w={300} style={L(350, 180, 0.5, 1.2, 0.95, true, { '--r0': '0deg', '--r1': '10deg' })} />
      {/* ④中心の青緑の点 と 横に走る光の筋 */}
      <Img src="sg_core" w={230} style={L(340, 225, 0.5, 1.2, 1, true)} />
      <span style={{ ...abs, left: '-100%', top: '50%', width: '300%', height: 2, marginTop: -1, background: 'linear-gradient(to right, rgba(255,255,255,0), rgba(255,255,255,0.85) 40%, rgba(255,255,255,0.95) 50%, rgba(255,255,255,0.85) 60%, rgba(255,255,255,0))', ...L(290, 250, 0.2, 1, 0.9, true) }} />
      {/* 長い細い弧(回る) */}
      <Img src="sg_arcs" w={190} style={L(470, 250, 0.75, 1.08, 0.32, true, { '--r0': '-30deg', '--r1': '40deg' })} />
      <Img src="sg_arcs" w={225} style={L(470, 300, 0.75, 1.08, 0.2, true, { '--r0': '150deg', '--r1': '70deg' })} />
      {/* ⑤青灰色のもや → 中心の紫の玉 */}
      <Img src="sg_haze" w={170} style={L(400, 290, 0.9, 1.15, 1, true)} />
      <span style={{ ...abs, left: '50%', top: '50%', width: '16%', aspectRatio: '1', marginLeft: '-8%', marginTop: '-8%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(236,220,255,0.95) 0%, rgba(176,140,240,0.75) 45%, rgba(150,110,230,0) 78%)', ...L(320, 400, 1.3, 0.6, 1) }} />
      {SPARKS.map(([x, y, d, z], n) => (
        <img key={n} src={`${FX}sg_spark.webp`} alt="" draggable={false} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: (z + (big ? 1 : 0)) * 5, height: (z + (big ? 1 : 0)) * 5, marginLeft: -(z + (big ? 1 : 0)) * 2.5, marginTop: -(z + (big ? 1 : 0)) * 2.5, ...L(380, d, 0.5, 1.2, 1, true) }} />
      ))}
    </span>
  )
}
