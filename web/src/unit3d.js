// 盤面のフォロワーの3Dモデル(three.js)。
// アーチ型の枠(面取りつきの真珠色の金属)・奥にへこませた絵・立体の攻撃力(ひし形)/体力(盾)/速度(丸)・足もとのHPバー。
// 見た目のデータは、UnitCard が出すカードの記述(cards3d.js)から受け取る。演出と操作は今までどおりDOM側。
// 傾けるのは、段の板(board3d.js の rowGroups)。ここでは、板の上(足もとが原点・上が +y・手前が +z)にまっすぐ作る。
import * as THREE from 'three'


// アーチ型(上が半円・下の角が丸い)の輪郭。中心 (cx, cy)・幅 w・高さ h
function arch(cx, cy, w, h, rb) {
  const s = new THREE.Shape(); const r = w / 2; const x0 = cx - r, x1 = cx + r, y0 = cy - h / 2, top = cy + h / 2
  s.moveTo(x0 + rb, y0); s.lineTo(x1 - rb, y0); s.quadraticCurveTo(x1, y0, x1, y0 + rb)
  s.lineTo(x1, top - r); s.absarc(cx, top - r, r, 0, Math.PI, false)
  s.lineTo(x0, y0 + rb); s.quadraticCurveTo(x0, y0, x0 + rb, y0)
  return s
}
function poly(pts, k) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x * k, y * k) : s.moveTo(x * k, y * k))); s.closePath(); return s }
const CREST = [[0, 0.5], [0.46, 0.14], [0.46, -0.2], [0.27, -0.5], [0, -0.36], [-0.27, -0.5], [-0.46, -0.2], [-0.46, 0.14]] // 攻撃力(ひし形の紋章)
const SHIELD = [[-0.46, 0.4], [0, 0.5], [0.46, 0.4], [0.46, -0.04], [0, -0.5], [-0.46, -0.04]] // 体力(盾)

