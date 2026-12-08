// 焦灰のアナテマ・バーンドナイト: node server/tests/burnedknight_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const K = reg.chars.find((c) => c.id === 'dragon_7_01'); assert.ok(K, '読み込まれる')
const AI = await import('../../web/src/battle/ai.js')
const sel0 = reg.chars.find((c) => c.id === 'nightmare_09'); const sel = { ...sel0, passives: sel0.passives.filter((p) => p !== 'finisher') } // 自分のターン終了時に自分の場のキャラを回復する
const tough = (c) => ({ ...c, stats: { ...c.stats, hp: 99999, atk: 1 } })
let t = E.createBattle([{ ...K, stats: { ...K.stats, hp: 9999999, def: 9999, spd: 5 } }], [{ ...tough(sel), stats: { ...sel.stats, hp: 9999999, atk: 1, def: 9999, spd: 100 } }], {})
let evolved = false, lines = []
for (let i = 0; i < 900 && !t.winner && lines.length < 40; i++) {
  const me = t.units.find((u) => u.team === 'A' && u.uid === t.active)
  if (me && !evolved && !t.pending) { t.ep.A = 3; t.round = Math.max(t.round, 10); const ev = E.legalActions(t).find((a) => a.type === 'evolve'); if (ev) { t = E.applyAction(t, ev); evolved = true; continue } }
  t = E.applyAction(t, t.pending ? E.legalActions(t)[0] : AI.chooseAction(t, 1))
}
assert.ok(evolved, '進化した')
assert.equal(t.crests.B.length, 1, '相手がクレストを持つ'); assert.equal(t.crests.A.length, 0)
const log = t.log.join('\n')
const turnN = (log.match(/クレスト【焦灰のアナテマ・バーンドナイト】が働いた/g) || []).length
console.log('crest fired', turnN, 'cd', t.crests.B[0].healCd, 'cnt', t.crests.B[0].everyCnt)
assert.ok(turnN >= 1, 'クレストが働く')
console.log('焦灰 OK')
