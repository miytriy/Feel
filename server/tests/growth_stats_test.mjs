import assert from 'node:assert/strict'
import { statRate, speedRate, skillRate, growthOf } from '../../web/src/growth.js'

import { loadRegistry } from '../pvp/registry.js'
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`)
near(statRate(1), 0.2); near(statRate(50), 1); near(statRate(90), 1); near(statRate(25.5 | 0), 0.2 + 0.8 * 24 / 49)
near(speedRate(0), 0.5); near(speedRate(4), 1); near(speedRate(8), 1); near(speedRate(2), 0.75)
const exp = [70, 72, 74, 77, 80, 83, 87, 91, 95, 100]
exp.forEach((p, i) => near(skillRate(i + 1), p / 100))
near(skillRate(undefined), 1)
const reg = await loadRegistry(); const E = reg.engine
const def = reg.chars.find((c) => c.skill?.mult && c.stats?.hp && !c.token)
const mk = (growth) => E.createBattle([growth ? { ...def, growth } : def], [def]).units.find((u) => u.team === 'A' && u.field === 'main')
const full = mk(null)
const lv1 = mk({ lv: 1, promo: 0, skillLv: 1 })
assert.equal(lv1.maxHp, Math.round(def.stats.hp * 0.2)); assert.equal(lv1.base.atk, Math.round(def.stats.atk * 0.2)); assert.equal(lv1.base.def, Math.round(def.stats.def * 0.2)); assert.ok(lv1.atk < full.atk && lv1.def < full.def)
near(lv1.spd, Math.round(def.stats.spd * 0.5 * 100) / 100); near(lv1.skill.mult, def.skill.mult * 0.7)
const max = mk({ lv: 50, promo: 4, skillLv: 10 })
assert.equal(max.maxHp, full.maxHp); assert.equal(max.spd, full.spd); near(max.skill.mult, full.skill.mult)
assert.deepEqual(growthOf({ lv: { x: 30 }, promo: { x: 2 } }, 'x'), { lv: 30, promo: 2, skillLv: 1 })
assert.deepEqual(growthOf({ skillLv: { x: 7 } }, 'x'), { lv: 1, promo: 0, skillLv: 7 })
console.log('growth_stats OK')
{ // 相手のレベル(推奨レベル)
  const { recLevelOf, growthAtLevel, growStats } = await import('../../web/src/growth.js')
  assert.deepEqual([1, 2, 3, 4, 5].map(recLevelOf), [1, 10, 20, 30, 40]); assert.equal(recLevelOf(9), 40)
  assert.deepEqual(growthAtLevel(10), { lv: 10, promo: 0, skillLv: 2 }); assert.deepEqual(growthAtLevel(35), { lv: 35, promo: 3, skillLv: 8 }); assert.deepEqual(growthAtLevel(50), { lv: 50, promo: 4, skillLv: 10 })
  assert.deepEqual(growStats({ hp: 1000, atk: 100, def: 50, spd: 100 }, { lv: 1, promo: 0 }), { hp: 200, atk: 20, def: 10, spd: 50 })
  console.log('rec OK')
}
