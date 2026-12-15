// 絶望の顕現・マーウィン: node server/tests/marwin_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const M = reg.chars.find((c) => c.id === 'bishop_3_01'); assert.ok(M, '読み込まれる')
const dm = { id: 'dm', name: 'ダミー', class: 'ドラゴン', rarity: 'gold', stats: { hp: 9999, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
const dm2 = { ...dm, id: 'dm2', name: 'ダミー2' }
let t = E.createBattle([M], [dm, dm2], {})
assert.ok(t.spells.A.some((s) => s.name === '絶望の奔流'), 'ファンファーレでスペルが加わる')
const me = t.units.find((u) => u.team === 'A')
// クレストを置く(進化を待たない)。カウントダウン付きの別クレストも1つ
E.placeCrestForTest(t, me, M.passives[1].effects[0].crest)
E.placeCrestForTest(t, me, { name: 'テスト', passives: [], countdown: 3 })
// スペル: 相手1体が消滅し、カウントダウンのあるクレストが+1
t.active = me.uid; t.mp.A = 9
t = E.applyAction(t, E.legalActions(t).find((a) => a.type === 'spell'))
if (t.pending) t = E.applyAction(t, E.legalActions(t)[0])
assert.equal(t.units.filter((u) => u.team === 'B' && u.alive).length, 1, '相手1体が消滅')
assert.equal(t.crests.A.find((c) => c.name === 'テスト').countdown, 4, 'カウント+1')
// クレスト: 攻撃せずにターンを終えると、全体に 2(クレスト数)×80=160 を割りふる(残り1体なので160)
const foe = () => t.units.find((u) => u.team === 'B' && u.alive); const hp0 = foe().hp
t = E.applyAction(t, E.legalActions(t).find((a) => a.type === 'endTurn'))
console.log('foe lost', hp0 - foe().hp, t.log.slice(-3))
assert.equal(hp0 - foe().hp, 160, 'X×80(防御0)')
console.log('マーウィン OK')
// 攻撃したターンは働かない
{
  let u = E.createBattle([M], [dm], {}); const m = u.units.find((x) => x.team === 'A')
  E.placeCrestForTest(u, m, M.passives[1].effects[0].crest); u.active = m.uid; m.keywords.push('rush')
  const f = u.units.find((x) => x.team === 'B'); const before = f.hp
  const atk = E.legalActions(u).find((a) => a.type === 'attack' || a.type === 'skill'); assert.ok(atk, '攻撃できる')
  u = E.applyAction(u, atk)
  if (u.pending) u = E.applyAction(u, E.legalActions(u)[0])
  const afterAtk = u.units.find((x) => x.team === 'B').hp
  assert.ok(!u.log.some((l) => l.includes('絶望の顕現・マーウィンの効果')), '攻撃したターンは、クレストは働かない')
  assert.ok(afterAtk < before)
  console.log('攻撃ターン OK')
}
