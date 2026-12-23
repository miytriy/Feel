// アミュレットの召喚の演出(参考動画 12/19 162050 を30コマ/秒で1コマずつ見て作成。召喚は12コマ=0.4秒まで。14コマ付近からは消滅の演出なので、ここには入れない)
// ①0〜0.1秒: 置く場所に、ガラスの玉(しゃぼん玉のような、虹色の縁・うすく白い膜)がふくらむ。中は金色に光り、金の粒がきらめく。
// ②0.1〜0.3秒: 玉がいちばん大きくなり、中でカードが見えはじめる。虹色の弧が、横に大きく外へ広がる。
// ③0.3〜0.48秒: 玉が溶けるように消えて、アミュレットが残る。
// 描くのはCSSの勾配・枠線だけ。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
const GOLD = '255,226,140'
const RAINBOW = 'conic-gradient(from 20deg, #ffb7dc, #ffe6a6, #b9ffd6, #a6dbff, #d2b4ff, #ffb7dc)'
// 外へ広がる虹色の弧: [幅%, つぶし率, 傾き°, 遅れms, 右へのずれ%, 弧°]
const ARCS = [[150, 0.58, -6, 150, 10, 250], [190, 0.5, 8, 195, 16, 210], [235, 0.44, -3, 240, 22, 170]]
// 玉の中の金の粒: [x%, y%, 遅れms, 大きさ]
const DUST = [[44, 40, 10, 3], [58, 36, 40, 2], [36, 56, 70, 3], [64, 52, 20, 2], [50, 64, 90, 3], [28, 44, 120, 2], [72, 42, 60, 3], [46, 28, 150, 2], [60, 68, 110, 2], [34, 34, 180, 3], [70, 60, 140, 2], [52, 48, 30, 3], [40, 70, 200, 2], [66, 30, 170, 2]]

export default function AmuletSummonFx({ big = false }) {
  const bw = big ? 2 : 1.5
  return (
    <span aria-hidden="true" data-testid="fx-amulet-summon" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible' }}>
      {/* ガラスの玉(うすく白い膜) */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '124%', aspectRatio: '1', marginLeft: '-62%', marginTop: '-62%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,252,240,0.16) 0%, rgba(255,250,232,0.3) 58%, rgba(255,255,255,0.46) 80%, rgba(255,255,255,0) 100%)', boxShadow: `0 0 18px 3px rgba(255,248,226,0.5), inset 0 0 20px 2px rgba(255,255,255,0.45)`, opacity: 0, animation: ani('feel-am-bubble', 480, 0, 'ease-out') }} />
      {/* 虹色の縁 */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '124%', aspectRatio: '1', marginLeft: '-62%', marginTop: '-62%', borderRadius: '50%', background: RAINBOW, WebkitMaskImage: 'radial-gradient(circle, transparent 64%, #000 68%, #000 76%, transparent 80%)', maskImage: 'radial-gradient(circle, transparent 64%, #000 68%, #000 76%, transparent 80%)', opacity: 0, animation: ani('feel-am-rim', 480, 0, 'ease-out') }} />
      {/* 中の金の光 */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '92%', aspectRatio: '1', marginLeft: '-46%', marginTop: '-46%', borderRadius: '50%', background: `radial-gradient(circle, rgba(255,246,206,0.95) 0%, rgba(${GOLD},0.6) 34%, rgba(${GOLD},0) 68%)`, opacity: 0, animation: ani('feel-am-core', 440, 20, 'ease-out') }} />
      {/* 金の粒 */}
      {DUST.map(([x, y, d, z], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: z + (big ? 1 : 0), height: z + (big ? 1 : 0), borderRadius: '50%', background: '#fff6cc', boxShadow: `0 0 5px 1px rgba(${GOLD},0.9)`, opacity: 0, animation: ani('feel-am-dust', 260, d) }} />
      ))}
      {/* 外へ広がる虹色の弧 */}
      {ARCS.map(([w, k, tilt, d, dx, arc], n) => (
        <span key={n} style={{ ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `${-w / 2 + dx}%`, marginTop: `${-w / 2}%`, transform: `rotate(${tilt}deg) scaleY(${k})` }}>
          <span style={{ ...abs, inset: 0, borderRadius: '50%', border: `${bw}px solid rgba(255,255,255,0.85)`, boxShadow: '0 0 10px 1px rgba(190,225,255,0.6), inset 0 0 10px 1px rgba(255,214,236,0.45)', WebkitMaskImage: `conic-gradient(from ${-arc / 2 - 40}deg, transparent 0deg, #000 30deg, #000 ${arc - 30}deg, transparent ${arc}deg, transparent 360deg)`, maskImage: `conic-gradient(from ${-arc / 2 - 40}deg, transparent 0deg, #000 30deg, #000 ${arc - 30}deg, transparent ${arc}deg, transparent 360deg)`, opacity: 0, animation: ani('feel-am-arc', 380, d, 'cubic-bezier(0.25, 0.55, 0.3, 1)') }} />
        </span>
      ))}
    </span>
  )
}