export function createUnitFactory(envMap) {
  const texCache = new Map(); const numCache = new Map()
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
  function artTex(src, fx, fy, ww, wh, mat, own) {
    const done = (t) => {
      const ia = t.image.width / t.image.height; const wa = ww / wh
      if (ia > wa) { t.repeat.set(wa / ia, 1); t.offset.set((1 - wa / ia) * (fx / 100), 0) } else { t.repeat.set(1, ia / wa); t.offset.set(0, (1 - ia / wa) * (1 - fy / 100)) }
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
    const d = { art: d0.art ? d0.art.src : null, fx: d0.art ? d0.art.fx : 50, fy: d0.art ? d0.art.fy : 30, evo: d0.img === 'follower_evo', name: d0.name, win: d0.win.map(parseFloat), atk: d0.atkP, hp: d0.hpP, cir: d0.cir, spd: d0.spd, atkV: d0.atk, atkUp: d0.atkUp, hpV: d0.hp, hpTone: d0.hpColor, ratio: d0.ratio, hpColor: d0.barColor }
    const barZone = 0.077 * W // 枠の下の、HPバーの場所
    const yo = barZone, Hf = H - barZone // 枠の下端の高さと、枠の高さ
    const root = new THREE.Group(); const card = new THREE.Group(); root.add(card); card.position.x = -W / 2
    const own = [] // 後で捨てるもの(ジオメトリ・材質)
    const keep = (x) => { own.push(x); return x }
    const evo = !!d.evo
    const X = (p) => (p / 100) * W, Y = (p) => yo + (1 - p / 100) * Hf // % → カード内の座標(カードの左下が原点)
    const bev = 0.022, depth = 0.085
    const [wx, wy, ww0, wh0] = d.win.map((v, i) => (i % 2 ? (v / 100) * Hf : (v / 100) * W))
    const wcx = wx + ww0 / 2 - W / 2, wcy = Hf - (wy + wh0 / 2) - Hf / 2 // 枠の中心から見た、窓の中心
    // 枠: 外側(アーチ)と窓(アーチ)。面取りは外へふくらむので、そのぶん小さく/大きく作る
    const outer = arch(0, 0, W - bev * 2, Hf - bev * 2, 0.09)
    outer.holes.push(new THREE.Path().setFromPoints(arch(wcx, wcy, ww0 + bev * 2, wh0 + bev * 2, 0.04).getPoints(24)))
    const frameGeo = keep(new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 28 }))
    const frameMat = keep(metal(evo ? 0xd9b85c : 0xb9b3cf, { roughness: 0.34, iridescence: 0.6, iridescenceIOR: 1.4, iridescenceThicknessRange: [180, 420] }))
    const frame = new THREE.Mesh(frameGeo, frameMat); frame.position.set(W / 2, yo + Hf / 2, 0); card.add(frame)
    const front = depth + bev // 枠の前面の高さ(z)
    // 絵: 窓の奥(枠の前面から少しへこんだ位置)
    const artShape = arch(wcx + W / 2, wcy + yo + Hf / 2, ww0 + 0.01, wh0 + 0.01, 0.035)
    const artGeo = keep(new THREE.ShapeGeometry(artShape, 24))
    { const pos = artGeo.attributes.position; const uv = artGeo.attributes.uv; const x0 = wcx + W / 2 - (ww0 + 0.01) / 2, y0 = wcy + yo + Hf / 2 - (wh0 + 0.01) / 2
      for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - x0) / (ww0 + 0.01), (pos.getY(i) - y0) / (wh0 + 0.01)) }
    const artMat = keep(new THREE.MeshStandardMaterial({ color: d.art ? 0xffffff : 0x141c26, emissive: 0xffffff, emissiveIntensity: d.art ? 0.35 : 0, roughness: 0.85, metalness: 0 }))
    if (d.art) { artMat.emissive.set(0xffffff); artTex(d.art, d.fx, d.fy, ww0, wh0, artMat, own) } else { artMat.emissive.set(0x0d1218); artMat.emissiveIntensity = 1 }
    const art = new THREE.Mesh(artGeo, artMat); art.position.z = depth * 0.35; card.add(art)
    // 絵がないとき: 名前の帯
    if (!d.art) {
      const nt = keep(nameTex(d.name || '')); const band = new THREE.Mesh(keep(new THREE.PlaneGeometry(ww0 * 0.92, ww0 * 0.92 * (96 / 512))), keep(new THREE.MeshBasicMaterial({ map: nt, transparent: true })))
      band.position.set(wcx + W / 2, yo + Hf * 0.55, depth * 0.35 + 0.004); card.add(band)
    }
    // 窓のふちの影(へこみを見せる)
    const lip = new THREE.Mesh(keep(new THREE.ShapeGeometry(artShape, 24)), keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })))
    lip.position.z = depth * 0.35 + 0.002; card.add(lip)

    // 数字の板・バッジ
    const badge = (shape, size, rim, body, bx, by, text, tcolor) => {
      const g = new THREE.Group(); g.position.set(X(bx), Y(by), front - 0.02)
      const rimGeo = keep(new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3 }))
      const bodyGeo = keep(new THREE.ExtrudeGeometry(poly(shape.__pts, size * 0.8), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 }))
      const r = new THREE.Mesh(rimGeo, keep(metal(rim, { metalness: 0.95, roughness: 0.22 }))); g.add(r)
      const b = new THREE.Mesh(bodyGeo, keep(metal(body, { metalness: 0.5, roughness: 0.35 }))); b.position.z = 0.012; g.add(b)
      const n = new THREE.Mesh(keep(new THREE.PlaneGeometry(size * 0.74, size * 0.37)), keep(new THREE.MeshBasicMaterial({ map: numTex(text, tcolor), transparent: true, depthWrite: false })))
      n.position.set(0, 0, 0.072); g.add(n); card.add(g); return g
    }
    if (d.atk && d.hp) {
      const sa = W * 0.3, sh = W * 0.29
      const crest = poly(CREST, sa); crest.__pts = CREST
      const shield = poly(SHIELD, sh); shield.__pts = SHIELD
      badge(crest, sa, 0xe8cf8a, 0x1d4fd1, d.atk[0], d.atk[1], String(d.atkV), d.atkUp ? '#7dff9c' : '#ffffff')
      badge(shield, sh, 0xe8cf8a, 0xc22a35, d.hp[0], d.hp[1], String(d.hpV), d.hpTone || '#ffffff')
    }
    if (d.cir) { // 速度の丸(窓の左上)
      const sp = W * 0.15; const circ = new THREE.Shape(); circ.absarc(0, 0, sp * 0.5, 0, Math.PI * 2)
      const g = new THREE.Group(); g.position.set(X(d.cir[0]), Y(d.cir[1]), front - 0.02)
      const rm = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(circ, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 3, curveSegments: 24 })), keep(metal(0xe8cf8a, { metalness: 0.95, roughness: 0.22 }))); g.add(rm)
      const c2 = new THREE.Shape(); c2.absarc(0, 0, sp * 0.4, 0, Math.PI * 2)
      const bm = new THREE.Mesh(keep(new THREE.ShapeGeometry(c2, 24)), keep(new THREE.MeshBasicMaterial({ color: 0x141c26 }))); bm.position.z = 0.04; g.add(bm)
      const n = new THREE.Mesh(keep(new THREE.PlaneGeometry(sp * 0.74, sp * 0.37)), keep(new THREE.MeshBasicMaterial({ map: numTex(String(d.spd), '#ffffff'), transparent: true, depthWrite: false }))); n.position.z = 0.047; g.add(n)
      card.add(g)
    }
    // HPバー: 枠の下(板の下の7.7%の場所)
    const barW = W * 0.86, barH = W * 0.048, barY = barZone - W * 0.024 - barH / 2
    const back = new THREE.Mesh(keep(new THREE.BoxGeometry(barW, barH, 0.03)), keep(new THREE.MeshStandardMaterial({ color: 0x1b3a43, roughness: 0.5, metalness: 0.2 }))); back.position.set(0, barY, 0.015); root.add(back)
    const ratio = Math.max(0.001, Math.min(1, d.ratio ?? 1))
    const fill = new THREE.Mesh(keep(new THREE.BoxGeometry(barW, barH * 0.8, 0.036)), keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(d.hpColor || '#37d6a0'), emissive: new THREE.Color(d.hpColor || '#37d6a0'), emissiveIntensity: 0.5, roughness: 0.4 })))
    fill.scale.x = ratio; fill.position.set(-barW * (1 - ratio) / 2, barY, 0.018); root.add(fill)
    root.userData.dispose = () => { own.forEach((o) => o.dispose && o.dispose()) }
    return root
  }
  return { makeUnit, dispose() { numCache.forEach((t) => t.dispose()) } }
}
