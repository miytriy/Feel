// Feel Battle - リプレイ
// 対戦の記録 = 最初の盤面(init) + 選んだ行動の列(actions) + 乱数の種(seed)。
// 同じ種の乱数で、同じ行動を順に入れ直すと、同じ対戦が再現できる(エンジンの乱数は applyAction の opts.rng だけを使う)。
// 乱数は「エンジン用」と「CPU・時間切れの行動を決める用」を分ける(行動を決める側が乱数を使っても、再現に影響しないように)。
import { applyAction } from './engine.js'

// 種つきの乱数(mulberry32): 同じ種から、いつも同じ数の並びが出る
export function seededRng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const newSeed = () => (Math.floor(Math.random() * 4294967296) >>> 0) || 1

// 最初の盤面の記録: 画面の外(JSON)に出しても動く形にする
export const packInit = (state) => JSON.parse(JSON.stringify({ ...state, events: [] }))

// 記録から、盤面を1手ずつ作り直す。{ states: [最初の盤面, 1手後, ...], ok }
// 途中で選べない行動が出たら(エンジンが変わって再現できなくなった等)、そこまでを返して ok: false
export function replayStates(rec) {
  const rng = seededRng(rec.seed)
  const states = []
  let st = JSON.parse(JSON.stringify(rec.init))
  st.events = []
  states.push(st)
  for (const a of rec.actions || []) {
    try { st = applyAction(st, a, { rng }) } catch { return { states, ok: false } }
    states.push(st)
  }
  return { states, ok: true }
}
