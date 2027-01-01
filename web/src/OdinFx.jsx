// 運命の黄昏・オーディン【ファンファーレ】消滅の演出(試作。参考動画「運命の黄昏_オーディン」(12/31)の流れを見て、自前の描画で作った。約1.1秒)。
// 流れ(動画と同じ順番。着弾 ODIN_HIT_MS = 2.4秒): ①暗転 + 暗い雲(0〜0.3秒) → ②馬が走る(金色に光る目と光の尾。0.3〜1.25秒)
//       → ③細い金の槍が真上から落ちる(1.1〜1.4秒) → ④赤橙の大きな爆発の輪(槍が中心に刺さって見える。1.4〜1.95秒) + 金の光条と煙(1.5〜2.1秒)
//       → ⑤赤い光の柱が落ち、金の球になって相手へ降りる(1.9〜2.4秒) → ⑥着弾(白い閃光・金の輪)。この瞬間(2.4秒)から、ふつうの消滅(VanishFx)が始まる。
// 描くのは勾配と枠線だけ。動かすのは transform と opacity だけ(EFFECTS.md)。
import { useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'

export const ODIN_HIT_MS = 2400 // 着弾(ここから消滅が始まる)
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
// 始まりの形が「見えている」アニメ(閃光・着弾の輪・槍の残り)は、始まるまで隠しておく(both にすると、遅れの間も最初の形が出てしまう)
const aniLate = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms forwards`

const CSS = `
@keyframes feel-od-dim { 0% { opacity: 0 } 10% { opacity: 1 } 88% { opacity: 1 } 100% { opacity: 0 } }
@keyframes feel-od-spark { 0% { transform: translate3d(var(--sx), var(--sy), 0) scale(1.2); opacity: 0 } 25% { opacity: 1 } 100% { transform: translate3d(0, 0, 0) scale(0.3); opacity: 0 } }
@keyframes feel-od-run { 0% { transform: translate3d(var(--x0), var(--y0), 0) scale(0.45); opacity: 0 } 15% { opacity: 1 } 80% { opacity: 1 } 100% { transform: translate3d(var(--x1), var(--y1), 0) scale(1.5); opacity: 0 } }
@keyframes feel-od-smoke { 0% { transform: translate3d(var(--x0), 0, 0) scale(0.6); opacity: 0 } 25% { opacity: 1 } 100% { transform: translate3d(var(--x1), -20px, 0) scale(1.4); opacity: 0 } }
@keyframes feel-od-spear { 0% { transform: translate3d(0, -60%, 0); opacity: 0 } 30% { opacity: 1 } 100% { transform: translate3d(0, 0, 0); opacity: 1 } }
@keyframes feel-od-spearstay { 0% { opacity: 1; transform: scale(1) } 100% { opacity: 0; transform: scale(1.15) } }
@keyframes feel-od-burst { 0% { transform: translate3d(0, 0, 0) scale(1); opacity: 0 } 12% { opacity: 1 } 100% { transform: translate3d(var(--bx), var(--by), 0) scale(0.3); opacity: 0 } }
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
// 演出の流れ(動画どおり): 画面の左下から右上へ、馬が駆けてくる(蹄の音といななき) → オーディン本体に槍が刺さって爆発 → 【ファンファーレ】で選んだ相手の真上から、雷のような赤い光の柱が降り、相手が消える。
// 暗転・雲・馬・槍・爆発は、画面全体の層(portal。画面いっぱい)に、オーディン本体の中心を原点にして置く。光の柱は、消される相手のカードの位置に出す。
const RAYS = Array.from({ length: 16 }, (_, i) => i * (360 / 16) + (i % 2 ? 5 : 0))
// 馬: [出発 x(画面の幅の割合), y(高さの割合), 到着のずれ x(vmin), y, 遅れms]。出発は画面の左下の隅のあたり。到着はオーディン本体
const RUN = [[0.02, 0.92, -3, 2, 0], [0.06, 0.78, 1, -3, 80], [0.0, 1.02, 3, 4, 160], [0.1, 0.86, -2, -5, 250], [0.04, 1.0, 4, 0, 340], [0.12, 0.7, -4, 3, 420], [0.0, 0.84, 0, -2, 500]]
// 雲: [x0(vw), x1, y(vh), 遅れms, 大きさ(vmin)]。馬と同じ、左下→右上の筋に沿って流れる
const SMOKE = [[-40, -10, 28, 0, 70], [-20, 20, 10, 60, 80], [0, 40, -8, 120, 75], [-45, 5, 38, 200, 90], [10, 45, -20, 260, 80], [-30, 30, 0, 360, 85], [-10, 44, 18, 440, 70]]
// 爆発の火の粉: [角度, 飛ぶ距離(vmin), 大きさ(vmin), 遅れms]
const BURST = Array.from({ length: 28 }, (_, i) => [i * (360 / 28) + (i * 37) % 11, 22 + ((i * 53) % 30), 0.5 + ((i * 17) % 7) / 10, 1500 + (i % 5) * 40])

export default function OdinFx({ fromUid }) {
  const [ok, setOk] = useState(injected)
  const [geo, setGeo] = useState(null) // { x, y: オーディン本体の中心(画面のpx), W, H }
  useEffect(() => {
    if (injected) return
    injected = true
    const s = document.createElement('style'); s.setAttribute('data-feel-odin', ''); s.textContent = CSS; document.head.appendChild(s)
    setOk(true)
  }, [])
  useLayoutEffect(() => {
    const W = window.innerWidth, H = window.innerHeight
    let x = W * 0.5, y = H * 0.42 // オーディン本体が見つからないときは、画面の中央より少し上
    try {
      const el = fromUid ? document.querySelector(`[data-uid="${String(fromUid).replace(/"/g, '')}"]`) : null
      if (el) { const r = el.getBoundingClientRect(); if (r.width > 0) { x = r.left + r.width / 2; y = r.top + r.height / 2 } }
    } catch { /* 見つからなければ、画面の中央 */ }
    setGeo({ x, y, W, H })
  }, [fromUid])
  if (!ok) return null
  if (!geo) return null
  const V = 'vmin'
  const world = (
    <span aria-hidden="true" data-testid="fx-odin" style={{ position: 'fixed', inset: 0, zIndex: 60, pointerEvents: 'none', overflow: 'hidden' }}>
      {/* ①暗転(画面全体) */}
      <span style={{ ...abs, inset: 0, background: 'radial-gradient(ellipse at 50% 52%, rgba(20,6,10,0.3) 0%, rgba(10,4,14,0.62) 45%, rgba(6,3,10,0.78) 100%)', animation: ani('feel-od-dim', ODIN_HIT_MS + 450, 0, 'linear') }} />
      {/* 画面の中心が原点 */}
      <span style={{ position: 'absolute', left: geo.x, top: geo.y, width: 0, height: 0 }}>
        {/* ①暗い雲 */}
        {SMOKE.map(([x0, x1, y, d, sz], n) => (
          <span key={`sm${n}`} style={{ ...abs, left: `${-sz / 2}${V}`, top: `calc(${y}vh - ${sz * 0.35}${V} + ${geo.H / 2 - geo.y}px)`, width: `${sz}${V}`, height: `${sz * 0.7}${V}`, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(58,40,76,0.97) 0%, rgba(40,26,58,0.8) 50%, rgba(28,18,44,0) 78%)', '--x0': `calc(${x0}vw + ${geo.W / 2 - geo.x}px)`, '--x1': `calc(${x1}vw + ${geo.W / 2 - geo.x}px)`, animation: ani('feel-od-smoke', 1300, d + 150, 'ease-out') }} />
        ))}
        {/* ①馬が走る: 金色の目(2つ)と、うしろへ伸びる光の尾 */}
        {RUN.map(([fx0, fy0, jx, jy, d], n) => {
          const vm = Math.min(geo.W, geo.H) / 100
          const x0 = fx0 * geo.W - geo.x, y0 = fy0 * geo.H - geo.y, x1 = jx * vm, y1 = jy * vm
          const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI // 進む向き(左下 → オーディン)
          return (
            <span key={`run${n}`} style={{ ...abs, left: 0, top: 0, width: 0, height: 0, '--x0': `${x0}px`, '--y0': `${y0}px`, '--x1': `${x1}px`, '--y1': `${y1}px`, animation: ani('feel-od-run', 620, d + 300, 'cubic-bezier(.4,.1,.7,1)') }}>
              <span style={{ position: 'absolute', left: `${-26}${V}`, top: `${-1.3}${V}`, width: `${26}${V}`, height: `${2.6}${V}`, borderRadius: `${1.3}${V}`, background: 'linear-gradient(90deg, rgba(255,150,40,0), rgba(255,190,80,0.55) 70%, rgba(255,240,190,0.95) 100%)', transform: `rotate(${ang}deg)`, transformOrigin: '100% 50%' }} />
              <span style={{ position: 'absolute', left: `${-2.6}${V}`, top: `${-2}${V}`, width: `${4}${V}`, height: `${4}${V}`, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffe39a 40%, rgba(255,170,60,0) 100%)' }} />
              <span style={{ position: 'absolute', left: `${1.6}${V}`, top: `${-2}${V}`, width: `${4}${V}`, height: `${4}${V}`, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffe39a 40%, rgba(255,170,60,0) 100%)' }} />
            </span>
          )
        })}
        {/* ③細い金の槍(真上から落ちる)。爆発の中心に刺さる */}
        <span style={{ ...abs, left: `${-0.35}${V}`, top: `${-geo.y - 40}px`, width: `${0.7}${V}`, height: `${geo.y + 40 - 3.4 * (Math.min(geo.W, geo.H) / 100)}px`, borderRadius: 3, background: 'linear-gradient(180deg, rgba(255,214,120,0), rgba(255,226,150,0.95) 60%, #fff 100%)', boxShadow: '0 0 14px 4px rgba(255,190,80,0.7)', animation: `${ani('feel-od-spear', 300, 1100, 'cubic-bezier(.5,0,.9,.5)')}, feel-od-spearstay 350ms ease-out 1400ms forwards` }} />
        <span style={{ ...abs, opacity: 0, left: `${-1.4}${V}`, top: `${-3.4}${V}`, width: `${2.8}${V}`, height: `${6.8}${V}`, background: 'linear-gradient(180deg, #fff, #ffcf70 60%, #c04030)', clipPath: 'polygon(50% 100%, 0 30%, 40% 36%, 40% 0, 60% 0, 60% 36%, 100% 30%)', animation: aniLate('feel-od-spearstay', 700, 1400, 'ease-out') }} />
        {/* ④赤橙の大きな爆発の輪(2重)と、金の光条と、火の粉 */}
        <span style={{ ...abs, left: `${-36}${V}`, top: `${-36}${V}`, width: `${72}${V}`, height: `${72}${V}`, borderRadius: '50%', border: '5px solid rgba(255,190,110,0.95)', boxShadow: '0 0 36px 12px rgba(255,80,40,0.85), inset 0 0 50px 14px rgba(255,110,50,0.6)', animation: ani('feel-od-ring', 560, 1400) }} />
        <span style={{ ...abs, left: `${-25}${V}`, top: `${-25}${V}`, width: `${50}${V}`, height: `${50}${V}`, borderRadius: '50%', border: '2px solid rgba(255,236,200,0.95)', boxShadow: '0 0 20px 5px rgba(255,120,60,0.8)', animation: ani('feel-od-ring', 520, 1470) }} />
        <span style={{ ...abs, opacity: 0, left: `${-17}${V}`, top: `${-17}${V}`, width: `${34}${V}`, height: `${34}${V}`, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, rgba(255,226,160,0.9) 30%, rgba(255,110,50,0.5) 62%, rgba(255,80,40,0) 100%)', animation: aniLate('feel-od-flash', 420, 1400, 'ease-out') }} />
        {RAYS.map((deg, n) => (
          <span key={`ray${n}`} style={{ ...abs, left: 0, top: -1.5, width: `${40}${V}`, height: 3, transformOrigin: '0 50%', rotate: `${deg}deg`, background: 'linear-gradient(90deg, rgba(255,250,220,0.95), rgba(255,190,80,0.7) 40%, rgba(255,150,40,0))', animation: ani('feel-od-rayout', 560, 1500 + (n % 3) * 30) }} />
        ))}
        {BURST.map(([deg, dist, sz, d], n) => (
          <span key={`bu${n}`} style={{ ...abs, left: `${-sz / 2}${V}`, top: `${-sz / 2}${V}`, width: `${sz}${V}`, height: `${sz}${V}`, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffd27a 55%, rgba(255,150,40,0) 100%)', '--bx': `${Math.cos((deg * Math.PI) / 180) * dist}${V}`, '--by': `${Math.sin((deg * Math.PI) / 180) * dist * 0.8}${V}`, animation: ani('feel-od-burst', 700, d, 'cubic-bezier(.1,.6,.3,1)') }} />
        ))}
      </span>
    </span>
  )
  return (
    <>
      {createPortal(world, document.body)}
      {/* カードの位置(消される相手)に出るもの: 赤い光の柱と金の球、着弾 */}
      <span aria-hidden="true" data-testid="fx-odin-hit" style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, zIndex: 10, pointerEvents: 'none' }}>
        <span style={{ ...abs, left: -22, bottom: 0, width: 44, height: '150vh', background: 'linear-gradient(0deg, rgba(255,240,200,0.98) 0%, rgba(255,120,60,0.9) 18%, rgba(220,40,40,0.7) 60%, rgba(220,40,40,0) 100%)', borderRadius: 22, boxShadow: '0 0 30px 10px rgba(255,70,50,0.55)', animation: `${ani('feel-od-beam', 520, 1880, 'cubic-bezier(.5,0,.9,.6)')}, feel-od-beam-out 300ms ease-out ${ODIN_HIT_MS}ms forwards` }} />
        <span style={{ ...abs, left: -34, top: -34, width: 68, height: 68, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffe39a 38%, rgba(255,170,60,0.85) 62%, rgba(255,120,40,0) 100%)', animation: ani('feel-od-orb', 560, 1840, 'ease-in') }} />
        <span style={{ ...abs, opacity: 0, left: -90, top: -90, width: 180, height: 180, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, rgba(255,235,180,0.9) 35%, rgba(255,150,60,0) 100%)', animation: aniLate('feel-od-flash', 380, ODIN_HIT_MS, 'ease-out') }} />
        <span style={{ ...abs, opacity: 0, left: -150, top: -150, width: 300, height: 300, borderRadius: '50%', border: '3px solid rgba(255,214,140,0.95)', boxShadow: '0 0 22px 6px rgba(255,150,50,0.8)', animation: aniLate('feel-od-hitring', 520, ODIN_HIT_MS, 'ease-out') }} />
      </span>
    </>
  )
}

// 着弾までの間、子を出さない(消滅の演出を、着弾の瞬間に始めるため)
export function After({ ms, children }) {
  const [on, setOn] = useState(ms <= 0)
  useEffect(() => { if (ms <= 0) return undefined; const t = setTimeout(() => setOn(true), ms); return () => clearTimeout(t) }, [ms])
  return on ? children : null
}
