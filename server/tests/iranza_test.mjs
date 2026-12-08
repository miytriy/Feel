// 律する《正義》・イランツァ: node server/tests/iranza_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const I = reg.chars.find((c) => c.id === 'dragon_5_01'); assert.ok(I, '読み込まれる')
const dummy = { id: 'dm', name: 'ダミー', class: 'ニュートラル', rarity: 'gold', stats: { hp: 5000, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
const tough = (spd) => ({ ...dummy, stats: { ...dummy.stats, spd, atk: 1, def: 0, hp: 5000 } })
function run(evolve) {
  let t = E.createBattle([I, tough(1)], [tough(1), tough(1), tough(1)], {})
  const me = t.units.find((u) => u.team === 'A' && u.name === I.name); const ally = t.units.find((u) => u.team === 'A' && u !== me)
  me.curAV = 0; for (const u of t.units) if (u !== me) u.curAV = 1e6
  ally.hp = 1000; const foes = t.units.filter((u) => u.team === 'B'); const before = foes.map((u) => u.hp)
  if (evolve) { me.evolved = true }
  for (let i = 0; i < 12; i++) { // イランツァが1回だけターンを終える
    if (t.pending) { t = E.applyAction(t, E.legalActions(t)[0]); continue }
    if (E.getActiveUnit(t)?.uid !== me.uid) break
    const acts = E.legalActions(t); t = E.applyAction(t, acts.find((x) => x.type === 'endTurn') || acts[0]); break
  }
  while (t.pending) t = E.applyAction(t, E.legalActions(t)[0])
  const f = t.units.filter((u) => u.team === 'B'); const hit = f.map((u, i) => before[i] - u.hp)
  return { hit, heal: t.units.find((u) => u.uid === ally.uid).hp - 1000, me: t.units.find((u) => u.uid === me.uid) }
}
const a = run(false)
console.log(a.hit, a.heal)
assert.equal(a.hit.filter((x) => x > 0).length, 2, '進化前: ランダム2体に')
assert.ok(a.hit.every((x) => x === 0 || x > 300), '400物理(防御0)')
assert.ok(a.heal > 0, '進化前: ヒールを割り振る')
const b = run(true)
console.log(b.hit, b.heal)
assert.equal(b.hit.filter((x) => x > 0).length, 3, '進化後: 全員に割り振る')
assert.equal(b.heal, 0, '進化後はヒールしない')
console.log('イランツァ OK')
