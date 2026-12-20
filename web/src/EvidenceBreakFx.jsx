// 【証拠】アミュレットの破壊の演出(参考動画 12/19 222628_1 を30コマ/秒で見て作成。約0.75秒)。
// ①0〜0.1秒: 置いてあった場所に、白〜金色の光の玉が弾け、細い光の筋(トゲ)が放射状に走る。
// ②0.07〜0.4秒: うす紫の輪(ガラスのような縁)が広がり、紫の結晶の破片が外へ飛ぶ。中には金色の光が残る。
// ③0.3〜0.75秒: 輪が暗い紫になり、中心が赤紫に沈みながら、すこし広がってうすれ、暗い紫のにじみだけが残って消える。
// 描くのはCSSの勾配・枠線だけ。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
// 光の筋: [角度°, 長さ%, 遅れms]
const RAYS = Array.from({ length: 16 }, (_, i) => [i * 22.5 + (i % 2 ? 4 : -3), i % 2 ? 78 : 104, i % 3 * 8])
// 結晶の破片: [角度°, 飛ぶ距離%, 大きさ, 遅れms, 三角か]
const SHARDS = [[10, 96, 7, 60, 1], [38, 112, 5, 80, 0], [64, 90, 6, 70, 1], [95, 104, 7, 90, 0], [128, 94, 5, 60, 1], [158, 110, 6, 85, 0], [190, 98, 7, 70, 1], [222, 108, 5, 95, 0], [250, 92, 6, 60, 1], [282, 106, 7, 80, 0], [312, 96, 5, 75, 1], [345, 112, 6, 90, 0]]

export default function EvidenceBreakFx({ big = false }) {
  const bw = big ? 3 : 2
  const k = big ? 1.25 : 1
  return (
    <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%', width: '150%', aspectRatio: '1', transform: 'translate(-50%, -50%)', pointerEvents: 'none', zIndex: 9, overflow: 'visible' }}>
      {/* 暗い紫のにじみ(最後まで残る) */}
      <span style={{ ...abs, inset: '-14%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(96,40,82,0.72) 0%, rgba(70,40,120,0.5) 38%, rgba(60,40,120,0) 72%)', animation: ani('feel-evb-smudge', 760, 0) }} />
      {/* 白〜金の光の玉 */}
      <span style={{ ...abs, inset: '14%', borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #fff4c8 34%, rgba(255,206,110,0.85) 60%, rgba(255,170,90,0) 100%)', boxShadow: '0 0 28px 10px rgba(255,236,190,0.75)', animation: ani('feel-evb-burst', 300, 0) }} />
      {/* 光の筋(放射状) */}
      {RAYS.map(([deg, len, d], n) => (
        <span key={n} style={{ ...abs, left: '50%', top: '50%', width: `${len * 0.5}%`, height: big ? 2.5 : 2, marginTop: big ? -1.25 : -1, transformOrigin: '0 50%', background: 'linear-gradient(90deg, rgba(255,255,255,0.95), rgba(255,236,190,0))', ['--a']: `${deg}deg`, animation: ani('feel-evb-ray', 240, d) }} />
      ))}
      {/* うす紫のガラスの輪 */}
      <span style={{ ...abs, inset: '6%', borderRadius: '50%', border: `${bw + 1}px solid rgba(232,218,255,0.98)`, boxShadow: '0 0 22px 6px rgba(160,116,255,0.9), inset 0 0 26px 8px rgba(160,116,255,0.7)', animation: ani('feel-evb-ring', 520, 50) }} />
      {/* 輪が暗い紫に沈む */}
      <span style={{ ...abs, inset: '4%', borderRadius: '50%', border: `${bw}px solid rgba(150,110,230,0.8)`, background: 'radial-gradient(circle, rgba(120,48,88,0.55) 0%, rgba(90,50,150,0.38) 60%, rgba(90,50,150,0.12) 100%)', animation: ani('feel-evb-ring2', 560, 160) }} />
      {/* 結晶の破片(外側の箱を回して、箱の長さ=半径ぶん、%で飛ばす。中の破片は別に回る) */}
      {SHARDS.map(([deg, dist, z, d, tri], n) => (
        <span key={`s${n}`} style={{ ...abs, left: '50%', top: '50%', width: '50%', height: 0, transformOrigin: '0 50%', ['--a']: `${deg}deg`, ['--d']: `${dist}%`, animation: ani('feel-evb-shard', 460, d) }}>
          <span style={{ ...abs, left: 0, top: 0, width: z * k, height: z * k * 1.5, marginLeft: -z * k / 2, marginTop: -z * k * 0.75, background: 'linear-gradient(135deg, #f4ecff, #a47cff)', clipPath: tri ? 'polygon(50% 0, 100% 100%, 0 100%)' : 'polygon(30% 0, 100% 40%, 70% 100%, 0 60%)', filter: 'drop-shadow(0 0 4px rgba(190,160,255,0.95))', animation: ani('feel-evb-spin', 460, d, 'linear') }} />
        </span>
      ))}
    </span>
  )
}
