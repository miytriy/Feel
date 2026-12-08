// 金銀絢爛・リュミオール&アルジェンテ: node server/tests/lumiole_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const L = reg.chars.find((c) => c.id === 'dragon_8_01'); assert.ok(L, '読み込まれる')
assert.equal(L.rotation, 'クロニクル・オブ・デスティニー')
const dm = { id: 'dm', name: 'ダミー', class: 'ニュートラル', rarity: 'gold', stats: { hp: 5000, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
let t = E.createBattle([L], [{ ...dm, stats: { ...dm.stats, atk: 1, hp: 99999 } }, { ...dm, id: 'dm2' }], {})
let used = null, accel = null, accelMax = 0, mm0 = t.mpMax.A
for (let i = 0; i < 60 && !(used && accel); i++) {
  if (t.pending) { t = E.applyAction(t, E.legalActions(t)[0]); continue }
  const me = t.units.find((u) => u.uid === t.active && u.team === 'A')
  if (!me) { t = E.applyAction(t, E.legalActions(t)[0]); continue }
  t.mp.A = Math.max(t.mp.A, 5); const acts = E.legalActions(t)
  const ac = acts.find((x) => x.type === 'accelerate'), tr = acts.find((x) => x.trait === 'active_aoe')
  if (ac && !accel) { const n = t.log.length, m = t.mpMax.A; t = E.applyAction(t, ac); accel = t.log.slice(n).filter((l) => l.includes('アクセラレート_80')).length; accelMax = t.mpMax.A - m; continue }
  if (tr && !used) { t.mp.A = 5; const hp = t.units.filter((u) => u.team === 'B').map((u) => u.hp); const mp = t.mp.A; t = E.applyAction(t, tr); used = { mp: mp - t.mp.A, hit: t.units.filter((u) => u.team === 'B').map((u, k) => hp[k] - u.hp) }; continue }
  t = E.applyAction(t, acts.find((x) => x.type === 'endTurn') || acts[0])
}
console.log(used, accel, 'mpMax +', accelMax)
assert.ok(used, 'アクティブが使える'); assert.ok(accel >= 1 && accelMax >= 1, 'アクセラレートでMP最大値が上がる(シーズン補正の分も混ざる)')
assert.ok(t.log.some((l) => l.includes('特性【アクティブ】(MP2)')), 'MP2のアクティブ'); assert.ok(used.hit.every((x) => x > 300), '400物理(防御0)')
console.log('リュミオール OK')
