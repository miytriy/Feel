// 盤面の3D(見下ろし)。three.js で、卓・4段のレーン・枠・影・魔法陣を描き、カメラで斜め上から見下ろす。
// ユニットのカード(DOM)は、同じカメラで投影した位置と大きさ(手前ほど大きく、奥ほど小さく)に置く。
// → 操作・演出・キーボードは今までどおり。盤面の「奥行き」だけが本物の3Dになる。
// 使い方: const b = await createBoard3D(canvas); b.layout({ W, H, box, pitchX }) → 段ごとの { cx, cy, ppu }; b.setOccupancy([n0,n1,n2,n3]); b.dispose()
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { cardOf } from './cards3d.js'
import { createUnitFactory } from './unit3d.js'
import { createFx3D } from './fx3d.js'

const COLS = 5
const CARD_H = 1.19 // カードの高さ(幅=1のとき)。盤面のカード(縦横 1:1.19)に合わせる
const PITCH_Z = 1.34 // 段と段の間(奥行き方向)
let PITCH_DEG = 50 // 見下ろす角度(水平から)。設定の「カメラの角度」で変わる(setPitch)
const CAM_DIST = 10
const FOV = 28
const ROW_K = [-1.5, -0.5, 0.5, 1.5] // 相手 / 相手の召喚物 / 自分の召喚物 / 自分(手前)
const ROW_Z = ROW_K.map((r) => r * PITCH_Z) // 段の奥行き位置(カードの縦横比で変わる。layout で更新)

function roundedRect(w, h, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y)
  return s
}
function frameShape(w, h, r, t) {
  const s = roundedRect(w, h, r); const hole = roundedRect(w - t * 2, h - t * 2, Math.max(0.01, r - t)); s.holes.push(hole); return s
}
function canvasTex(size, draw, repeat) {
  const c = document.createElement('canvas'); c.width = c.height = size
  draw(c.getContext('2d'), size)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping }
  return t
}


