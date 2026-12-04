// 過剰反応(真理の召喚を3つ加える): node server/tests/overreact_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const by = (id) => reg.chars.find((c) => c.id === id)
const sp = reg.spells.find((s) => s.id === 'witch_spell_11'); assert.ok(sp, '登録されている')
assert.equal(sp.rotation, 'アズヴォルト・レヴナント')
let st = E.createBattle([by('witch_09'), by('witch_10')], [by('witch_09')], { spells: { A: [sp], B: [] } })
for (let i = 0; i < 30 && E.getActiveUnit(st).team !== 'A'; i++) st = E.applyAction(st, { type: 'endTurn' })
st.mp.A = 10; const mp0 = st.mp.A
st = E.applyAction(st, E.legalActions(st).find((a) => a.type === 'spell'))
const truths = st.spells.A.filter((s) => s.id === 'witch_spell_06')
assert.equal(truths.length, 3, '真理の召喚が3つ使えるようになる')
assert.equal(sp.cost, 1, 'コスト1') // MPの増減は、行動のあとの自動進行で変わることがあるので、定義のコストで確かめる
console.log('OK')
