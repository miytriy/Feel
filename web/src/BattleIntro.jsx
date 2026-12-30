// 対戦の始まりの演出。2つ:
//  - BattleIntro: チーム選び → 対戦 の「つなぎ」。ロード画面の代わり。自分と相手が左右から入ってきて、真ん中で VS が光る
//  - BattleStartFx: 対戦画面が開いた直後の「BATTLE START」(閃光 → 帯が走る → 消える)。操作はさえぎらない
// 動かすのは transform と opacity だけ(EFFECTS.md)。
import { useEffect, useState } from 'react'
import { C, FONT, DISPLAY } from './ui.js'

const CSS = `
@keyframes feel-bi-l { 0% { transform: translate3d(-110%,0,0); opacity: 0 } 55% { transform: translate3d(0,0,0); opacity: 1 } 100% { transform: translate3d(0,0,0); opacity: 1 } }
@keyframes feel-bi-r { 0% { transform: translate3d(110%,0,0); opacity: 0 } 55% { transform: translate3d(0,0,0); opacity: 1 } 100% { transform: translate3d(0,0,0); opacity: 1 } }
@keyframes feel-bi-vs { 0%,45% { transform: scale(2.6); opacity: 0 } 62% { transform: scale(0.9); opacity: 1 } 72% { transform: scale(1.08) } 82%,100% { transform: scale(1); opacity: 1 } }
@keyframes feel-bi-flash { 0%,58% { opacity: 0 } 64% { opacity: 0.85 } 100% { opacity: 0 } }
@keyframes feel-bi-ray { 0%,55% { transform: scaleX(0); opacity: 0 } 70% { transform: scaleX(1); opacity: 0.9 } 100% { transform: scaleX(1.08); opacity: 0 } }
@keyframes feel-bi-out { 0%,80% { opacity: 1 } 100% { opacity: 0 } }
@keyframes feel-bs-flash { 0% { opacity: 0.95 } 100% { opacity: 0 } }
@keyframes feel-bs-band { 0% { transform: translate3d(-105%,0,0) scaleY(0.2); opacity: 0 } 22% { transform: translate3d(0,0,0) scaleY(1); opacity: 1 } 70% { transform: translate3d(0,0,0) scaleY(1); opacity: 1 } 100% { transform: translate3d(105%,0,0) scaleY(0.6); opacity: 0 } }
@keyframes feel-bs-text { 0% { transform: scale(1.8); opacity: 0 } 25% { transform: scale(1); opacity: 1 } 72% { transform: scale(1.04); opacity: 1 } 100% { transform: scale(1.2); opacity: 0 } }
`
let injected = false
function useStyle() {
  useEffect(() => {
    if (injected) return
    injected = true
    const s = document.createElement('style'); s.setAttribute('data-feel-bi', ''); s.textContent = CSS; document.head.appendChild(s)
  }, [])
}

const panel = (side, color) => ({
  position: 'absolute', top: '50%', [side]: 0, width: '56%', height: '34%', marginTop: '-17%', willChange: 'transform, opacity',
  background: `linear-gradient(${side === 'left' ? 100 : 260}deg, ${color} 0%, rgba(8,8,10,0.92) 78%)`,
  display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: side === 'left' ? 'flex-start' : 'flex-end', padding: '0 7vw',
  clipPath: side === 'left' ? 'polygon(0 0, 100% 0, 88% 100%, 0 100%)' : 'polygon(12% 0, 100% 0, 100% 100%, 0 100%)',
  animation: `${side === 'left' ? 'feel-bi-l' : 'feel-bi-r'} 0.9s cubic-bezier(.2,.8,.2,1) both`,
})

