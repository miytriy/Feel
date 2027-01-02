// 盤面のフォロワーの3Dモデル(three.js)。
// アーチ型の枠(面取りつきの真珠色の金属)・奥にへこませた絵・立体の攻撃力(ひし形)/体力(盾)/速度(丸)・足もとのHPバー。
// 見た目のデータは、UnitCard が出すカードの記述(cards3d.js)から受け取る。演出と操作は今までどおりDOM側。
// 傾けるのは、段の板(board3d.js の rowGroups)。ここでは、板の上(足もとが原点・上が +y・手前が +z)にまっすぐ作る。
import * as THREE from 'three'
import { artCrop } from './artCrop.js'


const BASE = (import.meta.env && import.meta.env.BASE_URL) || '/'
const SLAB = 0.03 // 枠の厚み(カードの幅=1 のとき)

// 枠の画像の透明でない部分の輪郭(外側と窓)を取る。画像は、そのまま(形も盾もひし形も)使い、厚みだけ輪郭に沿って足す。
// 戻り値: { shapes: THREE.Shape[] (穴つき), win: 窓の輪郭 [[x,y]...] (0〜1・左上が原点) , wbox: [l,t,w,h] }
const outlineCache = new Map()
function loadOutline(name) {
  let e = outlineCache.get(name)
  if (e) return e
  e = { data: null, subs: new Set() }; outlineCache.set(name, e)
  const img = new Image(); img.decoding = 'async'
  img.onload = () => {
    const N = 320; const hN = Math.round(N * (img.height / img.width))
    const cv = document.createElement('canvas'); cv.width = N; cv.height = hN; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, hN)
    const px = g.getImageData(0, 0, N, hN).data
    const ins = (x, y) => (x >= 0 && y >= 0 && x < N && y < hN && px[(y * N + x) * 4 + 3] > 110 ? 1 : 0)
    // マーチングスクエア: 辺の中点どうしをつなぐ線分を集めて、閉じた輪郭にする
    const key = (x2, y2) => y2 * 4096 + x2 // 座標は2倍の整数
    const nb = new Map(); const link = (a, b) => { (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a) }
    for (let y = -1; y < hN; y++) for (let x = -1; x < N; x++) {
      const tl = ins(x, y), tr = ins(x + 1, y), br = ins(x + 1, y + 1), bl = ins(x, y + 1)
      const c = tl * 8 + tr * 4 + br * 2 + bl; if (c === 0 || c === 15) continue
      const T = key(2 * x + 3, 2 * y + 2), R = key(2 * x + 4, 2 * y + 3), B = key(2 * x + 3, 2 * y + 4), L = key(2 * x + 2, 2 * y + 3)
      const segs = { 1: [[L, B]], 2: [[B, R]], 3: [[L, R]], 4: [[T, R]], 5: [[L, T], [B, R]], 6: [[T, B]], 7: [[L, T]], 8: [[L, T]], 9: [[T, B]], 10: [[L, B], [T, R]], 11: [[T, R]], 12: [[L, R]], 13: [[B, R]], 14: [[L, B]] }[c]
      segs.forEach(([p, q]) => link(p, q))
    }
    const used = new Set(); const loops = []
    for (const [start] of nb) {
      if (used.has(start)) continue
      const loop = []; let prev = -1, cur = start
      while (cur !== undefined && !used.has(cur)) {
        used.add(cur); loop.push(cur)
        const ns = nb.get(cur); const next = ns.find((n) => n !== prev && !used.has(n)); prev = cur; cur = next
      }
      if (loop.length > 12) loops.push(loop.map((k) => [((k % 4096) - 2) / 2 / N, (Math.floor(k / 4096) - 2) / 2 / hN]))
    }
    const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1 } return a / 2 }
    const smooth = (p) => { // 角を丸める(2回)+間引き
      let q = p
      for (let it = 0; it < 2; it++) { const o = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]) } q = o }
      const out = []; q.forEach((pt, i) => { if (i % 2 === 0) out.push(pt) }); return out
    }
    const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c } return c }
    const ls = loops.map((p) => ({ p: smooth(p), a: Math.abs(area(p)) })).filter((l) => l.a > 0.0004).sort((u, v) => v.a - u.a)
    ls.forEach((l, i) => { l.depth = 0; for (let j = 0; j < i; j++) if (inside(l.p[0], ls[j].p)) { l.depth++; l.parent = ls[j] } })
    const toShape = (pts) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => { const X = x, Y = 1 - y; i ? sh.lineTo(X, Y) : sh.moveTo(X, Y) }); sh.closePath(); return sh }
    const shapes = []; const holesOf = new Map()
    ls.forEach((l) => { if (l.depth % 2 === 0) { const sh = toShape(l.p); l.shape = sh; shapes.push(sh) } })
    ls.forEach((l) => { if (l.depth % 2 === 1 && l.parent && l.parent.shape) { l.parent.shape.holes.push(new THREE.Path().setFromPoints(l.p.map(([x, y]) => new THREE.Vector2(x, 1 - y)))) } })
    const win = ls.find((l) => l.depth === 1) // 一番大きい穴 = 絵の窓
    let wbox = null; if (win) { let l = 9, t = 9, r = -9, b = -9; win.p.forEach(([x, y]) => { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y) }); wbox = [l, t, r - l, b - t] }
    e.data = { shapes, win: win ? win.p : null, wbox, aspect: img.height / img.width }
    e.subs.forEach((f) => f(e.data)); e.subs.clear()
  }
  img.src = `${BASE}art/frame_${name}.webp`
  return e
}

