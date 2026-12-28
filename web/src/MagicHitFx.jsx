// 【魔法】ダメージの被弾演出(参考動画「魔法500以上/未満」)。
// 発動側に紫の魔法陣と光の玉 → 光の柱が相手へ伸びる → 相手に星形の光条の爆発(数字はここで出る) → 紫のもやと回る弧が残って薄れる。
// 質感は画像に焼き込んである(tools/bake_summon_fx.py の magic → public/fx/mg_*.webp)。動かすのは transform と opacity だけ。
// 500以上(heavy): 爆発・もや・弧が約1.25倍、光条の層が1つ増える。画面の位置は、発動側と相手の実際の位置から測る(body に fixed で描く)。
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { hold } from './fxhold.js'

if (typeof Image !== 'undefined') ['mg_dome', 'mg_rim', 'mg_runeorbs', 'mg_drop', 'mg_ring', 'mg_orb', 'mg_beam', 'mg_glint', 'mg_burst', 'mg_smoke', 'mg_arcs'].forEach((n) => hold(`/fx/${n}.webp`))

const Img = ({ src, w, h, x, y, anim, ms, delay, vars }) => (
  <img src={`/fx/${src}.webp`} alt="" draggable={false} decoding="sync" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h ?? w, willChange: 'transform, opacity', pointerEvents: 'none', ...vars, '--x': `${x}px`, '--y': `${y}px`, animation: `${anim} ${ms}ms cubic-bezier(0.15, 0.7, 0.3, 1) ${delay}ms both` }} />
)

