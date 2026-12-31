// 運命の黄昏・オーディン【ファンファーレ】消滅の演出(試作。参考動画「運命の黄昏_オーディン」(12/31)の流れを見て、自前の描画で作った。約1.1秒)。
// 流れ(動画と同じ順番。着弾 ODIN_HIT_MS = 2.4秒): ①暗転 + 暗い雲(0〜0.3秒) → ②馬が走る(金色に光る目と光の尾。0.3〜1.25秒)
//       → ③細い金の槍が真上から落ちる(1.1〜1.4秒) → ④赤橙の大きな爆発の輪(槍が中心に刺さって見える。1.4〜1.95秒) + 金の光条と煙(1.5〜2.1秒)
//       → ⑤赤い光の柱が落ち、金の球になって相手へ降りる(1.9〜2.4秒) → ⑥着弾(白い閃光・金の輪)。この瞬間(2.4秒)から、ふつうの消滅(VanishFx)が始まる。
// 描くのは勾配と枠線だけ。動かすのは transform と opacity だけ(EFFECTS.md)。
import { useEffect, useState } from 'react'

export const ODIN_HIT_MS = 2400 // 着弾(ここから消滅が始まる)
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
// 始まりの形が「見えている」アニメ(閃光・着弾の輪・槍の残り)は、始まるまで隠しておく(both にすると、遅れの間も最初の形が出てしまう)
const aniLate = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms forwards`

const CSS = `
@keyframes feel-od-dim { 0% { opacity: 0 } 10% { opacity: 1 } 88% { opacity: 1 } 100% { opacity: 0 } }
@keyframes feel-od-spark { 0% { transform: translate3d(var(--sx), var(--sy), 0) scale(1.2); opacity: 0 } 25% { opacity: 1 } 100% { transform: translate3d(0, 0, 0) scale(0.3); opacity: 0 } }
@keyframes feel-od-run { 0% { transform: translate3d(var(--x0), var(--y0), 0) scale(0.45); opacity: 0 } 15% { opacity: 1 } 80% { opacity: 1 } 100% { transform: translate3d(var(--x1), var(--y1), 0) scale(1.5); opacity: 0 } }
@keyframes feel-od-smoke { 0% { transform: translate3d(var(--x0), 0, 0) scale(0.6); opacity: 0 } 25% { opacity: 0.9 } 100% { transform: translate3d(var(--x1), -20px, 0) scale(1.4); opacity: 0 } }
@keyframes feel-od-spear { 0% { transform: translate3d(0, -60%, 0); opacity: 0 } 30% { opacity: 1 } 100% { transform: translate3d(0, 0, 0); opacity: 1 } }
@keyframes feel-od-spearstay { 0% { opacity: 1; transform: scale(1) } 100% { opacity: 0; transform: scale(1.15) } }
@keyframes feel-od-rayout { 0% { transform: scaleX(0.1); opacity: 0 } 25% { opacity: 1 } 100% { transform: scaleX(1); opacity: 0 } }
@keyframes feel-od-ring { 0% { transform: scale(0.15); opacity: 0 } 12% { opacity: 1 } 100% { transform: scale(1); opacity: 0 } }
@keyframes feel-od-beam { 0% { transform: translate3d(0, -120%, 0); opacity: 0 } 15% { opacity: 1 } 100% { transform: translate3d(0, 0, 0); opacity: 1 } }
@keyframes feel-od-beam-out { 0% { opacity: 1; transform: scaleX(1) } 100% { opacity: 0; transform: scaleX(2.4) } }
@keyframes feel-od-orb { 0% { transform: scale(0.2); opacity: 0 } 60% { transform: scale(1); opacity: 1 } 100% { transform: scale(1.5); opacity: 0 } }
@keyframes feel-od-flash { 0% { transform: scale(0.4); opacity: 0.95 } 100% { transform: scale(2.2); opacity: 0 } }
@keyframes feel-od-hitring { 0% { transform: scale(0.2); opacity: 1 } 100% { transform: scale(1.35); opacity: 0 } }
`
let injected = false
// 馬: [出発 x, y, 到着 x, y, 遅れms]。金色の目(2つ)と、うしろへ伸びる光の尾。左下から右上へ、手前に向かって大きくなりながら駆ける(座標はカードの中心からのpx)
const EXP_Y = -150 // 爆発(槍が刺さる点)の高さ: 相手の少し上(動画では画面の中央付近)
const RAYS = Array.from({ length: 14 }, (_, i) => i * (360 / 14) + (i % 2 ? 6 : 0))
const RUN = [[-330, 110, 300, -70, 0], [-300, 40, 330, -120, 90], [-340, 170, 260, -20, 170], [-280, 80, 340, -90, 260], [-320, 130, 290, -150, 350], [-300, 20, 320, -40, 430]]
// 雲: [x0, x1, 遅れms, 大きさpx]
const SMOKE = [[-300, -120, 0, 300], [-150, 80, 60, 340], [60, 260, 120, 320], [-260, 40, 200, 380], [0, 300, 260, 340], [-120, 180, 360, 360]]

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
      {/* ①暗い雲 */}
      {SMOKE.map(([x0, x1, d, sz], n) => (
        <span key={`sm${n}`} style={{ ...abs, left: -sz / 2, top: -sz / 2 + (n % 3) * 18, width: sz, height: sz * 0.7, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(40,26,44,0.85) 0%, rgba(26,16,34,0.6) 45%, rgba(20,12,28,0) 72%)', '--x0': `${x0}px`, '--x1': `${x1}px`, animation: ani('feel-od-smoke', 1300, d + 150, 'ease-out') }} />
      ))}
      {/* ①馬が走る: 金色の目(2つ)と、うしろへ伸びる光の尾 */}
      {RUN.map(([x0, y0, x1, y1, d], n) => {
        const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI
        return (
          <span key={`run${n}`} style={{ ...abs, left: 0, top: 0, width: 0, height: 0, '--x0': `${x0}px`, '--y0': `${y0}px`, '--x1': `${x1}px`, '--y1': `${y1}px`, animation: ani('feel-od-run', 620, d + 300, 'cubic-bezier(.4,.1,.7,1)') }}>
            <span style={{ position: 'absolute', left: -150, top: -6, width: 150, height: 12, borderRadius: 6, background: 'linear-gradient(90deg, rgba(255,150,40,0), rgba(255,190,80,0.55) 70%, rgba(255,240,190,0.95) 100%)', transform: `rotate(${ang}deg)`, transformOrigin: '100% 50%' }} />
            <span style={{ position: 'absolute', left: -14, top: -10, width: 16, height: 16, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffe39a 40%, rgba(255,170,60,0) 100%)' }} />
            <span style={{ position: 'absolute', left: 6, top: -10, width: 16, height: 16, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffe39a 40%, rgba(255,170,60,0) 100%)' }} />
          </span>
        )
      })}
      {/* ③細い金の槍(真上から落ちる)。爆発の中心(相手より少し上)に刺さる */}
      <span style={{ ...abs, left: -3, top: EXP_Y - 220, width: 6, height: 220, borderRadius: 3, background: 'linear-gradient(180deg, rgba(255,214,120,0), rgba(255,226,150,0.95) 60%, #fff 100%)', boxShadow: '0 0 14px 4px rgba(255,190,80,0.7)', animation: `${ani('feel-od-spear', 300, 1100, 'cubic-bezier(.5,0,.9,.5)')}, feel-od-spearstay 350ms ease-out 1400ms forwards` }} />
      <span style={{ ...abs, opacity: 0, left: -9, top: EXP_Y - 22, width: 18, height: 44, background: 'linear-gradient(180deg, #fff, #ffcf70 60%, #c04030)', clipPath: 'polygon(50% 100%, 0 30%, 40% 36%, 40% 0, 60% 0, 60% 36%, 100% 30%)', animation: aniLate('feel-od-spearstay', 700, 1400, 'ease-out') }} />
      {/* ④赤橙の大きな爆発の輪(2重)と、金の光条 */}
      <span style={{ ...abs, left: -230, top: EXP_Y - 230, width: 460, height: 460, borderRadius: '50%', border: '5px solid rgba(255,190,110,0.95)', boxShadow: '0 0 36px 12px rgba(255,80,40,0.85), inset 0 0 50px 14px rgba(255,110,50,0.6)', animation: ani('feel-od-ring', 560, 1400) }} />
      <span style={{ ...abs, left: -160, top: EXP_Y - 160, width: 320, height: 320, borderRadius: '50%', border: '2px solid rgba(255,236,200,0.95)', boxShadow: '0 0 20px 5px rgba(255,120,60,0.8)', animation: ani('feel-od-ring', 520, 1470) }} />
      <span style={{ ...abs, opacity: 0, left: -110, top: EXP_Y - 110, width: 220, height: 220, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, rgba(255,226,160,0.9) 30%, rgba(255,110,50,0.5) 62%, rgba(255,80,40,0) 100%)', animation: aniLate('feel-od-flash', 420, 1400, 'ease-out') }} />
      {RAYS.map((deg, n) => (
        <span key={`ray${n}`} style={{ ...abs, left: 0, top: EXP_Y - 1.5, width: 260, height: 3, transformOrigin: '0 50%', rotate: `${deg}deg`, background: 'linear-gradient(90deg, rgba(255,250,220,0.95), rgba(255,190,80,0.7) 40%, rgba(255,150,40,0))', animation: ani('feel-od-rayout', 560, 1500 + (n % 3) * 30) }} />
      ))}
      {/* ⑤赤い光の柱(相手へ降りる)と金の球 */}
      <span style={{ ...abs, left: -22, bottom: 0, width: 44, height: '150vh', background: 'linear-gradient(0deg, rgba(255,240,200,0.98) 0%, rgba(255,120,60,0.9) 18%, rgba(220,40,40,0.7) 60%, rgba(220,40,40,0) 100%)', borderRadius: 22, boxShadow: '0 0 30px 10px rgba(255,70,50,0.55)', animation: `${ani('feel-od-beam', 520, 1880, 'cubic-bezier(.5,0,.9,.6)')}, feel-od-beam-out 300ms ease-out ${ODIN_HIT_MS}ms forwards` }} />
      <span style={{ ...abs, left: -34, top: -34, width: 68, height: 68, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffe39a 38%, rgba(255,170,60,0.85) 62%, rgba(255,120,40,0) 100%)', animation: ani('feel-od-orb', 560, 1840, 'ease-in') }} />
      {/* ④着弾: 白い閃光と金の輪 */}
      <span style={{ ...abs, opacity: 0, left: -90, top: -90, width: 180, height: 180, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, rgba(255,235,180,0.9) 35%, rgba(255,150,60,0) 100%)', animation: aniLate('feel-od-flash', 380, ODIN_HIT_MS, 'ease-out') }} />
      <span style={{ ...abs, opacity: 0, left: -150, top: -150, width: 300, height: 300, borderRadius: '50%', border: '3px solid rgba(255,214,140,0.95)', boxShadow: '0 0 22px 6px rgba(255,150,50,0.8)', animation: aniLate('feel-od-hitring', 520, ODIN_HIT_MS, 'ease-out') }} />
    </span>
  )
}

// 着弾までの間、子を出さない(消滅の演出を、着弾の瞬間に始めるため)
export function After({ ms, children }) {
  const [on, setOn] = useState(ms <= 0)
  useEffect(() => { if (ms <= 0) return undefined; const t = setTimeout(() => setOn(true), ms); return () => clearTimeout(t) }, [ms])
  return on ? children : null
}