// 材質ぜんぶの不透明度を、まとめて変える(DOMのカードの透明度に合わせる)。1のときは、元の設定に戻す
function setOpacity(root, o) {
  root.traverse((m) => {
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []
    mats.forEach((mt) => {
      if (mt.userData.o0 === undefined) { mt.userData.o0 = mt.opacity; mt.userData.t0 = mt.transparent }
      if (o >= 0.999) { if (mt.opacity !== mt.userData.o0 || mt.transparent !== mt.userData.t0) { mt.opacity = mt.userData.o0; mt.transparent = mt.userData.t0; mt.needsUpdate = true } }
      else { if (!mt.transparent) { mt.transparent = true; mt.needsUpdate = true } mt.opacity = mt.userData.o0 * o }
    })
  })
}

export function createUnitFactory(envMap) {
  const texCache = new Map(); const numCache = new Map(); const frameTexCache = new Map()
  const frameTex = (name) => { let t = frameTexCache.get(name); if (!t) { t = loader.load(`${BASE}art/frame_${name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; frameTexCache.set(name, t) } return t } // 枠の画像(ユニットで共有。捨てるのは factory.dispose)
  const loader = new THREE.TextureLoader()

  const metal = (color, extra) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.88, roughness: 0.3, envMap, envMapIntensity: 0.55, clearcoat: 0.4, clearcoatRoughness: 0.3, ...extra })

  function numTex(text, color) {
    const k = `${text}|${color}`; if (numCache.has(k)) return numCache.get(k)
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')
    let fs = 96; g.font = `800 ${fs}px system-ui, "Hiragino Sans", sans-serif`
    while (g.measureText(text).width > 200 && fs > 40) { fs -= 6; g.font = `800 ${fs}px system-ui, "Hiragino Sans", sans-serif` }
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.strokeText(text, 128, 70); g.fillStyle = color; g.fillText(text, 128, 70)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; numCache.set(k, t); return t
  }
  function nameTex(text) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d')
    g.fillStyle = 'rgba(8,12,20,0.62)'; g.fillRect(0, 0, 512, 96)
    let fs = 52; g.font = `700 ${fs}px system-ui, "Hiragino Sans", sans-serif`
    while (g.measureText(text).width > 480 && fs > 20) { fs -= 2; g.font = `700 ${fs}px system-ui, "Hiragino Sans", sans-serif` }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f6ecec'; g.fillText(text, 256, 52)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
  }
  function artTex(src, fx, fy, z, ww, wh, mat, own) {
    const done = (t) => {
      const iw = t.image.width, ih = t.image.height
      const c = artCrop(iw, ih, ww, wh, fx, fy, z) // 顔へ寄せた切り取り(DOM・板の絵と同じ計算)。テクスチャは下が原点
      t.repeat.set(c.sw / iw, c.sh / ih); t.offset.set(c.sx / iw, 1 - (c.sy + c.sh) / ih)
      t.needsUpdate = true; mat.needsUpdate = true
    }
    // 同じ絵でも切り取りの位置が違うので、テクスチャは毎回複製(画像は共有)
    const base = texCache.get(src)
    const apply = (b) => { const t = b.clone(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; mat.map = t; mat.emissiveMap = t; own.push(t); done(t) }
    if (base && base.image) apply(base)
    else if (base) base.then(apply)
    else { const p = new Promise((res) => loader.load(src, res)); texCache.set(src, p); p.then((b) => { texCache.set(src, b); apply(b) }) }
  }

  // d: カードの記述(cards3d.js)。W×H: カードの板の大きさ(幅=1 のとき H=縦横比)。下の7.7%は、HPバーの場所(枠は、その上)
  function makeUnit(d0, W, H) {
    const d = { art: d0.art ? d0.art.src : null, fx: d0.art ? d0.art.fx : 50, fy: d0.art ? d0.art.fy : 30, z: d0.art ? (d0.art.z || 1) : 1, img: d0.img, evo: d0.img === 'follower_evo', name: d0.name, atk: d0.atkP, hp: d0.hpP, cir: d0.cir, spd: d0.spd, atkV: d0.atk, atkUp: d0.atkUp, hpV: d0.hp, hpTone: d0.hpColor, ratio: d0.ratio, hpColor: d0.barColor, amulet: !!d0.amulet, ban: d0.ban }
    const barZone = 0.077 * W // 枠の下の、HPバーの場所
    const yo = barZone, Hf = H - barZone // 枠の下端の高さと、枠の高さ
    const root = new THREE.Group(); const card = new THREE.Group(); root.add(card); card.position.x = -W / 2
    const own = [] // 後で捨てるもの(ジオメトリ・材質)
    const keep = (x) => { own.push(x); return x }
    let gone = false
    const X = (p) => (p / 100) * W, Y = (p) => yo + (1 - p / 100) * Hf // % → カード内の座標(カードの左下が原点)
    const front = SLAB + 0.002
    const fx0 = d.amulet ? 0.0775 * W : 0, Wf = d.amulet ? 0.845 * W : W // アミュレットの枠は、カードの左右に7.75%ずつ空ける
    // 枠: 画像の輪郭に沿った薄い板(側面は金属)+ 前面に画像そのまま
    const build = (o) => {
      if (gone) return
      const slabGeo = keep(new THREE.ExtrudeGeometry(o.shapes, { depth: SLAB, bevelEnabled: false, curveSegments: 1, steps: 1 }))
      slabGeo.scale(Wf, Hf, 1) // 輪郭は 0〜1 の座標 → カードの大きさへ
      const sideMat = keep(metal(d.evo ? 0xd9b85c : 0xc9c2e0, { roughness: 0.32 }))
      const slab = new THREE.Mesh(slabGeo, sideMat); slab.position.set(fx0, yo, 0); card.add(slab)
      const tex = frameTex(d.img); const fm = keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }))
      const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(Wf, Hf)), fm); face.position.set(fx0 + Wf / 2, yo + Hf / 2, front); face.renderOrder = 3; card.add(face)
      // 絵: 窓の奥(板の中にへこませる)
      if (o.win) {
        const pts = o.win.map(([x, y]) => new THREE.Vector2(fx0 + x * Wf, yo + (1 - y) * Hf))
        const artShape = new THREE.Shape(pts); const artGeo = keep(new THREE.ShapeGeometry(artShape, 1))
        const [wl, wt, ww, wh] = [fx0 + o.wbox[0] * Wf, o.wbox[1] * Hf, o.wbox[2] * Wf, o.wbox[3] * Hf]; const x0 = wl, y0 = yo + Hf - wt - wh
        const pos = artGeo.attributes.position, uv = artGeo.attributes.uv
        for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - x0) / ww, (pos.getY(i) - y0) / wh)
        const artMat = keep(new THREE.MeshStandardMaterial({ color: d.art ? 0xffffff : 0x141c26, emissive: d.art ? 0xffffff : 0x0d1218, emissiveIntensity: d.art ? 0.4 : 1, roughness: 0.85, metalness: 0 }))
        if (d.art) artTex(d.art, d.fx, d.fy, d.z, ww, wh, artMat, own)
        const art = new THREE.Mesh(artGeo, artMat); art.position.z = SLAB * 0.25; card.add(art)
        const lip = new THREE.Mesh(keep(new THREE.ShapeGeometry(artShape, 1)), keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false })))
        lip.position.z = SLAB * 0.25 + 0.002; card.add(lip)
        if (!d.art || d.amulet) { // 絵がないとき・アミュレット: 名前の帯
          const nt = keep(nameTex(d.name || '')); const band = new THREE.Mesh(keep(new THREE.PlaneGeometry(ww * 0.92, ww * 0.92 * (96 / 512))), keep(new THREE.MeshBasicMaterial({ map: nt, transparent: true })))
          if (d.amulet && d.ban) { const [bl, bt, bw, bh] = d.ban.map(parseFloat); band.geometry.dispose(); band.geometry = keep(new THREE.PlaneGeometry(Wf * bw / 100, Hf * bh / 100)); band.position.set(fx0 + Wf * (bl + bw / 2) / 100, yo + Hf * (1 - (bt + bh / 2) / 100), SLAB * 0.25 + 0.004) } else band.position.set(wl + ww / 2, yo + Hf * 0.55, SLAB * 0.25 + 0.004); card.add(band)
        }
      }
    }
    const o = loadOutline(d.img); if (o.data) build(o.data); else o.subs.add(build)
    // 数字(画像の盾・ひし形の上に、浮かせて置く)・速度の丸
    const num = (text, color, bx, by, w) => {
      const n = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, w / 2)), keep(new THREE.MeshBasicMaterial({ map: numTex(text, color), transparent: true, depthWrite: false })))
      n.position.set(X(bx), Y(by), front + 0.012); n.renderOrder = 4; card.add(n)
    }
    if (!d.amulet && d.atk && d.hp) { num(String(d.atkV), d.atkUp ? '#7dff9c' : '#ffffff', d.atk[0], d.atk[1], W * 0.27); num(String(d.hpV), d.hpTone || '#ffffff', d.hp[0], d.hp[1], W * 0.27) }
    if (!d.amulet && d.cir) { // 速度の丸(窓の左上)
      const sp = W * 0.15; const circ = new THREE.Shape(); circ.absarc(0, 0, sp * 0.5, 0, Math.PI * 2)
      const g = new THREE.Group(); g.position.set(X(d.cir[0]), Y(d.cir[1]), front - 0.004)
      const rm = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(circ, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2, curveSegments: 20 })), keep(metal(0xe8cf8a, { metalness: 0.95, roughness: 0.22 }))); g.add(rm)
      const c2 = new THREE.Shape(); c2.absarc(0, 0, sp * 0.4, 0, Math.PI * 2)
      const bm = new THREE.Mesh(keep(new THREE.ShapeGeometry(c2, 20)), keep(new THREE.MeshBasicMaterial({ color: 0x141c26 }))); bm.position.z = 0.026; g.add(bm)
      const n = new THREE.Mesh(keep(new THREE.PlaneGeometry(sp * 0.74, sp * 0.37)), keep(new THREE.MeshBasicMaterial({ map: numTex(String(d.spd), '#ffffff'), transparent: true, depthWrite: false }))); n.position.z = 0.03; g.add(n)
      card.add(g)
    }
    // HPバー: 枠の下(板の下の7.7%の場所)
    const barW = W * 0.86, barH = W * 0.048, barY = barZone - W * 0.024 - barH / 2
    if (d.amulet) { root.userData.dispose = () => { gone = true; own.forEach((o) => o.dispose && o.dispose()) }; root.userData.setOpacity = (o) => setOpacity(root, o); return root } // アミュレットには、HPバーがない
    const back = new THREE.Mesh(keep(new THREE.BoxGeometry(barW, barH, 0.03)), keep(new THREE.MeshStandardMaterial({ color: 0x1b3a43, roughness: 0.5, metalness: 0.2 }))); back.position.set(0, barY, 0.015); root.add(back)
    const ratio = Math.max(0.001, Math.min(1, d.ratio ?? 1))
    const fill = new THREE.Mesh(keep(new THREE.BoxGeometry(barW, barH * 0.8, 0.036)), keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(d.hpColor || '#37d6a0'), emissive: new THREE.Color(d.hpColor || '#37d6a0'), emissiveIntensity: 0.5, roughness: 0.4 })))
    fill.scale.x = ratio; fill.position.set(-barW * (1 - ratio) / 2, barY, 0.018); root.add(fill)
    root.userData.dispose = () => { gone = true; own.forEach((o) => o.dispose && o.dispose()) }
    root.userData.setOpacity = (o) => setOpacity(root, o)
    return root
  }
  return { makeUnit, dispose() { numCache.forEach((t) => t.dispose()); frameTexCache.forEach((t) => t.dispose()) } }
}
