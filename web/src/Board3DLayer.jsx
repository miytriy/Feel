// 盤面の3D(見下ろし)の層。親(desk-board)の中に置き、three.js の盤を描く canvas を出す。
// 4段(data-row3d=0..3)のカードは、3Dのカメラで投影した位置・大きさに、transform だけで置き直す(演出・操作・キーボードは今までどおり)。
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { loadSettings } from './settings.js'
import { useUnitLook } from './charArt.jsx'
import { setCards3D, onCardsChange } from './cards3d.js'

// 4点の対応から、平面の射影変換(3×3)を求める: from[i] → to[i]
function homography(from, to) {
  const A = [], B = []
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i], [X, Y] = to[i]
    A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); B.push(X)
    A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); B.push(Y)
  }
  for (let c = 0; c < 8; c++) { // ガウスの消去法
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]; ;[B[c], B[p]] = [B[p], B[c]]
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c] }
  }
  const h = B.map((v, i) => v / A[i][i])
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1]
}
const matrix3d = (h) => `matrix3d(${h[0]},${h[3]},0,${h[6]},${h[1]},${h[4]},0,${h[7]},0,0,1,0,${h[2]},${h[5]},0,${h[8]})`

const STAND_DEG = 26 // カードを奥へ倒す角度(0で、画面に向いた平らなまま)
const STAND_PERSP = 5 // 遠近の強さ(カードの高さの何倍の距離から見るか)

export default function Board3DLayer({ counts }) {
  // 設定の「盤面の表示」(3D / 2D)。変えると、すぐ切り替わる
  const [on, setOn] = useState(() => loadSettings().board3d !== false)
  useEffect(() => { const f = () => setOn(loadSettings().board3d !== false); window.addEventListener('feel-settings', f); window.addEventListener('storage', f); return () => { window.removeEventListener('feel-settings', f); window.removeEventListener('storage', f) } }, [])
  // 3Dはイラストモードのときだけ(文字モードは平らなまま)
  const look = useUnitLook()
  return on && look === 'art' ? <Board3DInner counts={counts} /> : null
}

