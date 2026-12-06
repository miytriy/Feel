// 干絶の甘露・絶大の証明: node server/tests/nectar_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const nectar = (await import('../../web/src/battle/spells/neutral/basic/neutral_spell_04.js')).default
const proof = (await import('../../web/src/battle/spells/neutral/basic/neutral_spell_05.js')).default
const base = reg.chars.find((x) => x.id === 'witch_09'); const foe = reg.chars.find((x) => x.id === 'nightmare_05')
const giver = { ...base, id: 'giver_x', name: 'giver_x', passives: [{ name: 'ファンファーレ', trigger: 'fanfare', desc: 'x', effects: [{ type: 'enableSpell', count: 1, spell: nectar }, { type: 'enableSpell', count: 1, spell: proof }] }] }
const big = { ...foe, id: 'big_x', name: 'big_x', stats: { ...foe.stats, hp: 9999, def: 0 } }
let s = E.createBattle([giver], [big, { ...big, id: 'big_y', name: 'big_y' }], {})
const names = s.spells.A.map((x) => x.name || x.def?.name); console.log(names)
assert.equal(s.spells.A.length, 2)
// 行動順を進めて、MPを足して使う
for (let i = 0; i < 40 && !(s.active && s.units.find((u) => u.uid === s.active)?.team === 'A'); i++) s = E.applyAction(s, s.pending ? E.legalActions(s)[0] : { type: 'endTurn' })
s.mp.A = 20
const acts = E.legalActions(s).filter((a) => a.type === 'spell')
console.log(acts.length, 'spell actions')
const hp = () => s.units.filter((u) => u.team === 'B').map((u) => u.hp)
const h0 = hp()
const a1 = acts.find((a) => s.spells.A.find((x) => x.slot === a.spell && (x.name || x.def?.name) === '干絶の甘露'))
s = E.applyAction(s, a1)
console.log(h0, hp())
assert.equal(hp().filter((h, i) => h < h0[i]).length, 2, '異なる2体にダメージ'); assert.ok(hp().some((h, i) => h === h0[i] - 500), '500確定ダメージ')
console.log('OK')
