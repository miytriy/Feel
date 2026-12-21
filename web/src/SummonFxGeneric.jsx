// 汎用の召喚の演出(参考動画「召喚汎用」を、30コマ/秒で1コマずつ見て作成。以前の召喚は SummonFx.jsx にそのまま残してある)
// ①0〜0.1秒: 出る場所に、小さな白金の光の玉(薄い泡の輪つき)が現れ、カードの大きさへふくらむ。
// ②0.07〜0.2秒: カードの形のクリーム白の閃光(細かい放射の筋つき)。ガラスのような青白い輪が2つ、少しずれて重なる。
// ③0.17〜0.4秒: 閃光が淡い緑に変わり、縁は金色。中心から細い放射線がはっきり出る。
// ④0.23〜0.45秒: 中心が青緑の点になり、横へ細く長い光の筋が走る。大きな細い弧が、画面を横切るように回る。
// ⑤0.3〜0.67秒: 青灰色のもやになって薄れ、中心に紫の小さな玉が残って消える。小さな光の粒がきらめく。カードは、もやごしに現れる。
// 描くのはCSSの勾配・枠線だけ。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ARCH = '50% 50% 10% 10% / 32% 32% 10% 10%'
// 1つの層: 大きさの出入り(s0→s1)と、明るさの山(o)を、変数で渡す。late=true は山が中ほどに来る
const L = (ms, delay, s0, s1, o = 1, late = false, extra = {}) => ({ '--s0': s0, '--s1': s1, '--o': o, opacity: 0, animation: `${late ? 'feel-sg-late' : 'feel-sg'} ${ms}ms cubic-bezier(0.15, 0.7, 0.3, 1) ${delay}ms both`, ...extra })
const SPARKS = [[22, 70, 330, 3], [38, 60, 360, 2], [52, 74, 390, 3], [66, 62, 350, 2], [78, 72, 410, 3], [30, 46, 420, 2], [60, 40, 440, 2], [46, 52, 380, 3], [72, 50, 460, 2], [18, 56, 400, 2]]

