// 【魔法】ダメージの被弾演出(参考動画「魔法500以上/未満」)。
// 発動側に紫の魔法陣と光の玉 → 光の柱が相手へ伸びる → 相手に星形の光条の爆発(数字はここで出る) → 紫のもやと回る弧が残って薄れる。
// 質感は画像に焼き込んである(tools/bake_summon_fx.py の magic → public/fx/mg_*.webp)。動かすのは transform と opacity だけ。
// 500以上(heavy): 爆発・もや・弧が約1.25倍、光条の層が1つ増える。画面の位置は、発動側と相手の実際の位置から測る(body に fixed で描く)。
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

if (typeof Image !== 'undefined') ['mg_dome', 'mg_rim', 'mg_runeorbs', 'mg_drop', 'mg_ring', 'mg_orb', 'mg_beam', 'mg_glint', 'mg_burst', 'mg_smoke', 'mg_arcs'].forEach((n) => { const i = new Image(); i.src = `/fx/${n}.webp`; if (i.decode) i.decode().catch(() => {}) })

const Img = ({ src, w, h, x, y, anim, ms, delay, vars }) => (
  <img src={`/fx/${src}.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h ?? w, willChange: 'transform, opacity', pointerEvents: 'none', ...vars, '--x': `${x}px`, '--y': `${y}px`, animation: `${anim} ${ms}ms cubic-bezier(0.15, 0.7, 0.3, 1) ${delay}ms both` }} />
)

// 魔法陣の面: 相手のほうへ向けて、楕円につぶす(短い軸が、発動側→相手の向き)。外側の枠は向きとつぶしだけ。中の画像が、回る・広がる・光る(transform と opacity のみ)
const Disc = ({ src, w, x, y, rot, ky, ms, delay, anim = 'feel-mg-disc', vars }) => (
  <span style={{ position: 'absolute', left: 0, top: 0, width: w, height: w, transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${rot}rad) scale(1, ${ky})`, pointerEvents: 'none' }}>
    <img src={`/fx/${src}.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', willChange: 'transform, opacity', opacity: 0, animation: `${anim} ${ms}ms linear ${delay}ms both`, ...vars }} />
  </span>
)
// 魔法陣の六つの点から飛び出す雫(玉): 点 → 外へ回り込む → 相手へ。尾を引いて、相手に着くころ(爆発)に消える
const Drop = ({ w, p0, pm, p1, a0, am, a1, ms, delay }) => (
  <img src="/fx/mg_drop.webp" alt="" draggable={false} decoding="async" style={{ position: 'absolute', left: 0, top: 0, width: w, height: w, willChange: 'transform, opacity', opacity: 0, pointerEvents: 'none', '--x0': `${p0[0]}px`, '--y0': `${p0[1]}px`, '--xm': `${pm[0]}px`, '--ym': `${pm[1]}px`, '--x1': `${p1[0]}px`, '--y1': `${p1[1]}px`, '--a0': `${a0}rad`, '--am': `${am}rad`, '--a1': `${a1}rad`, animation: `feel-mg-drop ${ms}ms linear ${delay}ms both` }} />
)

export default function MagicHitFx({ srcUid, heavy = false }) {
  const ref = useRef(null)
  const [g, setG] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current; if (!el || !el.parentElement) return
    const t = el.parentElement.getBoundingClientRect() // 相手のカード
    const T = { x: t.left + t.width / 2, y: t.top + t.height / 2 }
    const s = srcUid ? document.querySelector(`[data-uid="${srcUid}"]`) : null
    const sr = s && s !== el.parentElement ? s.getBoundingClientRect() : null
    let S = sr && sr.width > 0 ? { x: sr.left + sr.width / 2, y: sr.top + sr.height / 2 } : null
    if (!S || Math.hypot(S.x - T.x, S.y - T.y) < t.height * 0.6) S = { x: T.x - t.width * 0.4, y: T.y + (T.y > window.innerHeight / 2 ? -1 : 1) * t.height * 1.9 } // 発動側が見つからない(スペルなど)ときは、画面の中央側にずらす
    setG({ T, S, cw: t.width })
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
      <div aria-hidden="true" data-testid="fx-magic" style={{ position: 'fixed', left: 0, top: 0, width: 0, height: 0, pointerEvents: 'none', zIndex: 61 }}>
        <Img src="mg_dome" w={cw * 1.5} x={sx} y={sy} anim="feel-mg" ms={170} delay={0} vars={{ '--s0': 0.85, '--s1': 1.08, '--o': 0.95 }} />
        <Disc src="mg_ring" w={cw * 3.4} x={sx} y={sy + cw * 0.1} rot={rot} ky={0.42} ms={RING_MS} delay={40} vars={{ '--s0': 0.5, '--s1': 1.05, '--o': 1, '--r0': '0deg', '--r1': '14deg' }} />
        <Disc src="mg_rim" w={cw * 3.4} x={sx} y={sy + cw * 0.1} rot={rot} ky={0.42} ms={RING_MS} delay={40} vars={{ '--s0': 0.5, '--s1': 1.05, '--o': 0.9, '--r0': '0deg', '--r1': '-70deg' }} />
        <Disc src="mg_runeorbs" w={cw * 3.4} x={sx} y={sy + cw * 0.1} rot={rot} ky={0.42} ms={RING_MS - 40} delay={80} vars={{ '--s0': 0.6, '--s1': 1.05, '--o': 0.95, '--r0': '0deg', '--r1': '14deg' }} />
        <Img src="mg_orb" w={cw * 1.9} x={sx} y={sy} anim="feel-mg" ms={300} delay={50} vars={{ '--s0': 0.4, '--s1': 1.1, '--o': 1 }} />
        <Img src="mg_beam" w={cw * 1.3} h={L} x={sx} y={sy} anim="feel-mg-beam" ms={360} delay={B0 - 115} vars={{ '--rot': `${rot}rad`, transformOrigin: '50% 0' }} />
        {[0, 1, 2, 3, 4, 5].map((n) => {
          const ph = Math.PI / 2 + n * Math.PI / 3, c = Math.cos(rot), sn = Math.sin(rot), KY = 0.42
          const toScr = (u, v) => [sx + u * c - v * KY * sn, sy + cw * 0.1 + u * sn + v * KY * c] // 魔法陣の面(円)の座標 → 画面(相手のほうへ傾けた楕円)
          const rv = cw * 1.45
          const p0 = toScr(rv * Math.cos(ph), rv * Math.sin(ph))
          const pm = toScr(rv * 1.55 * Math.cos(ph) - rv * 0.55 * Math.sin(ph), rv * 1.55 * Math.sin(ph) + rv * 0.55 * Math.cos(ph)) // 外へふくらみながら反時計まわりに回り込む
          const spread = [[-0.3, -0.2], [0.3, -0.25], [-0.4, 0.15], [0.4, 0.2], [-0.15, 0.3], [0.15, -0.35]][n]
          const p1 = [tx + spread[0] * cw, ty + spread[1] * cw]
          const d = 30 + n * 14
          return <Drop key={n} w={cw * 1.35} p0={p0} pm={pm} p1={p1} a0={Math.atan2(pm[1] - p0[1], pm[0] - p0[0])} am={Math.atan2(p1[1] - p0[1], p1[0] - p0[0])} a1={Math.atan2(p1[1] - pm[1], p1[0] - pm[0])} ms={B0 + 30 - d} delay={d} />
        })}
        <Img src="mg_glint" w={cw * 2.6} x={tx} y={ty} anim="feel-mg" ms={320} delay={B0 - 70} vars={{ '--s0': 0.45, '--s1': 1.12, '--o': 1 }} />
        <Img src="mg_burst" w={cw * 4.6 * k} x={tx} y={ty} anim="feel-mg" ms={540} delay={B0} vars={{ '--s0': 0.4, '--s1': 1.15, '--o': 1 }} />
        {heavy && <Img src="mg_burst" w={cw * 5.8} x={tx} y={ty} anim="feel-mg" ms={560} delay={B0 + 25} vars={{ '--s0': 0.4, '--s1': 1.1, '--o': 0.8, '--r0': '11deg', '--r1': '17deg' }} />}
        <Img src="mg_smoke" w={cw * 4.6 * k} x={tx} y={ty} anim="feel-mg" ms={720} delay={B0 + 90} vars={{ '--s0': 0.6, '--s1': 1.12, '--o': 0.92, '--r0': '0deg', '--r1': '24deg' }} />
        <Img src="mg_arcs" w={cw * 4.0 * k} x={tx} y={ty} anim="feel-mg" ms={680} delay={B0 + 50} vars={{ '--s0': 0.8, '--s1': 1.06, '--o': 0.25, '--r0': '0deg', '--r1': heavy ? '110deg' : '70deg' }} />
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
