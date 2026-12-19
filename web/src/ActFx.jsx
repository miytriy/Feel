// アミュレットの【アクト】の演出(参考動画 12/19 222628 を60コマ/秒で見て作成)。
// ①0〜0.08秒: アミュレットのまわりに、だいだい色の光の輪(カードの約1.3倍)がぱっと灯り、カードの縁もだいだい色に光る。
//   中心には、白い細い十字の光(縦と横)が走り、金の粒が数個またたく。
// ②0.08〜0.28秒: ほぼそのまま光り続ける(輪はわずかに広がる)。
// ③0.28〜0.5秒: 輪・縁・十字の順にうすれて、カードに細い光の輪郭だけが残って消える。
// 描くのは CSS の勾配・枠線・影だけ。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
const ORANGE = '255,166,64'
// 金の粒: [x%, y%, 遅れms, 大きさ]
const GLINTS = [[18, 30, 30, 3], [80, 26, 60, 2], [88, 62, 20, 3], [12, 66, 90, 2], [50, 8, 45, 2], [66, 90, 75, 3]]

export default function ActFx({ big = false }) {
  const bw = big ? 3 : 2
  return (
    <span aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible' }}>
      {/* カードの縁のだいだい色の光(内側へにじむ) */}
      <span style={{ ...abs, inset: 0, borderRadius: 'inherit', boxShadow: `inset 0 0 ${big ? 18 : 12}px rgba(${ORANGE},0.85), inset 0 0 ${big ? 5 : 3}px rgba(255,236,190,0.9)`, animation: ani('feel-act-edge', 500) }} />
      {/* だいだい色の光の輪 */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '134%', aspectRatio: '1', marginLeft: '-67%', marginTop: '-67%', borderRadius: '50%', border: `${bw}px solid rgba(255,200,110,0.95)`, boxShadow: `0 0 ${big ? 22 : 14}px rgba(${ORANGE},0.9), inset 0 0 ${big ? 22 : 14}px rgba(${ORANGE},0.7)`, animation: ani('feel-act-ring', 500) }} />
      {/* 輪の外のうすい光 */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '170%', aspectRatio: '1', marginLeft: '-85%', marginTop: '-85%', borderRadius: '50%', background: `radial-gradient(circle, rgba(${ORANGE},0) 52%, rgba(${ORANGE},0.34) 66%, rgba(${ORANGE},0) 82%)`, animation: ani('feel-act-halo', 500) }} />
      {/* 白い十字の光(横・縦) */}
      <span style={{ ...abs, left: '-8%', top: '50%', width: '116%', height: big ? 2 : 1.5, marginTop: big ? -1 : -0.75, background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.95) 50%, rgba(255,255,255,0))', animation: ani('feel-act-cross', 460) }} />
      <span style={{ ...abs, left: '50%', top: '-8%', height: '116%', width: big ? 2 : 1.5, marginLeft: big ? -1 : -0.75, background: 'linear-gradient(180deg, rgba(255,255,255,0), rgba(255,255,255,0.95) 50%, rgba(255,255,255,0))', animation: ani('feel-act-cross', 460, 10) }} />
      {/* 金の粒 */}
      {GLINTS.map(([x, y, d, z], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: z + (big ? 1 : 0), height: z + (big ? 1 : 0), borderRadius: '50%', background: '#fff3c8', boxShadow: `0 0 ${big ? 7 : 5}px 1px rgba(${ORANGE},0.95)`, animation: ani('feel-act-glint', 420, d) }} />
      ))}
    </span>
  )
}