// ---- カードの板の絵(UnitCard が出した見た目のデータから、canvas に描く) ----
const BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/'
const imgCache = new Map()
function loadImg(src) {
  let e = imgCache.get(src)
  if (!e) { e = { img: new Image(), ok: false, subs: new Set() }; e.img.decoding = 'async'; e.img.onload = () => { e.ok = true; e.subs.forEach((f) => f()); e.subs.clear() }; e.img.src = src; imgCache.set(src, e) }
  return e
}
const CARD_ASPECT = 1.19 // カードの縦/横
const TEX_W = 512
function drawCard(g, d) {
  const U = TEX_W, H = Math.round(U * CARD_ASPECT)
  g.clearRect(0, 0, U, H)
  const fh = U * (CARD_ASPECT - 0.077) // 枠の高さ(下の7.7%は、HPバーの場所)
  const fx0 = d.follower ? 0 : U * 0.0775, fw0 = d.follower ? U : U * 0.845
  const [wl, wt, ww, wh] = d.win.map((v, i) => (i % 2 ? (v / 100) * fh : (v / 100) * fw0))
  const need = []
  const frameE = loadImg(`${BASE}art/frame_${d.img}.webp`); need.push(frameE)
  const artE = d.art ? loadImg(d.art.src) : null; if (artE) need.push(artE)
  const maskE = d.follower ? loadImg(`${BASE}art/frame_${d.img}_mask.webp`) : null; if (maskE) need.push(maskE)
  // 窓の中: イラスト(なければ暗いグラデーション)。フォロワーは、枠の形のマスクで切る
  const layer = document.createElement('canvas'); layer.width = Math.round(fw0); layer.height = Math.round(fh)
  const lg = layer.getContext('2d')
  lg.save(); lg.beginPath(); lg.rect(wl, wt, ww, wh); lg.clip()
  if (artE && artE.ok) {
    const im = artE.img, s = Math.max(ww / im.width, wh / im.height)
    lg.fillStyle = '#10161c'; lg.fillRect(wl, wt, ww, wh)
    lg.drawImage(im, wl + (ww - im.width * s) * (d.art.fx / 100), wt + (wh - im.height * s) * (d.art.fy / 100), im.width * s, im.height * s)
  } else { const gr = lg.createLinearGradient(0, wt, 0, wt + wh); gr.addColorStop(0, '#1c2733'); gr.addColorStop(1, '#0d1218'); lg.fillStyle = gr; lg.fillRect(wl, wt, ww, wh) }
  lg.restore()
  if (maskE && maskE.ok) { lg.globalCompositeOperation = 'destination-in'; lg.drawImage(maskE.img, 0, 0, layer.width, layer.height); lg.globalCompositeOperation = 'source-over' }
  g.drawImage(layer, fx0, 0)
  if (frameE.ok) g.drawImage(frameE.img, fx0, 0, fw0, fh)
  // HPバー(フォロワー): 枠の下
  if (d.follower) {
    const x = U * 0.07, w = U * 0.86, y = fh + U * 0.024, h = U * 0.048
    g.fillStyle = '#1b3a43'; g.beginPath(); g.roundRect(x, y, w, h, U * 0.02); g.fill()
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, U * 0.02); g.clip(); g.fillStyle = d.barColor; g.fillRect(x, y, w * Math.max(0, Math.min(1, d.ratio)), h); g.restore()
  }
  // 名前の帯(アミュレット・イラストがないとき)
  if (d.amulet || !d.art) {
    const [bl, bt, bw, bh] = d.ban.map((v, i) => (parseFloat(v) / 100) * (i % 2 ? fh : fw0))
    const x = fx0 + bl, y = bt
    if (d.amulet) { g.fillStyle = 'rgba(8,12,20,0.62)'; g.beginPath(); g.roundRect(x, y, bw, bh, 3); g.fill() }
    else { const gr = g.createLinearGradient(x, 0, x + bw, 0); gr.addColorStop(0, 'rgba(8,12,20,0)'); gr.addColorStop(0.18, 'rgba(8,12,20,0.62)'); gr.addColorStop(0.82, 'rgba(8,12,20,0.62)'); gr.addColorStop(1, 'rgba(8,12,20,0)'); g.fillStyle = gr; g.fillRect(x, y, bw, bh) }
    let fs = U * 0.087; g.font = `700 ${fs}px sans-serif`
    while (g.measureText(d.name).width > bw * 0.96 && fs > 8) { fs -= 1; g.font = `700 ${fs}px sans-serif` }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#000'; g.shadowBlur = 4; g.fillStyle = '#f6ecec'; g.fillText(d.name, x + bw / 2, y + bh / 2); g.shadowBlur = 0
  }
  // 数字(攻撃・体力・速度)
  if (!d.amulet) {
    const put = (txt, px, py, color) => {
      g.font = `800 ${U * 0.095}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.lineWidth = U * 0.02; g.strokeStyle = 'rgba(0,0,0,0.9)'; g.lineJoin = 'round'
      const x = fx0 + (px / 100) * fw0, y = (py / 100) * fh
      g.strokeText(String(txt), x, y); g.fillStyle = color; g.fillText(String(txt), x, y)
    }
    put(d.atk, d.atkP[0], d.atkP[1], d.atkUp ? '#4ee08a' : '#fff')
    put(d.hp, d.hpP[0], d.hpP[1], d.hpColor)
    if (d.follower) {
      const cx = fx0 + (d.cir[0] / 100) * fw0, cy = (d.cir[1] / 100) * fh, r = fw0 * 0.085
      g.fillStyle = 'rgba(10,14,24,0.8)'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(231,200,120,0.9)'; g.lineWidth = 2; g.stroke()
      g.font = `800 ${U * 0.078}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(String(d.spd), cx, cy)
    }
  }
  return need
}

