// 行動レート: node server/tests/action_rate_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const base = reg.chars.find((c) => c.id === 'nightmare_05')
const mk = (n, spd = 60) => Array.from({ length: n }, () => ({ ...base, stats: { ...base.stats, spd, atk: 50, def: 50, hp: 1000 } }))
const s = E.createBattle(mk(4), mk(1), {})
for (const u of s.units) { u.acts = 0; u.hp = u.maxHp } // 最初の自動の番で動いた分・HP消費をそろえる
const A = (i) => s.units.find((u) => u.uid === `A${i}`)
const rate = (u) => E.actionRate(s, u)
// 編成配置 +10/+8/+5/+3 と 入場順 +10/+8/+5/+3(最初は同じ並び)
assert.deepEqual([0, 1, 2, 3].map((i) => rate(A(i))), [120, 116, 110, 106])
// 減少HP: 10%減るごとに+10%(35%減 → +30)
A(3).hp = Math.round(A(3).maxHp * 0.65) + 1; assert.equal(rate(A(3)), 106 + 30) // 35%弱減った → +30
A(3).hp = A(3).maxHp
// 高ステータス: 攻撃力と防御力の高いほうが100ごとに-3%
A(3).atk = 450; assert.equal(rate(A(3)), 106 - 12); A(3).atk = 50
// 行動後: ターンが終わるたびに-15%
A(0).acts = 2; assert.equal(rate(A(0)), 120 - 30); A(0).acts = 0
// 入場順: 場にいる味方の中での順(先に出たユニットが倒れると、繰り上がる)
A(0).alive = false; assert.equal(rate(A(1)), 100 + 8 + 10); A(0).alive = true
// 行動順への反映: 行動値も基礎速度も同じなら、レートの高いほうが先(アクションバーの並びと同じ規則)
{
  const t = E.createBattle(mk(2), mk(1, 1), {})
  for (const u of t.units) { u.acts = 0; u.hp = u.maxHp; u.curAV = 100 }
  t.units.find((u) => u.uid === 'B0').curAV = 1e6
  const a0 = t.units.find((u) => u.uid === 'A0'), a1 = t.units.find((u) => u.uid === 'A1')
  assert.ok(E.actionRate(t, a0) > E.actionRate(t, a1)) // 左のほうが先
  a1.hp = Math.round(a1.maxHp * 0.5) // 右のユニットが半分に減ると、+50%で、左を上回る
  assert.ok(E.actionRate(t, a1) > E.actionRate(t, a0))
}
console.log('action_rate OK')