export function BattleIntro({ me = 'あなた', foe = 'CPU', foeSub = '', round = '', duration = 1900 }) {
  useStyle()
  return (
    <div className="theme-dark" aria-label="対戦の準備" style={{ minHeight: '100vh', position: 'relative', overflow: 'hidden', color: C.ink, fontFamily: FONT, background: 'radial-gradient(ellipse at center, #1a1a20 0%, #050506 75%)', animation: `feel-bi-out ${duration}ms linear both` }}>
      {round && <div style={{ position: 'absolute', top: '12%', left: 0, right: 0, textAlign: 'center', fontFamily: DISPLAY, fontWeight: 700, letterSpacing: '0.3em', fontSize: 'clamp(14px, 2.4vw, 26px)', color: C.mute }}>{round}</div>}
      <div style={panel('left', C.player)}>
        <div style={{ fontFamily: DISPLAY, fontSize: 12, letterSpacing: '0.2em', color: C.mute }}>PLAYER</div>
        <div style={{ fontSize: 'clamp(22px, 4.6vw, 52px)', fontWeight: 700 }}>{me}</div>
      </div>
      <div style={panel('right', C.enemy)}>
        <div style={{ fontFamily: DISPLAY, fontSize: 12, letterSpacing: '0.2em', color: C.mute }}>{foeSub || 'ENEMY'}</div>
        <div style={{ fontSize: 'clamp(22px, 4.6vw, 52px)', fontWeight: 700 }}>{foe}</div>
      </div>
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 3, marginTop: -1, background: 'linear-gradient(90deg, transparent, #fff 30%, #fff 70%, transparent)', transformOrigin: 'center', willChange: 'transform, opacity', animation: 'feel-bi-ray 1.3s ease-out both' }} />
      <div aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%', fontFamily: DISPLAY, fontWeight: 800, fontStyle: 'italic', fontSize: 'clamp(64px, 14vw, 170px)', lineHeight: 1, margin: '-0.5em 0 0 -0.6em', width: '1.2em', textAlign: 'center', color: '#fff', textShadow: '0 0 24px rgba(255,255,255,0.7), 0 0 60px rgba(120,160,255,0.6)', willChange: 'transform, opacity', animation: 'feel-bi-vs 1.2s cubic-bezier(.2,.9,.3,1) both' }}>VS</div>
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: '#fff', pointerEvents: 'none', willChange: 'opacity', animation: 'feel-bi-flash 1.2s linear both' }} />
    </div>
  )
}

// 対戦画面が開いた直後に1回だけ。1つの出来事 = 1回の演出(再描画で流し直さない): 最初のマウントだけで動き、時間が来たら消える
export function BattleStartFx({ label = 'BATTLE START', ms = 1100 }) {
  useStyle()
  const [on, setOn] = useState(true)
  useEffect(() => { const t = setTimeout(() => setOn(false), ms + 50); return () => clearTimeout(t) }, [ms])
  if (!on) return null
  return (
    <div aria-hidden="true" data-testid="battle-start-fx" style={{ position: 'fixed', inset: 0, zIndex: 60, pointerEvents: 'none', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, background: '#fff', willChange: 'opacity', animation: `feel-bs-flash ${ms * 0.45}ms ease-out both` }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '16vh', marginTop: '-8vh', background: 'linear-gradient(90deg, rgba(10,10,14,0.0), rgba(10,10,14,0.88) 18%, rgba(10,10,14,0.88) 82%, rgba(10,10,14,0))', willChange: 'transform, opacity', animation: `feel-bs-band ${ms}ms cubic-bezier(.2,.8,.2,1) both` }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: '50%', textAlign: 'center', fontFamily: DISPLAY, fontWeight: 800, fontStyle: 'italic', letterSpacing: '0.12em', fontSize: 'clamp(34px, 8vw, 96px)', lineHeight: 1, marginTop: '-0.5em', color: '#fff', textShadow: '0 0 18px rgba(255,255,255,0.6), 0 0 48px rgba(120,160,255,0.6)', willChange: 'transform, opacity', animation: `feel-bs-text ${ms}ms cubic-bezier(.2,.9,.3,1) both` }}>{label}</div>
    </div>
  )
}
