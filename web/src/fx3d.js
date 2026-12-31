// 演出を、3Dのボードの中で描く(DOM に重ねない)。カメラ・スクロール・画面サイズが変わっても、カードと同じ座標系だから、ずれない。
// 作りは「時刻 → 見た目」の関数(@keyframes と同じ折れ線)。動かすのは、位置・大きさ・回転・不透明度だけ。
// 単位は、カード1枚の幅 = 1。使い方: const fx = createFx3D({ THREE, scene, camera, base }); fx.update(now); fx.magic({ T, S, heavy, project })
const lerp = (a, b, t) => a + (b - a) * t
const kf = (u, pts) => { // 折れ線: [[0,v],[0.22,v],...]
  if (u <= pts[0][0]) return pts[0][1]
  for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [t0, v0] = pts[i - 1], [t1, v1] = pts[i]; return v0 + ((v1 - v0) * (u - t0)) / (t1 - t0) }
  return pts[pts.length - 1][1]
}
const D2R = Math.PI / 180

export function createFx3D({ THREE, scene, camera, base }) {
  const group = new THREE.Group(); group.name = 'fx3d'; scene.add(group)
  const texs = new Map()
  const texOf = (n) => { let t = texs.get(n); if (!t) { t = new THREE.TextureLoader().load(`${base}fx/${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; texs.set(n, t) } return t }
  const items = [] // { t0, dur, obj, upd(u), mats: [] }
  const flatGeo = new THREE.PlaneGeometry(1, 1)
  const beamGeo = new THREE.PlaneGeometry(1, 1); beamGeo.translate(0, -0.5, 0) // 上(=発動側)が原点、下(=相手)へ伸びる
  const mat = (name, extra) => new THREE.MeshBasicMaterial({ map: texOf(name), transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...extra })
  const smat = (name) => new THREE.SpriteMaterial({ map: texOf(name), transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false })

  const add = (it) => { it.obj.visible = false; it.obj.renderOrder = 30; group.add(it.obj); items.push(it); return it }

  // 画面に正対する光(玉・爆発・きらめき)
  function bill(name, pos, w, o) { // o: { t0, ms, s0, s1, op, r0, r1 }
    const m = smat(name); const sp = new THREE.Sprite(m); sp.position.copy(pos)
    return add({ t0: o.t0, dur: o.ms, obj: sp, mats: [m], upd(u) { m.opacity = kf(u, [[0, 0], [0.22, o.op], [1, 0]]); const s = w * lerp(o.s0, o.s1, u); sp.scale.set(s, s, 1); m.rotation = -lerp(o.r0 || 0, o.r1 || 0, u) * D2R } })
  }
  // 盤の上に寝かせた面(魔法陣・もや・弧): 盤の上で回って、広がる
  function flat(name, pos, w, o) {
    const m = mat(name); const g = new THREE.Group(); const mesh = new THREE.Mesh(flatGeo, m); mesh.rotation.x = -Math.PI / 2; g.add(mesh); g.position.copy(pos)
    const disc = o.disc
    return add({ t0: o.t0, dur: o.ms, obj: g, mats: [m], upd(u) {
      let op, r, s
      if (disc) { op = kf(u, [[0, 0], [0.12, o.op], [0.7, o.op], [1, 0]]); const e = kf(u, [[0, 0], [0.12, 0.8], [1, 1]]); r = lerp(o.r0, o.r1, kf(u, [[0, 0], [0.12, 0.3], [1, 1]])); s = lerp(o.s0, o.s1, e) }
      else { op = kf(u, [[0, 0], [0.22, o.op], [1, 0]]); r = lerp(o.r0 || 0, o.r1 || 0, u); s = lerp(o.s0, o.s1, u) }
      m.opacity = op; g.rotation.y = -r * D2R; g.scale.set(w * s, 1, w * s)
    } })
  }
  // 立てた面(魔法陣): 地面に立って、面(法線)が相手のほうを向く。回る・広がる・光る。ここから相手へ撃つ
  function stand(name, C, dir, w, o) {
    const m = mat(name); const g = new THREE.Group(); const mesh = new THREE.Mesh(flatGeo, m); g.add(mesh)
    g.position.copy(C); g.rotation.y = Math.atan2(dir.x, dir.z) // +z(板の表)を、相手のほうへ
    return add({ t0: o.t0, dur: o.ms, obj: g, mats: [m], upd(u) {
      const op = kf(u, [[0, 0], [0.12, o.op], [0.7, o.op], [1, 0]]); const e = kf(u, [[0, 0], [0.12, 0.8], [1, 1]])
      const r = lerp(o.r0, o.r1, kf(u, [[0, 0], [0.12, 0.3], [1, 1]])), s = lerp(o.s0, o.s1, e)
      m.opacity = op; mesh.rotation.z = -r * D2R; g.scale.set(w * s, w * s, 1)
    } })
  }
  // 光の柱: 発動側から相手へ。カメラの向きに面を向ける(軸だけ固定)
  function beam(S, T, w, o) {
    const m = mat('mg_beam'); const mesh = new THREE.Mesh(beamGeo, m); mesh.matrixAutoUpdate = false
    const ax = new THREE.Vector3().subVectors(T, S); const L = ax.length(); ax.normalize()
    const x = new THREE.Vector3(), z = new THREE.Vector3(), y = new THREE.Vector3(), v = new THREE.Vector3(), mid = new THREE.Vector3().addVectors(S, T).multiplyScalar(0.5)
    return add({ t0: o.t0, dur: o.ms, obj: mesh, mats: [m], upd(u) {
      m.opacity = kf(u, [[0, 0], [0.3, 1], [0.62, 0.85], [1, 0]])
      const sy = kf(u, [[0, 0.02], [0.3, 1], [1, 1]]), sx = kf(u, [[0, 1], [0.3, 1], [0.62, 0.8], [1, 0.3]])
      v.subVectors(camera.position, mid); x.crossVectors(ax, v).normalize(); y.copy(ax).negate(); z.crossVectors(x, y)
      mesh.matrix.makeBasis(x, y, z).setPosition(S); mesh.matrix.scale(v.set(w * sx, L * sy, 1)); mesh.matrixWorldNeedsUpdate = true
    } })
  }
  // 魔法陣の点から飛び出す雫: 点 → 外へ回り込む → 相手へ。進む向きに尾がのび、残像を引く
  function drop(P, Q, C, amp, w, o, project, ax) {
    const ou = new THREE.Vector3().subVectors(P, C).normalize(); const tg = new THREE.Vector3().crossVectors(ax, ou).normalize() // 円の面の中の、外向き・接線
    const at = (t, out) => { const e = Math.pow(t, 1.35), sw = Math.sin(Math.PI * Math.min(1, t * 1.05)); return out.set(P.x + (Q.x - P.x) * e + (ou.x * 0.9 + tg.x * 0.7) * amp * sw, P.y + (Q.y - P.y) * e + (ou.y * 0.9 + tg.y * 0.7) * amp * sw, P.z + (Q.z - P.z) * e + (ou.z * 0.9 + tg.z * 0.7) * amp * sw) }
    const a = new THREE.Vector3(), b = new THREE.Vector3()
    for (const [lag, k] of [[0, 1], [16, 0.5], [32, 0.3], [48, 0.16]]) {
      const m = smat('mg_drop'); const sp = new THREE.Sprite(m)
      add({ t0: o.t0 + lag, dur: o.ms, obj: sp, mats: [m], upd(t) {
        at(t, sp.position); const op = t < 0.1 ? t / 0.1 : t > 0.86 ? Math.max(0, (1 - t) / 0.14) : 1; m.opacity = op * k
        at(Math.max(0, t - 0.04), a); at(Math.min(1, t + 0.04), b)
        const pa = project(a), pb = project(b); m.rotation = Math.atan2(-(pb[1] - pa[1]), pb[0] - pa[0])
        sp.scale.set(w * (0.7 + 1.7 * t), w * (0.85 - 0.3 * t), 1)
      } })
    }
  }

  // 【魔法】被弾: S(発動側の足もと)→ T(相手のカードの中心)。heavy = 500以上
  function magic({ S, T, heavy, project }) {
    const t = performance.now(), k = heavy ? 1.25 : 1, B0 = heavy ? 210 : 280, RING = B0 + 390
    const CH = 1.15 // 魔法陣の中心の高さ(直径2.4の円が、地面に立つ)
    const up = (p, y) => new THREE.Vector3(p.x, y, p.z)
    const C = up(S, CH), ax = new THREE.Vector3(T.x - S.x, 0, T.z - S.z).normalize() // 円の向き(法線)= 発動側→相手
    const rt = new THREE.Vector3(ax.z, 0, -ax.x) // 円の面の、横向き
    bill('mg_dome', C, 1.5, { t0: t, ms: 170, s0: 0.85, s1: 1.08, op: 0.95 })
    stand('mg_ring', C, ax, 2.4, { t0: t + 40, ms: RING, s0: 0.5, s1: 1.05, op: 1, r0: 0, r1: 14 })
    stand('mg_rim', C, ax, 2.4, { t0: t + 40, ms: RING, s0: 0.5, s1: 1.05, op: 0.9, r0: 0, r1: -70 })
    stand('mg_runeorbs', C, ax, 2.4, { t0: t + 80, ms: RING - 40, s0: 0.6, s1: 1.05, op: 0.95, r0: 0, r1: 14 })
    bill('mg_orb', C, 1.5, { t0: t + 50, ms: 300, s0: 0.4, s1: 1.1, op: 1 })
    beam(C, up(T, 0.3), 1.0, { t0: t + B0 - 115, ms: 360 })
    const spreads = [[-0.3, -0.2], [0.3, -0.25], [-0.4, 0.15], [0.4, 0.2], [-0.15, 0.3], [0.15, -0.35]]
    for (let n = 0; n < 6; n++) {
      const ph = Math.PI / 2 + (n * Math.PI) / 3, rv = 1.02, d = 30 + n * 14
      const P = new THREE.Vector3().copy(C).addScaledVector(rt, rv * Math.cos(ph)).addScaledVector(new THREE.Vector3(0, 1, 0), rv * Math.sin(ph))
      const Q = new THREE.Vector3(T.x + spreads[n][0], 0.3, T.z + spreads[n][1])
      drop(P, Q, C, 0.55 + (n % 3) * 0.15, 1.0, { t0: t + d, ms: B0 + 40 - d }, project, ax)
    }
    const Tb = up(T, 0.35)
    bill('mg_glint', Tb, 2.0, { t0: t + B0 - 70, ms: 320, s0: 0.45, s1: 1.12, op: 1 })
    bill('mg_burst', Tb, 3.5 * k, { t0: t + B0, ms: 540, s0: 0.4, s1: 1.15, op: 1 })
    if (heavy) bill('mg_burst', Tb, 4.5, { t0: t + B0 + 25, ms: 560, s0: 0.4, s1: 1.1, op: 0.8, r0: 11, r1: 17 })
    flat('mg_smoke', up(T, 0.05), 3.5 * k, { t0: t + B0 + 90, ms: 720, s0: 0.6, s1: 1.12, op: 0.92, r0: 0, r1: 24 })
    flat('mg_arcs', up(T, 0.06), 3.1 * k, { t0: t + B0 + 50, ms: 680, s0: 0.8, s1: 1.06, op: 0.25, r0: 0, r1: heavy ? 110 : 70 })
  }

  function update(now) {
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]; const u = (now - it.t0) / it.dur
      if (u < 0) { it.obj.visible = false; continue }
      if (u >= 1) { group.remove(it.obj); it.mats.forEach((m) => m.dispose()); items.splice(i, 1); continue }
      it.obj.visible = true; it.upd(u)
    }
  }
  return { magic, update, count: () => items.length, dispose() { items.length = 0; scene.remove(group); texs.forEach((t) => t.dispose()) } }
}
