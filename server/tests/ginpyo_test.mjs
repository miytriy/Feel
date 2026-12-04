// 銀氷の吐息: node server/tests/ginpyo_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const sp = reg.spells.find((x) => x.id === 'dragon_spell_token_01'); assert.ok(sp, '登録されている')
const by = (id) => reg.chars.find((c) => c.id === id)
const dummy = reg.spells.find((x) => !x.token)
for (const mode of [0, 1]) {
  let s = E.createBattle([by('witch_09')], [by('nightmare_05'), by('nightmare_05')], { spells: { A: [sp], B: [dummy] } })
  for (let i = 0; i < 20 && !(E.getActiveUnit(s)?.team === 'A' && !s.pending); i++) s = s.pending ? E.applyAction(s, E.legalActions(s)[0]) : E.applyAction(s, { type: 'endTurn' })
  s.mp.A = 10
  s = E.applyAction(s, E.legalActions(s).find((a) => a.type === 'spell')); assert.ok(s.pending && s.pending.modes.length === 2, 'モードの選択が出る')
  const before = s.units.filter((u) => u.team === 'B').map((u) => u.spd)
  s = E.applyAction(s, E.legalActions(s)[mode])
  if (mode === 1) {
    const after = s.units.filter((u) => u.team === 'B').map((u) => u.spd)
    assert.ok(after.every((v, i) => v === before[i] - 20 || s.units.filter((u) => u.team === 'B')[i].isAmulet), '相手の速度-20')
    assert.equal(E.spellCostOf(s, 'B', dummy), dummy.cost + 1, '相手のスペルのコスト+1'); assert.equal(E.spellCostOf(s, 'A', dummy), dummy.cost, '自分は変わらない')
    const r0 = s.round
    for (let i = 0; i < 80 && s.round === r0 && !s.winner; i++) s = s.pending ? E.applyAction(s, E.legalActions(s)[0]) : E.applyAction(s, { type: 'endTurn' })
    assert.equal(E.spellCostOf(s, 'B', dummy), dummy.cost, 'ラウンドが変わると戻る')
    assert.ok(s.units.filter((u) => u.team === 'B' && !u.isAmulet).every((u) => u.spd >= before[0] - 0), '速度も戻る')
  }
}
console.log('OK')
