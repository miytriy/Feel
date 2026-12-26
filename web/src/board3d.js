// 盤面の3D(見下ろし)。three.js で、卓・4段のレーン・枠・影・魔法陣を描き、カメラで斜め上から見下ろす。
// ユニットのカード(DOM)は、同じカメラで投影した位置と大きさ(手前ほど大きく、奥ほど小さく)に置く。
// → 操作・演出・キーボードは今までどおり。盤面の「奥行き」だけが本物の3Dになる。
// 使い方: const b = await createBoard3D(canvas); b.layout({ W, H, box, pitchX }) → 段ごとの { cx, cy, ppu }; b.setOccupancy([n0,n1,n2,n3]); b.dispose()
import * as THREE from 'three'

const COLS = 5
const CARD_H = 1.19 // カードの高さ(幅=1のとき)。盤面のカード(縦横 1:1.19)に合わせる
const PITCH_Z = 1.34 // 段と段の間(奥行き方向)
const PITCH_DEG = 50 // 見下ろす角度(水平から)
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

export async function createBoard3D(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(dpr)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80)
  const rad = (PITCH_DEG * Math.PI) / 180
  const target = new THREE.Vector3(0, 0.55, 0)
  camera.position.set(0, target.y + Math.sin(rad) * CAM_DIST, Math.cos(rad) * CAM_DIST)
  camera.lookAt(target)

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
  const table = new THREE.Mesh(keep(new THREE.PlaneGeometry(26, 17)), keep(new THREE.MeshStandardMaterial({ map: tableTex, alphaMap: fadeTex, transparent: true, roughness: 0.9, metalness: 0.05 })))
  table.rotation.x = -Math.PI / 2; scene.add(table)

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

  const tick = (now) => {
    if (!alive) return
    raf = requestAnimationFrame(tick)
    if (document.hidden) return
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    ring.rotation.z += dt * 0.02
    const a = motes.geometry.attributes.position
    for (let i = 0; i < N; i++) { let y = a.getY(i) + spd[i] * dt; if (y > 3) y = 0; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(now / 3000 + i) * dt * 0.05) }
    a.needsUpdate = true
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(tick)

  return {
    layout, setOccupancy,
    dispose() { alive = false; cancelAnimationFrame(raf); disposables.forEach((d) => d.dispose && d.dispose()); renderer.dispose() },
  }
}