export async function createBoard3D(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(dpr)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80)
  const target = new THREE.Vector3(0, 0.55, 0)
  const aimCamera = () => { const rad = (PITCH_DEG * Math.PI) / 180; camera.position.set(0, target.y + Math.sin(rad) * CAM_DIST, Math.cos(rad) * CAM_DIST); camera.lookAt(target); camera.updateMatrixWorld() }
  aimCamera()

  scene.add(new THREE.AmbientLight(0xbfc8ff, 0.9))
  const key = new THREE.DirectionalLight(0xfff0dd, 1.1); key.position.set(3, 8, 6); scene.add(key)
  const rim = new THREE.DirectionalLight(0x6a8cff, 0.5); rim.position.set(-5, 4, -6); scene.add(rim)

  const disposables = []
  const keep = (o) => { disposables.push(o); return o }

  // ---- 卓: 暗い石の面。縁は透明にして、画面の背景になじませる ----
  const tableTex = keep(canvasTex(1024, (g, S) => {
    const gr = g.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.75)
    gr.addColorStop(0, '#222833'); gr.addColorStop(1, '#0e1117'); g.fillStyle = gr; g.fillRect(0, 0, S, S)
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${150 + Math.random() * 80},${160 + Math.random() * 80},${190 + Math.random() * 60},${Math.random() * 0.035})`; g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2) }
    g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1
    for (let i = 0; i < 40; i++) { const x = Math.random() * S, y = Math.random() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 160, y + (Math.random() - 0.5) * 160); g.stroke() }
  }))
  const fadeTex = keep(canvasTex(256, (g, S) => { const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(0.55, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, S, S) }))
  const table = new THREE.Mesh(keep(new THREE.PlaneGeometry(52, 17)), keep(new THREE.MeshStandardMaterial({ map: tableTex, alphaMap: fadeTex, transparent: true, roughness: 0.9, metalness: 0.05 })))
  table.rotation.x = -Math.PI / 2; table.renderOrder = -10; scene.add(table) // 卓は、いちばん先に描く(あとから描いたカードの板を、上書きしない)

  // ---- 魔法陣(卓の上に薄く。ゆっくり回る) ----
  const ringTex = keep(canvasTex(1024, (g, S) => {
    g.translate(S / 2, S / 2); g.strokeStyle = 'rgba(150,190,255,0.9)'; g.fillStyle = 'rgba(150,190,255,0.9)'
    for (const [r, w] of [[480, 3], [452, 1.5], [330, 2], [320, 1]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke() }
    for (let i = 0; i < 72; i++) { g.save(); g.rotate((i / 72) * Math.PI * 2); g.lineWidth = i % 6 === 0 ? 3 : 1.2; g.beginPath(); g.moveTo(0, -452); g.lineTo(0, -(i % 6 === 0 ? 410 : 430)); g.stroke(); g.restore() }
    for (let k = 0; k < 2; k++) { g.save(); g.rotate(k * Math.PI / 6); g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 - Math.PI / 2; const x = Math.cos(a) * 330, y = Math.sin(a) * 330; i ? g.lineTo(x, y) : g.moveTo(x, y) } g.closePath(); g.stroke(); g.restore() }
    g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 150, 0, Math.PI * 2); g.stroke()
  }))
  const ring = new THREE.Mesh(keep(new THREE.PlaneGeometry(13, 13)), keep(new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })))
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.006; scene.add(ring)

  // ---- 4段のレーン(相手は赤み、自分は青み)と、5つの枠 ----
  const laneW = COLS + 0.5, laneD = CARD_H + 0.1
  const laneGeo = keep(new THREE.ExtrudeGeometry(roundedRect(laneW, laneD, 0.14), { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 6 }))
  const enemyMat = keep(new THREE.MeshStandardMaterial({ color: 0x2b171d, roughness: 0.55, metalness: 0.25, emissive: 0x230a10, emissiveIntensity: 0.6 }))
  const playerMat = keep(new THREE.MeshStandardMaterial({ color: 0x131f2d, roughness: 0.55, metalness: 0.25, emissive: 0x0a1c2c, emissiveIntensity: 0.6 }))
  const slotGeo = keep(new THREE.ShapeGeometry(frameShape(0.80, CARD_H - 0.04, 0.07, 0.02), 8))
  const slotEnemy = keep(new THREE.MeshBasicMaterial({ color: 0xff7a7a, transparent: true, opacity: 0.28, depthWrite: false }))
  const slotPlayer = keep(new THREE.MeshBasicMaterial({ color: 0x7ad2ff, transparent: true, opacity: 0.3, depthWrite: false }))
  const lanes = new THREE.Group(); scene.add(lanes); const laneMeshes = []
  const slotMeshes = []
  ROW_Z.forEach((z, i) => {
    const enemy = i < 2
    const lane = new THREE.Mesh(laneGeo, enemy ? enemyMat : playerMat); lane.rotation.x = -Math.PI / 2; lane.position.set(0, 0, z); lanes.add(lane); laneMeshes.push(lane)
    const row = []
    for (let j = 0; j < COLS; j++) { const m = new THREE.Mesh(slotGeo, enemy ? slotEnemy : slotPlayer); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.066, z); lanes.add(m); row.push(m) }
    slotMeshes.push(row)
  })
  // 中央の境目(相手と自分のあいだ)の光の線
  const divider = new THREE.Mesh(keep(new THREE.PlaneGeometry(COLS + 1.2, 0.045)), keep(new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })))
  divider.rotation.x = -Math.PI / 2; divider.position.set(0, 0.07, 0); scene.add(divider)
  const dividerGlow = new THREE.Mesh(keep(new THREE.PlaneGeometry(COLS + 1.6, 0.5)), keep(new THREE.MeshBasicMaterial({ map: keep(canvasTex(64, (g, S) => { const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(255,217,138,0)'); gr.addColorStop(0.5, 'rgba(255,217,138,0.5)'); gr.addColorStop(1, 'rgba(255,217,138,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S) })), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })))
  dividerGlow.rotation.x = -Math.PI / 2; dividerGlow.position.set(0, 0.062, 0); scene.add(dividerGlow)

  // ---- カードの足もとの影(いるところだけ濃く) ----
  const shadowTex = keep(canvasTex(128, (g, S) => { const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S) }))
  const shadowGeo = keep(new THREE.PlaneGeometry(1.05, 0.7)); const shadowMat = keep(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }))
  const shadows = ROW_Z.map((z) => Array.from({ length: COLS }, () => { const m = new THREE.Mesh(shadowGeo, shadowMat); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.075, z - 0.12); m.visible = false; scene.add(m); return m }))

  // ---- ただよう光の粒 ----
  const N = 90; const pos = new Float32Array(N * 3); const spd = new Float32Array(N)
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 12; pos[i * 3 + 1] = Math.random() * 3; pos[i * 3 + 2] = (Math.random() - 0.5) * 8; spd[i] = 0.04 + Math.random() * 0.08 }
  const pg = keep(new THREE.BufferGeometry()); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const dotTex = keep(canvasTex(32, (g, S) => { const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S) }))
  const motes = new THREE.Points(pg, keep(new THREE.PointsMaterial({ size: 0.07, map: dotTex, transparent: true, opacity: 0.5, color: 0xaecbff, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })))
  scene.add(motes)

  let W = 1, H = 1, pitchX = 1.013, cardH = CARD_H, slotW = 0.8, raf = 0, last = performance.now(), alive = true
  const v = new THREE.Vector3()
  const P = (x, y, z) => { v.set(x, y, z).project(camera); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H] }
  const rowRect = (i) => {
    const z = ROW_Z[i] + cardH / 2 - 0.2 // カードは枠の手前の縁に足をつけて立つ
    const [cx, cy] = P(0, cardH / 2, z); const [x1] = P(-0.5, cardH / 2, z); const [x2] = P(0.5, cardH / 2, z)
    const ppu = Math.abs(x2 - x1); return { cx, cy, ppu, l: cx - ((COLS * pitchX) / 2) * ppu, r: cx + ((COLS * pitchX) / 2) * ppu, t: cy - (cardH / 2) * ppu, b: cy + (cardH / 2) * ppu }
  }
  const bbox = () => { let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (let i = 0; i < 4; i++) { const q = rowRect(i); l = Math.min(l, q.l); t = Math.min(t, q.t); r = Math.max(r, q.r); b = Math.max(b, q.b) } return { l, t, r, b } }

  function placeSlots() {
    const pz = cardH + 0.15
    ROW_K.forEach((k, i) => { ROW_Z[i] = k * pz })
    laneMeshes.forEach((m, i) => { m.position.z = ROW_Z[i]; m.scale.set((COLS * pitchX + 0.5) / (COLS + 0.5), (cardH + 0.1) / (CARD_H + 0.1), 1) })
    slotMeshes.forEach((row, i) => row.forEach((m, j) => { m.position.set((j - (COLS - 1) / 2) * pitchX, 0.066, ROW_Z[i]); m.scale.set(slotW / 0.8, (cardH - 0.04) / (CARD_H - 0.04), 1) }))
    shadows.forEach((row, i) => row.forEach((m, j) => { m.position.set((j - (COLS - 1) / 2) * pitchX, 0.075, ROW_Z[i] - 0.12); m.scale.set(slotW / 0.8, cardH / CARD_H, 1) }))
    divider.scale.x = dividerGlow.scale.x = (COLS * pitchX + 1.2) / (COLS + 1.2)
  }

  // 画面の大きさ(W×H)と、段が入る範囲(box: {x,y,w,h})を受け取り、カメラを合わせて、段ごとの { cx, cy, ppu }(画面での、中心とカード幅)を返す
  function layout(o) {
    W = Math.max(1, Math.round(o.W)); H = Math.max(1, Math.round(o.H)); pitchX = o.pitchX || pitchX; cardH = o.cardH || CARD_H; slotW = o.slotW || 0.8
    renderer.setSize(W, H, false); canvas.style.width = W + 'px'; canvas.style.height = H + 'px'
    camera.aspect = W / H; camera.zoom = 1; camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld()
    placeSlots()
    const b0 = bbox(); const bw = b0.r - b0.l, bh = b0.b - b0.t
    const z = Math.min((o.box.w * 0.985) / bw, (o.box.h * 0.985) / bh)
    camera.zoom = z; camera.updateProjectionMatrix()
    const b1 = bbox(); const dx = o.box.x + o.box.w / 2 - (b1.l + b1.r) / 2, dy = o.box.y + o.box.h / 2 - (b1.t + b1.b) / 2
    camera.setViewOffset(W, H, -dx, -dy, W, H); camera.updateProjectionMatrix()
    return [0, 1, 2, 3].map(rowRect)
  }
  function setOccupancy(counts) {
    shadows.forEach((row, i) => row.forEach((m, j) => { m.visible = j < (counts[i] || 0) }))
    slotMeshes.forEach((row, i) => row.forEach((m, j) => { m.material = (i < 2 ? slotEnemy : slotPlayer); m.visible = true }))
  }


  // ---- 各段は、盤面に立つ1枚の傾いた板(足元を軸に、上を奥へ倒す)。カードの板は、その上の5つの場所に立つ ----
  let baseLean = 90 // 設定の「カードの傾き」(垂直から奥へ何度倒すか)
  const leanOf = (p) => (p <= 60 ? baseLean : baseLean + ((p - 60) / 29) * (90 - baseLean)) // 真上に近いほど、盤面に寝る
  let leanDeg = leanOf(PITCH_DEG)
  const rowGroups = ROW_Z.map(() => { const g = new THREE.Group(); scene.add(g); return g })
  const footZ = (i) => ROW_Z[i] + cardH / 2 - 0.05
  const placeRows = () => rowGroups.forEach((g, i) => { g.position.set(0, 0.08, footZ(i)); g.rotation.x = -(leanDeg * Math.PI) / 180 })
  const stripW = () => COLS * pitchX - (pitchX - 1)
  const toScreen = (i, x, u) => { // 段の板の上の点(x: 横の位置[カード幅=1]、u: 足元からの高さ[板に沿って])→ 画面の座標
    const a = (leanDeg * Math.PI) / 180
    return P(x, 0.08 + u * Math.cos(a), footZ(i) - u * Math.sin(a))
  }
  function rowQuad(i) { // 段の板の四隅(左下・右下・右上・左上)を、画面の座標で
    const hw = stripW() / 2
    return [toScreen(i, -hw, 0), toScreen(i, hw, 0), toScreen(i, hw, cardH), toScreen(i, -hw, cardH)]
  }
  // ユニットの金属の映り込み用の環境(盤面の材質には使わない)
  const pmrem = new THREE.PMREMGenerator(renderer); const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose()
  const factory = createUnitFactory(envTex)
  const dropUnit = (e) => { if (e.obj.parent) e.obj.parent.remove(e.obj); e.obj.userData.dispose && e.obj.userData.dispose() }
  const cardMeshes = new Map() // key → { mesh, tex, canvas, desc }(フォロワーは { obj, desc, row }: 立体モデル)
  const cardGeo = keep(new THREE.PlaneGeometry(1, CARD_ASPECT))
  function syncCards(list) {
    placeRows()
    const seen = new Set()
    for (const c of list) {
      const d = cardOf(c.uid); if (!d) continue
      seen.add(c.uid)
      let e = cardMeshes.get(c.uid)
      const dd = JSON.parse(d)
      if (dd.follower || dd.amulet) { // フォロワー・アミュレット: 立体のモデル(アーチ型の枠・へこませた絵・立体の数字)
        if (e && !e.obj) { if (e.mesh.parent) e.mesh.parent.remove(e.mesh); e.tex.dispose(); e.mat.dispose(); cardMeshes.delete(c.uid); e = null }
        if (e && (e.desc !== d || e.cardH !== cardH)) { dropUnit(e); cardMeshes.delete(c.uid); e = null }
        if (!e) { const obj = factory.makeUnit(dd, 1, CARD_ASPECT); obj.scale.set(1, cardH / CARD_ASPECT, 1); e = { obj, desc: d, row: -1, cardH }; cardMeshes.set(c.uid, e) }
        if (e.row !== c.row) { if (e.obj.parent) e.obj.parent.remove(e.obj); rowGroups[c.row].add(e.obj); e.row = c.row }
        e.base = { x: c.col * pitchX + 0.5 - stripW() / 2, sy: cardH / CARD_ASPECT, h: cardH }; e.el = c.el || null; e.col = c.col
        e.obj.position.set(e.base.x, 0, 0)
        continue
      }
      if (e && e.obj) { dropUnit(e); cardMeshes.delete(c.uid); e = null }
      if (!e) {
        const cv = document.createElement('canvas'); cv.width = TEX_W; cv.height = Math.round(TEX_W * CARD_ASPECT)
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.01, depthWrite: false })
        const mesh = new THREE.Mesh(cardGeo, mat); mesh.renderOrder = 10
        e = { mesh, tex, cv, mat, desc: null, row: -1 }; cardMeshes.set(c.uid, e)
      }
      if (e.row !== c.row) { if (e.mesh.parent) e.mesh.parent.remove(e.mesh); rowGroups[c.row].add(e.mesh); e.row = c.row }
      const sc = cardH / CARD_ASPECT // カードの縦横比が違う段は、縦に伸ばす
      e.mesh.scale.set(1, sc, 1)
      e.mesh.position.set(c.col * pitchX + 0.5 - stripW() / 2, cardH / 2, 0)
      if (e.desc !== d) {
        e.desc = d
        const redraw = () => { const need = drawCard(e.cv.getContext('2d'), JSON.parse(d)); e.tex.needsUpdate = true; return need }
        const need = redraw()
        need.forEach((n) => { if (!n.ok) n.subs.add(() => { if (e.desc === d) redraw() }) })
      }
    }
    for (const [k, e] of cardMeshes) if (!seen.has(k)) { if (e.obj) dropUnit(e); else { if (e.mesh.parent) e.mesh.parent.remove(e.mesh); e.tex.dispose(); e.mat.dispose() } cardMeshes.delete(k) }
  }

  // ---- 演出(3Dのボードの中で描く) ----
  const fxs = createFx3D({ THREE, scene, camera, base: BASE })
  const centerOf = (uid) => { // カードの中心(世界座標)
    const e = cardMeshes.get(uid); if (!e) return null
    if (e.obj) { e.obj.updateWorldMatrix(true, false); return e.obj.localToWorld(new THREE.Vector3(0, CARD_ASPECT / 2, 0)) }
    e.mesh.updateWorldMatrix(true, false); return e.mesh.getWorldPosition(new THREE.Vector3())
  }
  const playerPoint = (who) => { // プレイヤー(盤面の外。画面のいちばん下/上の行の、列の中央)。立てた魔法陣(高さ 2.4)が画面からはみ出さない位置
    const TOP = 2.4
    if (who === 'me') { let z = ROW_Z[3] + 4; for (; z > ROW_Z[3] - 1; z -= 0.05) if (P(0, 0, z + 0.2)[1] <= H - 4) break; return new THREE.Vector3(0, 0, z) }
    let z = ROW_Z[0] - 4; for (; z < ROW_Z[0] + 1; z += 0.05) if (P(0, TOP, z)[1] >= 4) break; return new THREE.Vector3(0, 0, z)
  }
  const magic = ({ uid, from, heavy }) => {
    const T = centerOf(uid); if (!T) return false
    let S = from === 'me' || from === 'opp' ? playerPoint(from) : from ? centerOf(from) : null
    if (!S || S.distanceTo(T) < cardH * 0.6) S = new THREE.Vector3(T.x - 0.4, 0, T.z + (T.z > 0 ? -1 : 1) * cardH * 1.9)
    fxs.magic({ S, T, heavy, project: (q) => P(q.x, q.y, q.z) })
    return true
  }

  const DROP_MS = (typeof window !== "undefined" && window.__dropMs) || 620 // 召喚の落下の長さ(検査用に window.__dropMs で変えられる)
  const DROP_H = 1.5 // 落ちてくる高さ(カードの幅=1)
  const tick = (now) => {
    if (!alive) return
    raf = requestAnimationFrame(tick)
    if (document.hidden) return
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    ring.rotation.z += dt * 0.02
    const a = motes.geometry.attributes.position
    for (let i = 0; i < N; i++) { let y = a.getY(i) + spd[i] * dt; if (y > 3) y = 0; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(now / 3000 + i) * dt * 0.05) }
    a.needsUpdate = true
    // DOMのカードの動き(召喚の落下・攻撃の突進・ゆれ・消える・持ち上げ)を、そのまま3Dの板に写す
    for (const e of cardMeshes.values()) {
      if (!e.obj || !e.el || !e.base) continue
      const cwPx = e.el.offsetWidth || 1
      const cs = getComputedStyle(e.el)
      const m = cs.transform
      let ax = 1, dy = 1, tx = 0, ty = 0, rot = 0
      if (m && m !== 'none') {
        const v = m.slice(m.indexOf('(') + 1, -1).split(',').map(parseFloat)
        if (m.startsWith('matrix3d')) { ax = v[0]; dy = v[5]; tx = v[12]; ty = v[13]; rot = Math.atan2(v[1], v[0]) }
        else { ax = v[0]; dy = v[3]; tx = v[4]; ty = v[5]; rot = Math.atan2(v[1], v[0]) }
      }
      let sx = Math.hypot(ax, 0) || 1, sy = Math.abs(dy) || 1; const c = e.base.h / 2
      // 召喚: 盤面の上から、本物の高さで落ちて、ポンと置かれる(落ちる→つぶれる→小さく弾む→止まる)
      const sm = e.el.getAttribute('data-summon')
      if (sm && sm !== e.sm) { e.sm = sm; e.drop = now }
      let lift = 0, op3 = 1
      if (e.drop != null) {
        const p = (now - e.drop) / DROP_MS
        if (p >= 1) e.drop = null
        else if (p < 0) lift = DROP_H
        else {
          op3 = Math.min(1, p / 0.12)
          if (p < 0.5) { const q = p / 0.5; lift = DROP_H * (1 - q * q) }
          else if (p < 0.78) { const q = (p - 0.5) / 0.28; lift = 0.2 * Math.sin(Math.PI * q) }
          if (p >= 0.5 && p < 0.7) { const q = Math.sin(Math.PI * (p - 0.5) / 0.2); sx *= 1 + 0.07 * q; sy *= 1 - 0.06 * q } // 着地でつぶれる
        }
      }
      // 消滅: 平らな側と同じタイミングで、板を消す(遅れ vDelay のあと、ほぼ一瞬で。オーディンは、光の柱が着弾してから)
      const vn = e.el.getAttribute('data-vanish')
      if (vn !== e.vn) { e.vn = vn; e.vAt = vn ? now : null }
      if (e.vAt != null) { const dl = parseFloat(vn.split(':')[1]) || 0; const q = (now - e.vAt - dl) / 30; if (q > 0) op3 *= Math.max(0, 1 - q) }
      e.obj.scale.set(sx, e.base.sy * sy, 1)
      // 「上」は、板の向きに合わせて、板の座標へ直す(平置きなら、板に垂直な向き)
      const la = (leanDeg * Math.PI) / 180
      e.obj.position.set(e.base.x + tx / cwPx, -ty / cwPx + c * (1 - sy) + lift * Math.cos(la), lift * Math.sin(la))
      e.obj.rotation.z = -rot
      let vfo = 1 // 消滅: 青い光の円が広がったら透明に(BattleScreen が、消えていく要素 data-vfade を置く)
      if (e.el.getAttribute('data-vanishing')) { const vf = e.el.querySelector('[data-vfade]'); if (vf) { const q = parseFloat(getComputedStyle(vf).opacity); if (Number.isFinite(q)) vfo = q } }
      const op = parseFloat(cs.opacity); const o = (Number.isFinite(op) ? op : 1) * op3 * vfo
      if (e.op !== o) { e.op = o; e.obj.userData.setOpacity && e.obj.userData.setOpacity(o) }
    }
    // 消えた(透明になった)カードの足もとの影・3Dモデルは、残さない(3Dのカードがあるときは、影も実際に見えているカードの下だけ)
    let anyCard = false; const lit = new Set()
    for (const e of cardMeshes.values()) {
      if (!e.obj) continue
      anyCard = true
      const vis = (e.op ?? 1) > 0.02
      if (e.obj.visible !== vis) e.obj.visible = vis
      if (vis && e.row >= 0 && e.col != null) lit.add(e.row * 100 + e.col)
    }
    if (anyCard) shadows.forEach((row, i) => row.forEach((m, j) => { const v = lit.has(i * 100 + j); if (m.visible !== v) m.visible = v }))
    fxs.update(now)
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(tick)

  return {
    magic, fxCount: () => fxs.count(),
    dividerY: () => P(0, 0.07, 0)[1], // 相手と自分の境界線の、画面での縦の位置(canvas内)
    cardScreen() { // 3Dのカードの、画面での中心(検査用): [{ uid, x, y }]
      const o = []; const w = new THREE.Vector3()
      for (const [uid, e] of cardMeshes) { const m = e.obj || e.mesh; if (!m) continue; m.getWorldPosition(w); const q = P(w.x, w.y + (e.obj ? (e.base?.h || 0) / 2 : 0), w.z); o.push({ uid, x: q[0], y: q[1] }) }
      return o
    },
    layout, setOccupancy, syncCards, rowQuad, setLean(v) { leanDeg = v },
    setBaseLean(v) { baseLean = v; leanDeg = leanOf(PITCH_DEG) },
    setPitch(deg) { PITCH_DEG = deg; leanDeg = leanOf(deg); aimCamera() },
    dispose() { alive = false; fxs.dispose(); for (const e of cardMeshes.values()) { if (e.obj) dropUnit(e); else { e.tex.dispose(); e.mat.dispose() } } factory.dispose(); envTex.dispose(); cancelAnimationFrame(raf); disposables.forEach((d) => d.dispose && d.dispose()); renderer.dispose() },
  }
}