export default function SummonFxGeneric({ big = false }) {
  const bw = big ? 2 : 1.5
  return (
    <span aria-hidden="true" data-testid="fx-summon-generic" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible' }}>
      {/* ①小さな光の玉 */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '46%', aspectRatio: '1', marginLeft: '-23%', marginTop: '-23%', borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, rgba(255,240,190,0.95) 28%, rgba(255,226,160,0.4) 58%, rgba(255,226,160,0) 74%)', ...L(260, 0, 0.3, 1.5, 1) }} />
      {/* ②クリーム白の閃光(カードの形) */}
      <span style={{ ...abs, inset: '-4%', borderRadius: ARCH, background: 'radial-gradient(ellipse at 50% 50%, #fffef0 0%, rgba(255,250,210,0.96) 45%, rgba(255,240,170,0.7) 78%, rgba(255,235,160,0) 100%)', ...L(340, 70, 0.7, 1.12, 1) }} />
      <span style={{ ...abs, inset: '-4%', borderRadius: ARCH, background: 'repeating-conic-gradient(rgba(255,255,255,0.8) 0deg 1.2deg, rgba(255,255,255,0) 1.2deg 6deg)', WebkitMaskImage: 'radial-gradient(ellipse, #000 0%, #000 55%, transparent 90%)', maskImage: 'radial-gradient(ellipse, #000 0%, #000 55%, transparent 90%)', ...L(340, 90, 0.7, 1.2, 0.9) }} />
      {/* ③淡い緑の閃光(縁は金) */}
      <span style={{ ...abs, inset: '-6%', borderRadius: ARCH, background: 'radial-gradient(ellipse at 50% 50%, rgba(214,255,224,0.98) 0%, rgba(150,240,185,0.78) 42%, rgba(255,230,130,0.55) 84%, rgba(255,226,120,0) 100%)', ...L(380, 170, 0.88, 1.16, 1, true) }} />
      {/* ③④放射線(中心から細く) */}
      <span style={{ ...abs, inset: '-30%', borderRadius: '50%', background: 'repeating-conic-gradient(rgba(255,255,255,0.95) 0deg 0.9deg, rgba(255,255,255,0) 0.9deg 7.5deg)', WebkitMaskImage: 'radial-gradient(circle, #000 0%, #000 30%, transparent 62%)', maskImage: 'radial-gradient(circle, #000 0%, #000 30%, transparent 62%)', ...L(340, 180, 0.55, 1.4, 0.95, true) }} />
      {/* ④中心の青緑の点と、横に走る光の筋 */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '26%', aspectRatio: '1', marginLeft: '-13%', marginTop: '-13%', borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, rgba(150,255,225,0.9) 30%, rgba(110,220,230,0.35) 62%, rgba(110,220,230,0) 80%)', ...L(320, 230, 0.6, 1.4, 1, true) }} />
      <span style={{ ...abs, left: '-100%', top: '50%', width: '300%', height: 2, marginTop: -1, background: 'linear-gradient(to right, rgba(255,255,255,0), rgba(255,255,255,0.85) 40%, rgba(255,255,255,0.95) 50%, rgba(255,255,255,0.85) 60%, rgba(255,255,255,0))', ...L(280, 250, 0.2, 1, 0.9, true, { transformOrigin: '50% 50%' }) }} />
      {/* ガラスのような輪(少しずらして2つ) */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '118%', aspectRatio: '1', marginLeft: '-59%', marginTop: '-59%', borderRadius: '50%', border: `${bw}px solid rgba(214,236,255,0.9)`, boxShadow: '0 0 10px 1px rgba(200,230,255,0.6), inset 0 0 12px rgba(200,230,255,0.4)', ...L(420, 90, 0.8, 1.2, 0.9) }} />
      <span style={{ ...abs, left: '56%', top: '50%', width: '124%', aspectRatio: '1', marginLeft: '-62%', marginTop: '-62%', borderRadius: '50%', border: `${bw}px solid rgba(235,246,255,0.85)`, boxShadow: '0 0 10px 1px rgba(255,240,190,0.55)', ...L(440, 130, 0.78, 1.26, 0.85) }} />
      {/* 横切る大きな細い弧 */}
      {[[230, 0.62, -14, 270, 150], [270, 0.55, 12, 320, -130], [320, 0.5, -4, 360, 110]].map(([w, k, tilt, d, spin], n) => (
        <span key={n} style={{ ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `${-w / 2}%`, marginTop: `${-w / 2}%`, transform: `rotate(${tilt}deg) scaleY(${k})` }}>
          <span style={{ ...abs, inset: 0, borderRadius: '50%', border: `${bw}px solid rgba(255,255,255,0.85)`, boxShadow: '0 0 6px rgba(255,248,214,0.6)', WebkitMaskImage: 'conic-gradient(from 20deg, transparent 0deg, #000 40deg, #000 150deg, transparent 190deg, transparent 360deg)', maskImage: 'conic-gradient(from 20deg, transparent 0deg, #000 40deg, #000 150deg, transparent 190deg, transparent 360deg)', ...L(420, d, 0.7, 1, 0.9, true, { '--r0': '0deg', '--r1': `${spin}deg` }) }} />
        </span>
      ))}
      {/* ⑤青灰色のもや → 中心の紫の玉 */}
      <span style={{ ...abs, inset: '-8%', borderRadius: ARCH, background: 'radial-gradient(ellipse, rgba(170,190,215,0.55) 0%, rgba(150,175,205,0.4) 55%, rgba(150,175,205,0) 100%)', ...L(380, 300, 0.95, 1.12, 1, true) }} />
      <span style={{ ...abs, left: '50%', top: '50%', width: '16%', aspectRatio: '1', marginLeft: '-8%', marginTop: '-8%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(236,220,255,0.95) 0%, rgba(176,140,240,0.75) 45%, rgba(150,110,230,0) 78%)', ...L(320, 400, 1.3, 0.6, 1) }} />
      {SPARKS.map(([x, y, d, z], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: z + (big ? 1 : 0), height: z + (big ? 1 : 0), borderRadius: '50%', background: '#fff6c8', boxShadow: '0 0 5px 1px rgba(255,226,140,0.8)', ...L(380, d, 0.5, 1.2, 1, true, { '--r0': '0deg' }) }} />
      ))}
    </span>
  )
}
