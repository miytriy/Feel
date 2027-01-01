// 運命の黄昏・オーディンの演出(参考動画「運命の黄昏_オーディン」(1/1)を、自前の描画で再現。動画の絵・音そのものは使っていない)。2つの部分:
//  (1) OdinCutin … 【ファンファーレ】の登場演出(画面全体・約1.95秒。対象を選ぶ前に流す)
//      暗転と煙 → 馬が駆ける(金色に光る目と蹄の火花が、画面の左下から右上へ斜めに横切る。0.3〜1.25秒) → 槍が真上から落ちる(1.2〜1.4秒)
//      → 赤橙の大きな爆発(画面の中央。輪・稲妻・光条。1.38〜1.95秒) → 赤い光の柱と金の球(1.65〜2.1秒)
//  (2) OdinVanish … 選ばれた相手の消滅(そのカードの上。約0.9秒)
//      濃い青の球に吸い込まれる + 金の光条 → 水色の輪がまわる + 金の尾が右へ流れる → 水色の粉が散る
// 描くのは勾配と枠線だけ。動かすのは transform と opacity だけ(EFFECTS.md)。
import { useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'

export const ODIN_CUTIN_MS = 1950 // 登場演出の長さ(この間、次の出来事・対象の選択は待つ)
export const ODIN_HIT_MS = 420 // 消滅: カードの枠・名前・数字が消え始めるまで
export const ODIN_VANISH_MS = 1300 // 消滅の演出の長さ
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`

const CSS = `
@keyframes feel-od-dark { 0% { opacity: 0 } 14% { opacity: 1 } 72% { opacity: 1 } 100% { opacity: 0 } }
@keyframes feel-od-smoke { 0% { transform: translate3d(var(--x0), 0, 0) scale(0.7); opacity: 0 } 20% { opacity: 0.9 } 70% { opacity: 0.8 } 100% { transform: translate3d(var(--x1), -3vh, 0) scale(1.25); opacity: 0 } }
@keyframes feel-od-print { 0% { transform: scale(0.3); opacity: 0 } 22% { transform: scale(1); opacity: 1 } 100% { transform: scale(0.8); opacity: 0 } }
@keyframes feel-od-lead { 0% { transform: translate3d(0, 0, 0) scale(0.35); opacity: 0 } 12% { opacity: 1 } 72% { transform: translate3d(var(--dx), var(--dy), 0) scale(1.15); opacity: 1 } 88% { transform: translate3d(var(--dx), var(--dy), 0) scale(1.45); opacity: 1 } 100% { transform: translate3d(var(--dx), var(--dy), 0) scale(1.8); opacity: 0 } }
@keyframes feel-od-spark { 0% { transform: scale(0.2); opacity: 0 } 25% { transform: scale(1.3); opacity: 1 } 100% { transform: translate3d(var(--sx), 1.2vh, 0) scale(0.2); opacity: 0 } }
@keyframes feel-od-sigil { 0% { transform: scale(0.3) rotate(0deg); opacity: 0 } 30% { opacity: 1 } 100% { transform: scale(1.2) rotate(120deg); opacity: 0 } }
@keyframes feel-od-bolt { 0% { transform: scaleY(0); opacity: 0 } 2% { opacity: 1 } 70% { transform: scaleY(1); opacity: 1 } 100% { transform: scaleY(1); opacity: 0.9 } }
@keyframes feel-od-boom { 0% { transform: scale(0.06); opacity: 0 } 5% { opacity: 1 } 70% { opacity: 0.95 } 100% { transform: scale(1); opacity: 0 } }
@keyframes feel-od-flash { 0% { transform: scale(0.15); opacity: 0 } 5% { opacity: 1 } 100% { transform: scale(1.5); opacity: 0 } }
@keyframes feel-od-ray { 0% { transform: scaleX(0.05); opacity: 0 } 18% { opacity: 1 } 100% { transform: scaleX(1); opacity: 0 } }
@keyframes feel-od-fade { 0% { opacity: 1 } 100% { opacity: 0 } }
@keyframes feel-od-in { 0% { opacity: 0 } 100% { opacity: 1 } }
@keyframes feel-od-orb { 0% { transform: scale(0.25); opacity: 0 } 35% { opacity: 1 } 100% { transform: scale(1); opacity: 1 } }
@keyframes feel-od-beam { 0% { opacity: 0; transform: scaleX(0.3) } 25% { opacity: 1; transform: scaleX(1) } 100% { opacity: 1; transform: scaleX(1) } }
@keyframes feel-od-v-core { 0% { transform: scale(0.2); opacity: 0 } 18% { transform: scale(1); opacity: 1 } 100% { transform: scale(0.1); opacity: 0 } }
@keyframes feel-od-v-ring { 0% { transform: scale(0.3) rotate(0deg); opacity: 0 } 6% { opacity: 1 } 100% { transform: scale(1.6) rotate(110deg); opacity: 0 } }
@keyframes feel-od-v-ray { 0% { transform: scaleX(0.15); opacity: 0 } 20% { opacity: 1 } 100% { transform: scaleX(1); opacity: 0 } }
@keyframes feel-od-v-tail { 0% { transform: translate3d(0, 0, 0) scaleX(0.4); opacity: 0 } 25% { opacity: 0.95 } 100% { transform: translate3d(9vw, -0.6vw, 0) scaleX(1.2); opacity: 0 } }
@keyframes feel-od-v-dust { 0% { transform: translate3d(0, 0, 0) scale(0.6); opacity: 0 } 25% { opacity: 1 } 100% { transform: translate3d(var(--px), var(--py), 0) scale(0.2); opacity: 0 } }
`
let injected = false
function useStyle() {
  const [ok, setOk] = useState(injected)
  useEffect(() => {
    if (injected) return
    injected = true
    const s = document.createElement('style'); s.setAttribute('data-feel-odin', ''); s.textContent = CSS; document.head.appendChild(s)
    setOk(true)
  }, [])
  return ok
}

// ---- 登場演出(画面全体) ----
const GLOW = (s) => ({ ...abs, width: s, height: s, marginLeft: `calc(${s} / -2)`, marginTop: `calc(${s} / -2)`, borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffeaa8 30%, rgba(255,176,64,0.75) 58%, rgba(255,120,30,0) 100%)' })
const SMOKE = [[-18, 6, 0, 56, 70], [22, 40, 40, 64, 30], [50, 70, 80, 60, 64], [8, 30, 120, 70, 48], [38, 62, 180, 66, 22], [60, 86, 220, 58, 52], [-4, 20, 260, 62, 24]] // [x0 vw, x1 vw, 遅れms, 大きさvw, 上から%]
// 足跡: 画面の左下 → 右上へ斜めに横切る(動画: 金色に光る塊が、2つ並びで次々に現れ、奥(右上)ほど大きくなる)
const PRINTS = Array.from({ length: 19 }, (_, i) => { const k = i / 18; return { x: 7 + 86 * k, y: 84 - 70 * k, s: 1.3 + 3.4 * k * k, d: 300 + i * 62, side: i % 2 ? 1 : -1 } })
const RAYS = Array.from({ length: 20 }, (_, i) => i * 18 + (i % 2 ? 5 : 0))

export function OdinCutin({ srcUid }) {
  const ok = useStyle()
  const [c, setC] = useState(null) // 効果を使ったオーディン本体のカードの、画面での中心(px)
  useLayoutEffect(() => {
    let p = { x: innerWidth / 2, y: innerHeight / 2 }
    const el = srcUid ? document.querySelector(`[data-uid="${String(srcUid).replace(/"/g, '')}"]`) : null
    if (el) { const r = el.getBoundingClientRect(); if (r.width > 0) p = { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
    setC(p)
  }, [srcUid])
  if (!ok || !c || typeof document === 'undefined') return null
  const vw = (n) => `${n}vw`
  const at = { left: c.x, top: c.y }
  return createPortal(
    <div aria-hidden="true" data-testid="fx-odin-cutin" style={{ position: 'fixed', inset: 0, zIndex: 900, pointerEvents: 'none', overflow: 'hidden' }}>
      <div style={{ ...abs, inset: 0, background: 'radial-gradient(ellipse at 50% 50%, rgba(18,10,34,0.5) 0%, rgba(8,4,18,0.78) 100%)', animation: ani('feel-od-dark', ODIN_CUTIN_MS, 0, 'linear') }} />
      {SMOKE.map(([x0, x1, d, sz, top], n) => (
        <div key={`sm${n}`} style={{ ...abs, left: '0%', top: `${top}%`, width: vw(sz), height: vw(sz * 0.55), marginTop: vw(-sz * 0.28), borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(52,36,72,0.95) 0%, rgba(34,22,52,0.7) 45%, rgba(20,12,34,0) 72%)', '--x0': vw(x0), '--x1': vw(x1), animation: ani('feel-od-smoke', 1500, d, 'ease-out') }} />
      ))}
      {/* 足跡(左下 → 右上。光る塊が左右に並んで、次々に) */}
      {PRINTS.map((p, n) => (
        <div key={`pr${n}`} style={{ ...abs, left: `${p.x}%`, top: `${p.y}%`, width: 0, height: 0 }}>
          <div style={{ ...GLOW(vw(p.s)), left: vw(p.side * p.s * 0.4), top: vw(-p.side * p.s * 0.25), animation: ani('feel-od-print', 520, p.d) }} />
          <div style={{ ...GLOW(vw(p.s * 0.6)), left: vw(-p.side * p.s * 0.5), top: vw(p.side * p.s * 0.35), animation: ani('feel-od-print', 520, p.d + 50) }} />
          {n % 6 === 2 && <div style={{ ...abs, left: vw(-p.s), top: vw(-p.s), width: vw(p.s * 2), height: vw(p.s * 2), borderRadius: '50%', border: `${vw(0.18)} dashed rgba(255,214,130,0.95)`, boxShadow: '0 0 12px 2px rgba(255,170,60,0.8)', animation: ani('feel-od-sigil', 520, p.d) }} />}
        </div>
      ))}
      {/* 槍: 真上から、オーディン本体へ落ちて刺さる */}
      <div style={{ ...abs, ...at, width: vw(0.5), height: c.y, marginLeft: vw(-0.25), top: 0, transformOrigin: '50% 0%', background: 'linear-gradient(180deg, rgba(255,224,150,0.2), #fff 70%, #fff)', boxShadow: '0 0 1.4vw 0.3vw rgba(255,190,80,0.85)', animation: `${ani('feel-od-bolt', 220, 1200, 'cubic-bezier(.5,0,.9,.5)')}, feel-od-fade 600ms ease-out 1700ms forwards` }} />
      {/* 爆発(オーディンの位置) */}
      <div style={{ ...abs, ...at, width: vw(34), height: vw(34), marginLeft: vw(-17), marginTop: vw(-17), borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, rgba(255,232,170,0.95) 30%, rgba(255,110,50,0.55) 62%, rgba(255,80,40,0) 100%)', animation: ani('feel-od-flash', 360, 1400) }} />
      {[[88, 1.2, '#ff5a32', 0], [64, 0.7, '#ffb070', 50], [42, 0.4, '#fff0c8', 110]].map(([sz, bw, col, d], n) => (
        <div key={`bm${n}`} style={{ ...abs, ...at, width: vw(sz), height: vw(sz), marginLeft: vw(-sz / 2), marginTop: vw(-sz / 2), borderRadius: '50%', border: `${vw(bw)} solid ${col}`, boxShadow: `0 0 ${vw(2.2)} ${vw(0.6)} rgba(255,84,40,0.85), inset 0 0 ${vw(3)} ${vw(0.8)} rgba(255,120,60,0.6)`, animation: ani('feel-od-boom', 560, 1400 + d) }} />
      ))}
      {RAYS.map((deg, n) => (
        <div key={`ry${n}`} style={{ ...abs, ...at, width: vw(44), height: vw(0.3), marginTop: vw(-0.15), transformOrigin: '0 50%', rotate: `${deg}deg`, background: 'linear-gradient(90deg, #fff, rgba(255,200,90,0.85) 35%, rgba(255,140,40,0))', animation: ani('feel-od-ray', 560, 1420 + (n % 4) * 30) }} />
      ))}
      <div style={{ ...abs, inset: 0, background: 'radial-gradient(circle at 50% 50%, rgba(255,150,70,0.5) 0%, rgba(120,40,20,0.25) 45%, rgba(0,0,0,0) 75%)', animation: `${ani('feel-od-in', 90, 1400, 'linear')}, feel-od-fade 560ms ease-out 1580ms forwards` }} />
      {/* 刺さった槍(オーディンの上に残る。十字の鍔) */}
      <div style={{ ...abs, ...at, width: vw(3.2), height: vw(4.6), marginLeft: vw(-1.6), marginTop: vw(-2.3), background: 'linear-gradient(180deg, #fff, #ffcf70 55%, #c04030)', clipPath: 'polygon(42% 0, 58% 0, 58% 34%, 100% 34%, 100% 50%, 58% 50%, 58% 100%, 42% 100%, 42% 50%, 0 50%, 0 34%, 42% 34%)', filter: 'drop-shadow(0 0 0.8vw rgba(255,180,70,0.9))', animation: `${ani('feel-od-in', 1, 1400, 'linear')}, feel-od-fade 300ms ease-out 1850ms forwards` }} />
    </div>,
    document.body,
  )
}

// ---- 消滅(選ばれた相手のカードの上。カードの中心が原点) ----
const V_RAYS = Array.from({ length: 14 }, (_, i) => i * (360 / 14) + (i % 2 ? 4 : 0))
const V_DUST = Array.from({ length: 12 }, (_, i) => [Math.cos(i * 0.52 + 0.6) * (3 + (i % 4)), Math.sin(i * 0.52 + 0.6) * (2 + (i % 3)) - 1.5, 260 + (i % 5) * 50])
export default function OdinVanish() {
  const ok = useStyle()
  if (!ok) return null
  const vw = (n) => `${n}vw`
  return (
    <span aria-hidden="true" data-testid="fx-odin" style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, zIndex: 10, pointerEvents: 'none' }}>
      {/* 電気(赤い光の柱): 画面の上から、選ばれた相手へ落ちる */}
      <span style={{ ...abs, left: vw(-1.1), bottom: 0, width: vw(2.2), height: '100vh', transformOrigin: '50% 100%', background: 'linear-gradient(180deg, rgba(255,80,110,0), rgba(255,70,90,0.9) 35%, #fff)', boxShadow: `0 0 ${vw(2)} ${vw(0.5)} rgba(255,60,90,0.6)`, animation: `${ani('feel-od-bolt', 200, 0, 'ease-in')}, feel-od-fade 200ms linear 260ms forwards` }} />
      <span style={{ ...abs, left: vw(-3), top: vw(-3), width: vw(6), height: vw(6), borderRadius: '50%', background: 'radial-gradient(circle, #fff 0%, #ffe9b0 25%, #ff9b40 55%, rgba(230,60,30,0) 100%)', animation: ani('feel-od-orb', 300, 120) }} />
      <span style={{ ...abs, left: vw(-3.4), top: vw(-3.4), width: vw(6.8), height: vw(6.8), borderRadius: '50%', background: 'radial-gradient(circle, #f2f0ff 0%, #8e80ff 20%, #3a24a0 48%, rgba(24,12,70,0.92) 72%, rgba(20,10,60,0) 100%)', boxShadow: `0 0 ${vw(2)} ${vw(0.4)} rgba(110,90,255,0.7)`, animation: ani('feel-od-v-core', 620, 400) }} />
      {V_RAYS.map((deg, n) => (
        <span key={`vr${n}`} style={{ ...abs, left: 0, top: vw(-0.13), width: vw(7), height: vw(0.26), transformOrigin: '0 50%', rotate: `${deg}deg`, background: 'linear-gradient(90deg, #fff, rgba(255,204,100,0.9) 40%, rgba(255,150,40,0))', animation: ani('feel-od-v-ray', 380, 440 + (n % 3) * 25) }} />
      ))}
      <span style={{ ...abs, left: vw(-3.6), top: vw(-3.6), width: vw(7.2), height: vw(7.2), borderRadius: '50%', border: `${vw(0.3)} solid rgba(255,214,140,0.95)`, boxShadow: '0 0 1.4vw 0.3vw rgba(255,170,60,0.8)', animation: ani('feel-od-v-ring', 440, 440) }} />
      <span style={{ ...abs, left: vw(-4), top: vw(-4), width: vw(8), height: vw(8), borderRadius: '50%', border: `${vw(0.35)} solid rgba(130,226,255,0.95)`, borderTopColor: 'rgba(130,226,255,0.15)', borderLeftColor: 'rgba(130,226,255,0.55)', boxShadow: '0 0 1.2vw 0.3vw rgba(90,200,255,0.75)', animation: ani('feel-od-v-ring', 480, 600) }} />
      <span style={{ ...abs, left: vw(-1), top: vw(-0.9), width: vw(9), height: vw(1.8), borderRadius: '50%', background: 'linear-gradient(90deg, rgba(255,230,160,0), rgba(255,214,120,0.85) 40%, rgba(255,250,220,0.9) 55%, rgba(255,200,90,0))', animation: ani('feel-od-v-tail', 520, 600) }} />
      {V_DUST.map(([px, py, d], n) => (
        <span key={`vd${n}`} style={{ ...abs, left: vw(-0.3), top: vw(-0.3), width: vw(0.6), height: vw(0.6), borderRadius: '50%', background: 'radial-gradient(circle, #fff, rgba(130,226,255,0.9) 55%, rgba(90,200,255,0))', '--px': vw(px), '--py': vw(py), animation: ani('feel-od-v-dust', 520, d + 400) }} />
      ))}
    </span>
  )
}
