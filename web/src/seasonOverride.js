// Feel - シーズン補正の付け替え(マスターパスワード権限)。編成から自動で決まる補正を、好きなクラスの組に差し替える。
// 権限: マスターパスワードを解除している(unlockLevel>=1)か、全キャラ機能の通行証がある端末だけ。オンラインはサーバーが通行証を確かめる(カジュアルのみ)。
import { unlockLevel } from './unlock.js'
import { getAllCharsToken } from './api.js'
import { SEASON_CLASSES, sanitizeSeason } from './battle/season.js'
const KEY = 'feel.seasonOverride.v1' // { mine: [クラス]|null, enemy: [クラス]|null }
export const seasonAllowed = () => unlockLevel() >= 1 || !!getAllCharsToken()
export function loadSeasonOverride() {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return { mine: sanitizeSeason(s?.mine), enemy: sanitizeSeason(s?.enemy) } } catch { return { mine: null, enemy: null } }
}
export function saveSeasonOverride(v) { try { localStorage.setItem(KEY, JSON.stringify({ mine: sanitizeSeason(v.mine), enemy: sanitizeSeason(v.enemy) })) } catch { /* 保存できなくても、この画面の間は使える */ } }
export const mySeasonOverride = () => (seasonAllowed() ? loadSeasonOverride().mine : null)
// この端末のCPU戦・テスト戦用(A=自分, B=相手)
export const seasonOpts = () => { if (!seasonAllowed()) return undefined; const o = loadSeasonOverride(); return { A: o.mine, B: o.enemy } }
export { SEASON_CLASSES }
