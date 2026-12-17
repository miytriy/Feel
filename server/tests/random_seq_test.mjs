// ランダムなダメージの「区切り」: node server/tests/random_seq_test.mjs
// 「ランダム1体にダメージ」を何回も書いたもの(サンダルフォンなど)は、1回ずつ区切る印(seq)が付く。「ランダムN体に」と1つの効果で書いたものは、付かない(同時に流す)
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const mkDef = (id, effects, spd = 50) => ({ id, name: id, class: 'ニュートラル', rarity: 'gold', stats: { hp: 99999, atk: 100, def: 0, spd }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [{ trigger: 'fanfare', desc: 'テスト', effects }] })
const foes = () => ['敵1', '敵2', '敵3', '敵4', '敵5'].map((n, i) => mkDef(n, [], 10 + i))
const run = (effects) => {
  const t = E.createBattle([mkDef('味方', effects, 90)], foes(), {})
  t.events = []
  E.fireTrigger(t, 'fanfare', t.units.find((u) => u.team === 'A' && u.name === '味方'), {})
  return t.events.filter((e) => e.type === 'damage')
}
const hit = { type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'physical', target: 'enemyFollowerRandom' }
// ① 「ランダム1体にダメージ」を5回並べた → 5回とも seq
let ev = run([hit, hit, hit, hit, hit]); assert.equal(ev.length, 5); assert.ok(ev.every((e) => e.seq), '5回とも区切る')
// ② 「N回行う」(repeat) → seq
ev = run([{ ...hit, repeat: 3 }]); assert.equal(ev.length, 3); assert.ok(ev.every((e) => e.seq), 'repeat も区切る')
// ③ 「ランダム3体に」(count: 3) → 3体に当たるが、seq は付かない(同時)
ev = run([{ ...hit, count: 3 }]); assert.equal(ev.length, 3); assert.ok(ev.every((e) => !e.seq), 'ランダムN体は区切らない')
// ④ 全体攻撃 → seq なし
ev = run([{ ...hit, target: 'enemyFollowers' }]); assert.ok(ev.length >= 2 && ev.every((e) => !e.seq), '全体は区切らない')
console.log('OK')
