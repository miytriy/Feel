// Feel Battle - 高難易度CPU(Lv.6)の編成: 相手(プレイヤー)の編成を見てから、いちばんよく戦えるものを選ぶ
// 1. シナジーの点数が高い編成を、候補として並べる(synergy.js)
// 2. 候補ごとに、いまの相手の編成と、実際に自動対戦してみる(先攻・後攻を入れ替えて、少なくとも2戦)
// 3. 勝ちが一番多い編成を使う(同じなら、シナジーの点数が高いほう)
// 相手の編成と、いまの体力などの見えている情報だけを使う。CPUの能力値には手を入れない。
import { chooseAction } from './ai.js'
import { applyAction } from './engine.js'

// simulate(cand, swap): cand の編成で、相手と1戦する。swap は先攻・後攻の入れ替え。勝ち=1 / 引き分け=0.5 / 負け=0 を返す
export function pickCounterTeam(cands, simulate, budgetMs = 2500) {
  const t0 = Date.now()
  const score = []
  for (const c of cands) {
    if (Date.now() - t0 > budgetMs && score.length >= 2) break
    let w = 0, n = 0
    for (const swap of [false, true]) { try { w += simulate(c, swap); n++ } catch (e) { /* この編成は、うまく戦えなかったものとして扱う */ } }
    score.push({ c, v: n ? w / n : 0 })
  }
  score.sort((a, b) => b.v - a.v || b.c.total - a.c.total)
  return score.length ? { ...score[0].c, tested: score.length, winRate: score[0].v } : null
}

// 1戦ぶん自動で打ち進めて、cand 側が勝ったか(1 / 0.5 / 0)を返す。state: 開始時の状態, candSide: 'A' か 'B'
export function playOut(state, candSide, level = 3, maxPlies = 500) {
  let s = state
  for (let i = 0; i < maxPlies && !s.winner; i++) {
    const a = chooseAction(s, level)
    if (!a) break
    s = applyAction(s, a)
  }
  if (s.winner === candSide) return 1
  return s.winner === 'draw' || !s.winner ? 0.5 : 0
}
