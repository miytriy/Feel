// 運命の黄昏・オーディン【ファンファーレ】消滅の演出(試作。参考動画「運命の黄昏_オーディン」(12/31)の流れを見て、自前の描画で作った。約1.1秒)。
// 流れ: ①暗転 → 金の火の粉が、消される相手へ集まる(0〜0.45秒) → ②赤橙の衝撃の輪が広がる(0.25〜0.85秒)
//       → ③赤い光の柱が真上から落ち、金の球になる(0.5〜1.05秒) → ④着弾(白い閃光・金の輪)。この瞬間(1.05秒)から、ふつうの消滅(VanishFx)が始まる。
// 描くのは勾配と枠線だけ。動かすのは transform と opacity だけ(EFFECTS.md)。
import { useEffect, useState } from 'react'

export const ODIN_HIT_MS = 1050 // 着弾(ここから消滅が始まる)
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`

const CSS = `
@keyframes feel-od-dim { 0% { opacity: 0 } 18% { opacity: 1 } 78% { opacity: 1 } 100% { opacity: 0 } }
@keyframes feel-od-spark { 0% { transform: translate3d(var(--sx), var(--sy), 0) scale(1.2); opacity: 0 } 25% { opacity: 1 } 100% { transform: translate3d(0, 0, 0) scale(0.3); opacity: 0 } }
@keyframes feel-od-ring { 0% { transform: scale(0.15); opacity: 0 } 12% { opacity: 1 } 100% { transform: scale(1); opacity: 0 } }
@keyframes feel-od-beam { 0% { transform: translate3d(0, -120%, 0); opacity: 0 } 15% { opacity: 1 } 100% { transform: translate3d(0, 0, 0); opacity: 1 } }
@keyframes feel-od-beam-out { 0% { opacity: 1; transform: scaleX(1) } 100% { opacity: 0; transform: scaleX(2.4) } }
@keyframes feel-od-orb { 0% { transform: scale(0.2); opacity: 0 } 60% { transform: scale(1); opacity: 1 } 100% { transform: scale(1.5); opacity: 0 } }
@keyframes feel-od-flash { 0% { transform: scale(0.4); opacity: 0.95 } 100% { transform: scale(2.2); opacity: 0 } }
@keyframes feel-od-hitring { 0% { transform: scale(0.2); opacity: 1 } 100% { transform: scale(1.35); opacity: 0 } }
`
let injected = false
// 火の粉: [出発の角度°, 距離(カード幅に対する倍数), 遅れms, 大きさpx]
const SPARKS = Array.from({ length: 18 }, (_, i) => [i * 20 + (i % 3) * 5, 1.4 + (i % 4) * 0.35, (i % 6) * 40, 4 + (i % 3) * 2])

export default function OdinFx() {
  const [ok, setOk] = useState(injected)
  useEffect(() => {
    if (injected) return
    injected = true
    const s = document.createElement('style'); s.setAttribute('data-feel-odin', ''); s.textContent = CSS; document.head.appendChild(s)
    setOk(true)
  }, [])
  if (!ok) return null
  return (
    <span aria-hidden="true" data-testid="fx-odin" style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, zIndex: 10, pointerEvents: 'none' }}>
      {/* ①暗転(画面全体に近い大きさ。中心は消される相手) */}
      <span style={{ ...abs, left: '-200vmax', top: '-200vmax', width: '400vmax', height: '400vmax', background: 'radial-gradient(circle, rgba(20,6,10,0.35) 0%, rgba(10,4,14,0.68) 12%, rgba(6,3,10,0.78) 100%)', animation: ani('feel-od-dim', ODIN_HIT_MS + 450, 0, 'linear') }} />
      {/* ①金の火の粉(相手へ集まる) */}
      {SPARKS.map(([deg, dist, d, sz], n) => {
        const r = dist * 90
        const sx = `${Math.round(Math.cos((deg * Math.PI) / 180) * r)}px`, sy = `${Math.round(Math.sin((deg * Math.PI) / 180) * r)}px`
        return <span key={n} style={{ ...abs, left: -sz / 2, top: -sz / 2, width: sz, height: sz, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffd870 45%, rgba(255,160,40,0) 100%)', '--sx': sx, '--sy': sy, animation: ani('feel-od-spark', 520, d, 'cubic-bezier(.3,.1,.6,1)') }} />
      })}
      {/* ②赤橙の衝撃の輪 */}
      <span style={{ ...abs, left: -170, top: -170, width: 340, height: 340, borderRadius: '50%', border: '4px solid rgba(255,196,120,0.95)', boxShadow: '0 0 28px 8px rgba(255,90,40,0.8), inset 0 0 36px 10px rgba(255,120,60,0.55)', animation: ani('feel-od-ring', 640, 250) }} />
      <span style={{ ...abs, left: -120, top: -120, width: 240, height: 240, borderRadius: '50%', border: '2px solid rgba(255,230,190,0.9)', boxShadow: '0 0 18px 4px rgba(255,120,60,0.7)', animation: ani('feel-od-ring', 560, 330) }} />
      {/* ③赤い光の柱(真上から落ちる。長さは画面の高さぶん) */}
      <span style={{ ...abs, left: -22, bottom: 0, width: 44, height: '150vh', background: 'linear-gradient(0deg, rgba(255,240,200,0.98) 0%, rgba(255,120,60,0.9) 18%, rgba(220,40,40,0.7) 60%, rgba(220,40,40,0) 100%)', borderRadius: 22, boxShadow: '0 0 30px 10px rgba(255,70,50,0.55)', animation: `${ani('feel-od-beam', 520, 520, 'cubic-bezier(.5,0,.9,.6)')}, feel-od-beam-out 300ms ease-out ${ODIN_HIT_MS}ms both` }} />
      {/* ③金の球 */}
      <span style={{ ...abs, left: -34, top: -34, width: 68, height: 68, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffe39a 38%, rgba(255,170,60,0.85) 62%, rgba(255,120,40,0) 100%)', animation: ani('feel-od-orb', 560, 560, 'ease-in') }} />
      {/* ④着弾: 白い閃光と金の輪 */}
      <span style={{ ...abs, left: -90, top: -90, width: 180, height: 180, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, rgba(255,235,180,0.9) 35%, rgba(255,150,60,0) 100%)', animation: ani('feel-od-flash', 380, ODIN_HIT_MS, 'ease-out') }} />
      <span style={{ ...abs, left: -150, top: -150, width: 300, height: 300, borderRadius: '50%', border: '3px solid rgba(255,214,140,0.95)', boxShadow: '0 0 22px 6px rgba(255,150,50,0.8)', animation: ani('feel-od-hitring', 520, ODIN_HIT_MS, 'ease-out') }} />
    </span>
  )
}

// 着弾までの間、子を出さない(消滅の演出を、着弾の瞬間に始めるため)
export function After({ ms, children }) {
  const [on, setOn] = useState(ms <= 0)
  useEffect(() => { if (ms <= 0) return undefined; const t = setTimeout(() => setOn(true), ms); return () => clearTimeout(t) }, [ms])
  return on ? children : null
}
