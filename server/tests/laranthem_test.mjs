// 暴食のアナテマ・ララアンセム: node server/tests/laranthem_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const by = (id) => reg.chars.find((c) => c.id === id); const L = by('witch_2_02'); assert.ok(L, '登録されている')
assert.equal(L.rotation, 'インフィニティ・エボルヴ'); assert.equal(L.type, 'アナテマ')
let s = E.createBattle([by('witch_03'), L], [by('nightmare_05'), by('nightmare_05')], {})
const me = () => s.units.find((u) => u.team === 'A' && u.name === L.name && u.alive)
assert.ok(me().keywords.includes('aura'), 'オーラ')
// ラストワード: 土の印が2あれば、自分と同じキャラが出る(2消費)/ 足りなければ出ない
const die = (earthSet) => {
  let t = E.createBattle([by('witch_03'), L], [by('nightmare_05')], {})
  if (earthSet != null) for (const a of t.units.filter((x) => x.team === 'A' && x.keywords.includes('earthSign'))) a.earthCount = earthSet
  const id = t.units.find((u) => u.team === 'A' && u.name === L.name).uid; t.units.find((u) => u.uid === id).hp = 1
  for (let i = 0; i < 30 && t.units.find((u) => u.uid === id).alive; i++) {
    if (t.pending) { t = E.applyAction(t, E.legalActions(t)[0]); continue }
    const a = E.getActiveUnit(t), acts = E.legalActions(t)
    t = E.applyAction(t, (a.team === 'B' && acts.find((x) => x.target === id)) || acts.find((x) => x.type === 'endTurn') || acts[0])
  }
  return t
}
{ const t = die(null); assert.equal(t.units.filter((u) => u.team === 'A' && u.name === L.name && u.alive).length, 1, '土の印2で、自分が召喚される'); assert.equal(t.earth.A, 0, '土の印を2消費') }
{ const t = die(1); assert.equal(t.units.filter((u) => u.team === 'A' && u.name === L.name && u.alive).length, 0, '土の印が足りないと召喚されない') }
console.log('OK')
