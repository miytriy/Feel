// 安息の継承者・ヒメカ: node server/tests/himeka_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const H = reg.chars.find((c) => c.id === 'bishop_3_02'); assert.ok(H, '読み込まれる')
const mkFoe = (id, atk, hp = 9999) => ({ id, name: id, class: 'ドラゴン', rarity: 'gold', stats: { hp, atk, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] })
let t = E.createBattle([H], [mkFoe('low1', 100), mkFoe('low2', 300), mkFoe('high', 900)], {})
const me = t.units.find((u) => u.team === 'A')
assert.equal(t.crests.A.length, 1, 'ファンファーレでクレストを持つ'); assert.ok(t.crests.A[0].countdown <= 4)
// 1ターン終了 → 攻撃力400以下のうち、クレストの数(1)枚に付く
t.active = me.uid
t = E.applyAction(t, E.legalActions(t).find((a) => a.type === 'endTurn'))
const marked = t.units.filter((u) => u.team === 'B' && u.keywords.includes('noAttackFollower'))
const fires = t.log.filter((l) => l.includes('を持つ') && l.includes('攻撃できない')).length; console.log('marked', marked.map((u) => u.name), 'fires', fires); assert.equal(fires, marked.length, '1回ごとにクレストの数(1)ぶんだけ付く'); assert.ok(marked.length >= 1)
assert.ok(marked[0].atk <= 400 && marked[0].passiveObjs.some((p) => p.trigger === 'turnEnd' && p.effects[0].type === 'vanish'), '攻撃力400以下に付き、消滅を持つ')
assert.ok(!t.units.find((u) => u.name === 'high').keywords.includes('noAttackFollower'), '攻撃力が高い相手には付かない')
// 進化時: 相手のフォロワーすべての攻撃力が400になる
{
  let u = E.createBattle([H], [mkFoe('a', 100), mkFoe('b', 900)], {})
  const m = u.units.find((x) => x.team === 'A'); u.active = m.uid; u.ep.A = 3; u.round = Math.max(u.round, 10)
  const ev = E.legalActions(u).find((x) => x.type === 'evolve'); assert.ok(ev, '進化できる')
  u = E.applyAction(u, ev)
  const atks = u.units.filter((x) => x.team === 'B').map((x) => Math.round(x.atk))
  console.log('進化後の相手の攻撃力', atks); assert.ok(atks.every((x) => x === 400))
}
console.log('ヒメカ OK')