// 魔法陣の面: 相手のほうへ向けて、楕円につぶす(短い軸が、発動側→相手の向き)。外側の枠は向きとつぶしだけ。中の画像が、回る・広がる・光る(transform と opacity のみ)
const Disc = ({ src, w, x, y, rot, ky, ms, delay, anim = 'feel-mg-disc', vars }) => (
  <span style={{ position: 'absolute', left: 0, top: 0, width: w, height: w, transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${rot}rad) scale(1, ${ky})`, pointerEvents: 'none' }}>
    <img src={`/fx/${src}.webp`} alt="" draggable={false} decoding="sync" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', willChange: 'transform, opacity', opacity: 0, animation: `${anim} ${ms}ms linear ${delay}ms both`, ...vars }} />
  </span>
)
// 魔法陣の六つの点から飛び出す雫(玉): 点 → 外へ大きく回り込む → 相手へ。進む向きに尾がのび、あとに残像(長く曲がる尾)を引いて、相手に着くころ(爆発)に消える。
// 道すじは、点ごとに、9点の細かい動きを JS で作って、その場で @keyframes にする(transform と opacity だけ)
let dropSeq = 0
const dropKeyframes = (id, P, Q, C, amp) => {
  const o = [P[0] - C[0], P[1] - C[1]]; const ol = Math.hypot(o[0], o[1]) || 1; const ou = [o[0] / ol, o[1] / ol], tg = [-ou[1], ou[0]]
  const at = (t) => { const e = Math.pow(t, 1.35); const sw = Math.sin(Math.PI * Math.min(1, t * 1.05)); return [P[0] + (Q[0] - P[0]) * e + (ou[0] * 0.9 + tg[0] * 0.7) * amp * sw, P[1] + (Q[1] - P[1]) * e + (ou[1] * 0.9 + tg[1] * 0.7) * amp * sw] }
  const N = 9; let out = ''
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = at(t), p2 = at(Math.min(1, t + 0.04)), p1 = at(Math.max(0, t - 0.04))
    const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0])
    const op = t < 0.1 ? t / 0.1 : t > 0.86 ? Math.max(0, (1 - t) / 0.14) : 1
    out += `${(t * 100).toFixed(1)}% { opacity: ${op.toFixed(2)}; transform: translate(-50%, -50%) translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) rotate(${ang.toFixed(3)}rad) scale(${(0.7 + 1.7 * t).toFixed(2)}, ${(0.85 - 0.3 * t).toFixed(2)}); } `
  }
  return `@keyframes ${id} { ${out} }`
}
const Drop = ({ w, P, Q, C, amp, ms, delay }) => {
  const id = useRef(`feel-mgd-${++dropSeq}`).current
  const css = dropKeyframes(id, P, Q, C, amp)
  return (
    <>
      <style>{css}</style>
      {[[0, 1], [16, 0.5], [32, 0.3], [48, 0.16]].map(([lag, op], n) => ( // 残像(尾)
        <span key={n} style={{ opacity: op }}><img src="/fx/mg_drop.webp" alt="" draggable={false} decoding="sync" style={{ position: 'absolute', left: 0, top: 0, width: w, height: w, willChange: 'transform, opacity', opacity: 0, pointerEvents: 'none', animation: `${id} ${ms}ms linear ${delay + lag}ms both` }} /></span>
      ))}
    </>
  )
}

export default function MagicHitFx({ srcUid, heavy = false, fromPlayer = null }) {
  const ref = useRef(null)
  const [g, setG] = useState(null)
  const rootRef = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current; if (!el || !el.parentElement) return
    const t = el.parentElement.getBoundingClientRect() // 相手のカード
    const T = { x: t.left + t.width / 2, y: t.top + t.height / 2 }
    // スペル: プレイヤー(いちばん上と下の段の、列の中央に居る。画面には出さない)から飛ばす
    let P = null
    if (fromPlayer) { // 自分のスペルは、盤面のいちばん下の段(自分の段)の中央から / 相手のスペルは、いちばん上の段の中央から
      const bd = document.querySelector('[data-testid="desk-board"]'); const br = bd ? bd.getBoundingClientRect() : null
      const row = bd ? bd.querySelector(`[data-row3d="${fromPlayer === 'me' ? 3 : 0}"]`) : null; const rr = row ? row.getBoundingClientRect() : null
      P = { x: br && br.width > 0 ? br.left + br.width / 2 : window.innerWidth / 2, y: rr && rr.height > 0 ? rr.top + rr.height / 2 : (fromPlayer === 'me' ? window.innerHeight * 0.85 : window.innerHeight * 0.15) }
    }
    const s = srcUid && !P ? document.querySelector(`[data-uid="${srcUid}"]`) : null
    const sr = s && s !== el.parentElement ? s.getBoundingClientRect() : null
    let S = P || (sr && sr.width > 0 ? { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 } : null)
    if (!P && (!S || Math.hypot(S.x - T.x, S.y - T.y) < t.height * 0.6)) S = { x: T.x - t.width * 0.4, y: T.y + (T.y > window.innerHeight / 2 ? -1 : 1) * t.height * 1.9 } // 発動側が見つからない(スペルなど)ときは、画面の中央側にずらす
    setG({ T, S, cw: t.width })
    // 演出の間にスクロールされても、相手のカードに付いて動く(画面に固定して描くため、カードの今の位置との差だけ、全体をずらす)
    let raf = 0; const par = el.parentElement
    const follow = () => {
      const r = rootRef.current
      if (r && par.isConnected) { const q = par.getBoundingClientRect(); const dx = q.left + q.width / 2 - T.x, dy = q.top + q.height / 2 - T.y; r.style.transform = dx || dy ? `translate(${dx}px, ${dy}px)` : '' }
      raf = requestAnimationFrame(follow)
    }
    raf = requestAnimationFrame(follow)
    return () => cancelAnimationFrame(raf)
  }, [])
  const k = heavy ? 1.25 : 1
  const B0 = heavy ? 210 : 280 // 爆発が始まる時刻(ms)。動画: 500以上は約0.21秒、500未満は約0.28秒。録音の山が、このあとに来る
  const RING_MS = B0 + 390 // 魔法陣は、爆発が消えかけるころに、いっしょに消える(動画)
  let body = null
  if (g) {
    const { T, S, cw } = g
    const dx = T.x - S.x, dy = T.y - S.y, L = Math.hypot(dx, dy), rot = Math.atan2(-dx, dy)
    const sx = S.x, sy = S.y, tx = T.x, ty = T.y
    body = (
      <div ref={rootRef} aria-hidden="true" data-testid="fx-magic" style={{ position: 'fixed', left: 0, top: 0, width: 0, height: 0, pointerEvents: 'none', zIndex: 61 }}>
        <Img src="mg_dome" w={cw * 1.5} x={sx} y={sy} anim="feel-mg" ms={170} delay={0} vars={{ '--s0': 0.85, '--s1': 1.08, '--o': 0.95 }} />
        <Disc src="mg_ring" w={cw * 2.4} x={sx} y={sy + cw * 0.08} rot={rot} ky={0.42} ms={RING_MS} delay={40} vars={{ '--s0': 0.5, '--s1': 1.05, '--o': 1, '--r0': '0deg', '--r1': '14deg' }} />
        <Disc src="mg_rim" w={cw * 2.4} x={sx} y={sy + cw * 0.08} rot={rot} ky={0.42} ms={RING_MS} delay={40} vars={{ '--s0': 0.5, '--s1': 1.05, '--o': 0.9, '--r0': '0deg', '--r1': '-70deg' }} />
        <Disc src="mg_runeorbs" w={cw * 2.4} x={sx} y={sy + cw * 0.08} rot={rot} ky={0.42} ms={RING_MS - 40} delay={80} vars={{ '--s0': 0.6, '--s1': 1.05, '--o': 0.95, '--r0': '0deg', '--r1': '14deg' }} />
        <Img src="mg_orb" w={cw * 1.5} x={sx} y={sy} anim="feel-mg" ms={300} delay={50} vars={{ '--s0': 0.4, '--s1': 1.1, '--o': 1 }} />
        <Img src="mg_beam" w={cw * 1.0} h={L} x={sx} y={sy} anim="feel-mg-beam" ms={360} delay={B0 - 115} vars={{ '--rot': `${rot}rad`, transformOrigin: '50% 0' }} />
        {[0, 1, 2, 3, 4, 5].map((n) => {
          const ph = Math.PI / 2 + n * Math.PI / 3, c = Math.cos(rot), sn = Math.sin(rot), KY = 0.42
          const toScr = (u, v) => [sx + u * c - v * KY * sn, sy + cw * 0.08 + u * sn + v * KY * c] // 魔法陣の面(円)の座標 → 画面(相手のほうへ傾けた楕円)
          const rv = cw * 1.02
          const P = toScr(rv * Math.cos(ph), rv * Math.sin(ph))
          const spread = [[-0.3, -0.2], [0.3, -0.25], [-0.4, 0.15], [0.4, 0.2], [-0.15, 0.3], [0.15, -0.35]][n]
          const Q = [tx + spread[0] * cw, ty + spread[1] * cw]
          const d = 30 + n * 14
          return <Drop key={n} w={cw * 1.0} P={P} Q={Q} C={[sx, sy + cw * 0.08]} amp={cw * (0.55 + (n % 3) * 0.15)} ms={B0 + 40 - d} delay={d} />
        })}
        <Img src="mg_glint" w={cw * 2.0} x={tx} y={ty} anim="feel-mg" ms={320} delay={B0 - 70} vars={{ '--s0': 0.45, '--s1': 1.12, '--o': 1 }} />
        <Img src="mg_burst" w={cw * 3.5 * k} x={tx} y={ty} anim="feel-mg" ms={540} delay={B0} vars={{ '--s0': 0.4, '--s1': 1.15, '--o': 1 }} />
        {heavy && <Img src="mg_burst" w={cw * 4.5} x={tx} y={ty} anim="feel-mg" ms={560} delay={B0 + 25} vars={{ '--s0': 0.4, '--s1': 1.1, '--o': 0.8, '--r0': '11deg', '--r1': '17deg' }} />}
        <Img src="mg_smoke" w={cw * 3.5 * k} x={tx} y={ty} anim="feel-mg" ms={720} delay={B0 + 90} vars={{ '--s0': 0.6, '--s1': 1.12, '--o': 0.92, '--r0': '0deg', '--r1': '24deg' }} />
        <Img src="mg_arcs" w={cw * 3.1 * k} x={tx} y={ty} anim="feel-mg" ms={680} delay={B0 + 50} vars={{ '--s0': 0.8, '--s1': 1.06, '--o': 0.25, '--r0': '0deg', '--r1': heavy ? '110deg' : '70deg' }} />
      </div>
    )
  }
  return (
    <>
      <span ref={ref} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
      {body && typeof document !== 'undefined' ? createPortal(body, document.body) : null}
    </>
  )
}
