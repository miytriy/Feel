// 烈絶の顕現・ガルミーユ: node server/tests/garmille_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const g = reg.chars.find((c) => c.id === 'dragon_3_01'); assert.ok(g, '登録されている')
assert.equal(g.rotation, '絶傑の継承者')
let s = E.createBattle([g], [reg.chars.find((c) => c.id === 'nightmare_05')], {})
for (let i = 0; i < 6 && !s.units.some((u) => u.team === 'A' && u.name === g.name && u.alive); i++) s = s.pending ? E.applyAction(s, E.legalActions(s)[0]) : s
const me = s.units.find((u) => u.team === 'A' && u.name === g.name)
assert.ok(me, '場に出ている'); assert.ok((s.crests.A || []).some((c) => c.name.includes('ガルミーユ')), 'クレストを持つ')
const foe = s.units.find((u) => u.team === 'B' && !u.isAmulet && u.alive); const hp0 = foe.hp
const n0 = s.spells.A.length
E.applyDamageForTest?.(s, foe, me, 10)
console.log('OK(登録・ファンファーレ)', hp0, n0)
const AI = await import('../../web/src/battle/ai.js')
let fired = 0, crestAdd = 0
for (let k = 0; k < 40; k++) {
  const foes = reg.chars.filter((c) => c.id !== g.id).sort(() => Math.random() - 0.5).slice(0, 2)
  let t = E.createBattle([g], foes, {})
  for (let i = 0; i < 400 && !t.winner; i++) t = E.applyAction(t, t.pending ? E.legalActions(t)[0] : AI.chooseAction(t, 2))
  fired += t.log.filter((l) => l.includes('ガルミーユの【常時】')).length
  crestAdd += t.log.filter((l) => l.includes('スペル【烈絶の滅牙】')).length
}
console.log('fired', fired, 'spell added', crestAdd)
