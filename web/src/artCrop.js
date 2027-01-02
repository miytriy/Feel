// 盤面のフォロワーのイラスト: 窓いっぱいに広げた絵(cover)を、顔のあたりへ寄せて切り取る。
// DOM(BattleScreen)・3Dの板(unit3d.js)・板の絵(board3d.js)が、同じ切り取りを使うための計算
export const BOARD_ART_ZOOM = 1.8 // 寄る倍率(1 = 寄らない)
const FOCUS_DOWN = 6 // 顔の中心より、少し下(肩・胸まで入れる)を真ん中にする(%)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
// 絵の fx / fy(顔の中心・%)と倍率から、窓の中で真ん中にする点(窓に対する%)を返す。窓の外にはみ出さないよう、端で止める
export function artFocus(fx, fy, z = BOARD_ART_ZOOM) {
  if (!(z > 1)) return { cx: 50, cy: 50, z: 1 }
  const lo = 50 / z, hi = 100 - 50 / z
  return { cx: clamp(fx, lo, hi), cy: clamp(fy + FOCUS_DOWN, lo, hi), z }
}
// 画像(iw×ih)を、窓(ww×wh)へ cover で置いたときの、寄った切り取りの範囲(画像のpx)
export function artCrop(iw, ih, ww, wh, fx, fy, z = BOARD_ART_ZOOM) {
  const s = Math.max(ww / iw, wh / ih)
  const cw = ww / s, ch = wh / s // cover で窓に見えている範囲
  const ox = (iw - cw) * (fx / 100), oy = (ih - ch) * (fy / 100)
  const { cx, cy, z: zz } = artFocus(fx, fy, z)
  const sw = cw / zz, sh = ch / zz
  // 窓の cx% の点は、画像の (ox + cw·cx%) にある
  const px = ox + cw * (cx / 100), py = oy + ch * (cy / 100)
  return { sx: clamp(px - sw / 2, ox, ox + cw - sw), sy: clamp(py - sh / 2, oy, oy + ch - sh), sw, sh }
}
