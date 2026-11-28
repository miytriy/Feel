// レア度の枠(原作の動画のユニットの枠を参考にした): ブロンズ=銅色 / シルバー=銀 / ゴールド=金(二重線) / レジェンド=紫〜虹の枠+水晶のかざり。
// カードの内側に、細い輪(グラデーション)を重ねるだけ。動かさない(静止画なので、60fpsに影響しない)。
const RINGS = {
  bronze: { g: 'linear-gradient(135deg, #e2a46c 0%, #8d5329 40%, #c98a52 68%, #6f3f1f 100%)', glow: 'rgba(190,120,60,0.35)' },
  silver: { g: 'linear-gradient(135deg, #f7f9fe 0%, #aeb7cb 40%, #eef1f8 68%, #8b94aa 100%)', glow: 'rgba(200,210,235,0.35)' },
  gold: { g: 'linear-gradient(135deg, #fff3b8 0%, #d4a03a 38%, #f9e08e 65%, #a8741c 100%)', glow: 'rgba(240,200,90,0.45)' },
  legend: { g: 'linear-gradient(135deg, #c9a6ff 0%, #8fb4ff 24%, #7fe3ff 42%, #ffb3e6 68%, #b9a0ff 100%)', glow: 'rgba(170,150,255,0.55)' },
}
const ring = (t, inset, g, extra) => ({
  position: 'absolute', inset, borderRadius: 'inherit', pointerEvents: 'none', padding: t, background: g, boxSizing: 'border-box',
  WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)', WebkitMaskComposite: 'xor', maskComposite: 'exclude', ...extra,
})
// 水晶のかざり(レジェンド): 四隅と左右の中ほどに、白〜桃色のとがった菱形
const GEMS = [['0%', '0%'], ['100%', '0%'], ['0%', '100%'], ['100%', '100%'], ['0%', '50%'], ['100%', '50%']]
export default function RarityFrame({ rarity, big = false }) {
  const r = RINGS[rarity]
  if (!r) return null
  const t = big ? 3 : 2.5
  const gem = big ? 9 : 7
  return (
    <span aria-hidden="true" data-testid={`rarity-${rarity}`} style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none', boxShadow: `inset 0 0 6px 0 ${r.glow}` }}>
      <span style={ring(t, 0, r.g)} />
      {big && (rarity === 'gold' || rarity === 'legend') && <span style={ring(1, t + 1.5, r.g, { opacity: 0.75 })} />}
      {rarity === 'legend' && GEMS.map(([x, y], n) => (
        <span key={n} style={{ position: 'absolute', left: x, top: y, width: gem, height: gem * 1.5, marginLeft: -gem / 2, marginTop: -gem * 0.75, background: 'linear-gradient(180deg, #ffffff, #e9d9ff 55%, #ffc3ec)', clipPath: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)', filter: 'drop-shadow(0 0 2px rgba(190,170,255,0.9))', transform: n >= 4 ? 'rotate(90deg)' : undefined }} />
      ))}
    </span>
  )
}