function Board3DInner({ counts }) {
  const cvRef = useRef(null)
  const st = useRef({ b: null, apply: null })
  const key = counts.join(',')

  useEffect(() => {
    const cv = cvRef.current; const host = cv && cv.parentElement
    if (!host || new URLSearchParams(location.search).has('flat')) return
    let dead = false; let ro = null; let offCards = null; let offSet = null; let raf = 0
    const rows = () => [0, 1, 2, 3].map((i) => host.querySelector(`[data-row3d="${i}"]`))
    const apply = () => {
      const b = st.current.b; const els = rows(); if (!b || els.some((e) => !e)) return
      els.forEach((e) => { e.style.transform = ''; e.style.zIndex = '' })
      const hr = host.getBoundingClientRect()
      const vw = Math.max(hr.width, document.documentElement.clientWidth); const offX = hr.left // 盤面は、画面の左右いっぱいに広げて描く(黒い帯を出さない)。canvas は画面の幅、カードは今までどおり中央の列
      const vh = Math.max(hr.height, window.innerHeight); const offY = hr.top; cv.style.left = '0px'; cv.style.top = '0px' // 親のはみ出しで切られないよう、画面に固定して置く
      const nat = els.map((e) => {
        const r = e.getBoundingClientRect(); const g = e.querySelector('[data-row-grid]')
        let col = 0, gap = 0, stripW = r.width, packed = false
        if (g) {
          const cs = getComputedStyle(g); const cols = cs.gridTemplateColumns.split(' ').map(parseFloat).filter((x) => x > 0)
          col = cols[0] || 0; gap = parseFloat(cs.columnGap) || 0; stripW = cols.reduce((a, b) => a + b, 0) + gap * Math.max(0, cols.length - 1); packed = g.getAttribute('data-row-grid') === 'packed'
        }
        const fr = e.querySelector('[data-frame3d]'); const fh = fr ? fr.getBoundingClientRect().height : 0 // 枠の高さ(HPバー等は含めない)
        return { cx: r.left - hr.left + r.width / 2, cy: r.top - hr.top + r.height / 2, left: r.left - hr.left, top: r.top - hr.top, w: r.width, h: r.height, col, gap, stripW, packed, fh }
      })
      const ref = nat.find((n) => n.col > 0); if (!ref) return
      const cw = ref.col; const fhRef = Math.max(0, ...nat.map((n) => n.fh)) || cw * 1.19; const cardH = fhRef / cw
      nat.forEach((n) => { n.fh = fhRef })
      const L = Math.min(...nat.map((n) => n.left)), T = Math.min(...nat.map((n) => n.top))
      const R = Math.max(...nat.map((n) => n.left + n.w)), B = Math.max(...nat.map((n) => n.top + n.fh))
      const out = b.layout({ W: vw, H: vh, box: { x: L + offX, y: T + offY, w: R - L, h: B - T }, pitchX: 1 + ref.gap / cw, cardH, slotW: ref.packed ? 0.8 : 0.97 })
      try { // 3Dの境界線が、段の枠(レイアウト上)の境目から何px下にあるか。盤面をずらしても変わらない値として、画面側(BattleScreen)に渡す
        const cv = cvRef.current; const bd = els[1].parentElement; const dm = bd.getBoundingClientRect().top + (els[1].offsetTop + els[1].offsetHeight + els[2].offsetTop) / 2
        const off = cv.getBoundingClientRect().top + b.dividerY() - dm
        if (Number.isFinite(off) && Math.abs((window.__boardMidOff ?? -1e9) - off) > 0.25) { window.__boardMidOff = off; window.dispatchEvent(new Event('feel-boardmid')) }
      } catch { /* 取れないときは、段の枠の境目から決める */ }
      const cardsOn = !!st.current.cards
      els.forEach((e, i) => {
        const n = nat[i]; const q = out[i]; const s = q.ppu / cw
        const stripW = n.stripW // 5枠ぶんの幅
        e.style.zIndex = String(i + 1); e.style.position = 'relative'
        if (cardsOn) {
          // 段を、盤面に立つ1枚の傾いた板として扱う: 板の四隅が画面のどこに映るかから、段の要素(演出・操作つき)に、同じ遠近の変換をかける
          const g = e.querySelector('[data-row-grid]'); const gr = g ? g.getBoundingClientRect() : null
          const er = { left: n.left, top: n.top }
          const sx = gr ? gr.left - hr.left - er.left : 0, sy = gr ? gr.top - hr.top - er.top : 0
          const quad = b.rowQuad(i).map(([X, Y]) => [X - offX - er.left, Y - offY - er.top])
          const h = homography([[sx, sy], [sx + stripW, sy], [sx + stripW, sy + n.fh], [sx, sy + n.fh]], [quad[3], quad[2], quad[1], quad[0]])
          e.style.transformOrigin = '0 0'; e.style.transform = matrix3d(h)
          return
        }
        const stripCx = n.left + stripW / 2
        e.style.transformOrigin = `${stripW / 2}px ${n.fh / 2}px`
        // 盤面に立たせる: 枠の足元を軸に、上を奥へ少し倒す(遠近つき)。演出・操作は同じ要素の中なので、いっしょに傾く
        const stand = `translateY(${n.fh / 2}px) perspective(${n.fh * STAND_PERSP}px) rotateX(${STAND_DEG}deg) translateY(${-n.fh / 2}px)`
        e.style.transform = `translate(${q.cx - offX - stripCx}px, ${q.cy - offY - (n.top + n.fh / 2)}px) scale(${s}) ${stand}`
      })
      if (cardsOn) {
        const list = []
        els.forEach((e, i) => { const g = e.querySelector('[data-row-grid]'); const sh = g ? parseFloat(g.getAttribute('data-shift')) || 0 : 0; e.querySelectorAll('[data-uid]').forEach((c, j) => list.push({ uid: c.getAttribute('data-uid'), row: i, col: j + sh, el: c })) }) // col は 0.5きざみ(揃え設定で寄せた分を足す)
        b.syncCards(list)
      }
    }
    st.current.apply = apply
    ;(async () => {
      try {
        const { createBoard3D } = await import('./board3d.js')
        if (dead) return
        const b = await createBoard3D(cv); if (dead) { b.dispose(); return }
        if (new URLSearchParams(location.search).has("fxcheck")) window.__b3dCardScreen = () => b.cardScreen() // 検査用(tools/fxcheck): 3Dカードの画面での位置
        st.current.b = b
        window.__b3dFx = { magic: b.magic } // 演出(MagicHitFx など)が、3Dのボードの中で描かせるための入口
        const ls0 = loadSettings(); b.setBaseLean(ls0.cardLean ?? 90); b.setPitch(ls0.boardAngle ?? 50)
        st.current.angle = `${ls0.boardAngle ?? 50}/${ls0.cardLean ?? 90}`
        const onSet = () => { const s2 = loadSettings(); const key = `${s2.boardAngle ?? 50}/${s2.cardLean ?? 90}`; if (key !== st.current.angle) { st.current.angle = key; b.setBaseLean(s2.cardLean ?? 90); b.setPitch(s2.boardAngle ?? 50); apply() } }
        window.addEventListener('feel-settings', onSet); offSet = () => window.removeEventListener('feel-settings', onSet)
        b.setOccupancy(counts)
        if (!new URLSearchParams(location.search).has('nocards')) { st.current.cards = true; setCards3D(true); let q = 0; offCards = onCardsChange(() => { if (!q) q = requestAnimationFrame(() => { q = 0; apply() }) }) } // カードを3Dの板で描く(?nocards で、今までのカードに戻せる)
        apply()
        ro = new ResizeObserver(() => apply()); ro.observe(host); rows().forEach((e) => e && ro.observe(e))
        // 根本対策: 盤面の位置が、サイズの変化(ResizeObserver)では検知できない理由(上の要素の出入り・フォントの読み込み・ステージ説明の消え方・スクロール・アニメーション終了など)でずれても、
        // 毎フレーム「変換に影響されない位置(offset と host の位置)」を見て、変わったらすぐ合わせ直す。初回の対戦でずれたまま残るのを防ぐ
        const sig = () => { const hr = host.getBoundingClientRect(); const es = rows(); let t = `${Math.round(hr.left * 2)},${Math.round(hr.top * 2)},${Math.round(hr.width * 2)},${Math.round(hr.height * 2)},${innerWidth},${innerHeight}`; for (const e of es) { if (!e) return null; const g = e.querySelector('[data-row-grid]'); t += `|${e.offsetLeft},${e.offsetTop},${e.offsetWidth},${e.offsetHeight},${g ? g.offsetWidth : 0},${g ? g.offsetHeight : 0}` } return t }
        let lastSig = sig()
        const watch = () => { if (dead) return; const n = sig(); if (n && n !== lastSig) { lastSig = n; apply() } raf = requestAnimationFrame(watch) }
        raf = requestAnimationFrame(watch)
        window.addEventListener('resize', apply); window.addEventListener('scroll', apply, true)
        cv.style.opacity = '1'
      } catch (e) { /* WebGLが使えなければ、今までの平らな盤面のまま */ }
    })()
    return () => {
      dead = true; if (raf) cancelAnimationFrame(raf); window.__b3dFx = null; if (offCards) offCards(); if (offSet) offSet(); if (st.current.cards) { st.current.cards = false; setCards3D(false) }; if (ro) ro.disconnect(); window.removeEventListener('resize', apply); window.removeEventListener('scroll', apply, true)
      rows().forEach((e) => { if (e) { e.style.transform = ''; e.style.zIndex = ''; e.style.position = '' } })
      if (st.current.b) { st.current.b.dispose(); st.current.b = null }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useLayoutEffect(() => {
    const b = st.current.b; if (!b) return
    b.setOccupancy(counts); if (st.current.apply) st.current.apply()
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  return <canvas ref={cvRef} aria-hidden="true" data-testid="board3d" style={{ position: 'fixed', left: 0, top: 0, pointerEvents: 'none', zIndex: -1, opacity: 0, transition: 'opacity 0.4s', WebkitMaskImage: 'radial-gradient(ellipse 85% 85% at 50% 50%, #000 72%, transparent 100%)', maskImage: 'radial-gradient(ellipse 85% 85% at 50% 50%, #000 72%, transparent 100%)' }} />
}
