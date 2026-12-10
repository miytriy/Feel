// 能力のダメージ数値が、スキルレベルの倍率(Lv1=70% … Lv10=100%)で変わる: node server/tests/ability_rate_test.mjs
import assert from 'node:assert/strict'
let seed = 12345; Math.random = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296) // AIの選びを、毎回同じにする
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const K = reg.chars.find((c) => c.id === 'dragon_7_01') // ファンファーレ: 相手のフォロワーすべてに450物理ダメージ
const foe = reg.chars.find((c) => c.id === 'nightmare_09')
const dmgAt = (skillLv) => {
  const kk = { ...K, growth: { lv: 50, promo: 4, skillLv } }
  const t = E.createBattle([kk], [{ ...foe, stats: { ...foe.stats, hp: 99999, def: 0 } }], { seed: 1 })
  const u = t.units.find((x) => x.team === 'A')
  assert.equal(u.abilityRate, skillLv === 1 ? 0.7 : 1, `倍率 Lv${skillLv}`)
  const desc = u.passiveObjs.map((p) => p.desc).join('')
  const r = { desc, hp0: t.units.find((x) => x.team === 'B').hp }
  return { t, r }
}
const a = dmgAt(1), b = dmgAt(10)
assert.ok(a.r.desc.includes('315物理ダメージ'), `説明の数字が Lv1 で315: ${a.r.desc}`)
assert.ok(b.r.desc.includes('450物理ダメージ'), '説明の数字が Lv10 で450')
console.log('desc Lv1:', a.r.desc.slice(0, 60))
console.log('ability_rate OK')
// 実際に入るダメージ: スキルの攻撃を0にして、ファンファーレの450だけが入る状態で、相手のHPの減りを比べる(防御0・Lv1 は Lv10 の70%)
const AI = await import('../../web/src/battle/ai.js')
const hitAt = (skillLv) => {
  let t = E.createBattle([{ ...K, evolvable: false, skill: { ...K.skill, mult: 0 }, growth: { lv: 50, promo: 4, skillLv } }], [{ ...foe, passives: [], traits: [], stats: { ...foe.stats, hp: 99999, def: 0, atk: 1 } }], { seed: 1 })
  const lost = () => { const g = t.units.find((x) => x.team === 'B'); return g.maxHp - g.hp }
  for (let i = 0; i < 12 && !lost(); i++) t = E.applyAction(t, t.pending ? E.legalActions(t)[0] : AI.chooseAction(t, 1)) // 最初のダメージで止める(ファンファーレの1回ぶん)
  const f = t.units.find((x) => x.team === 'B'); return f.maxHp - f.hp
}
const d1 = hitAt(1), d10 = hitAt(10)
console.log('damage Lv1', d1, 'Lv10', d10)
assert.ok(d10 > 0 && Math.abs(d1 / d10 - 0.7) < 0.03, `Lv1 は Lv10 の70%: ${d1}/${d10}`)
console.log('ability_rate damage OK')
