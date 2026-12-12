// スペルのダメージはプレイヤーの能力: ユニットの与ダメ増減・クリティカル・潜伏・撃破の記録は関係しない
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const base = { class: 'ニュートラル', rarity: 'gold', skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
const me = { ...base, id: 'me', name: '使い手', stats: { hp: 9999, atk: 999, def: 0, spd: 99, critRate: 100, critDmg: 300 } }
const foe = { ...base, class: 'ドラゴン', id: 'foe', name: '標的', stats: { hp: 9999, atk: 1, def: 0, spd: 1 } }
let t = E.createBattle([me], [foe], {})
const hp0 = t.units.find((x) => x.team === 'B').hp
const u = t.units.find((x) => x.team === 'A'); u.stealth = true; u.dmgUp = 100; u.physUp = 100
t.active = u.uid; t.mp.A = 9
const spell = { slot: 'sp0', id: 'x', name: '確定テスト', cost: 0, baseDesc: '', desc: '', baseEffects: [], effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 500, dmgType: 'physical', target: 'enemyFollowerOne', choose: false }], log: '', used: false }
t.spells.A = [spell]
t = E.applyAction(t, E.legalActions(t).find((a) => a.type === 'spell'))
if (t.pending) t = E.applyAction(t, E.legalActions(t)[0])
const f = t.units.find((x) => x.team === 'B')
const lost = hp0 - f.hp
console.log('lost', lost, 'stealth', t.units.find((x) => x.team === 'A').stealth, t.log.slice(-2))
assert.equal(lost, 500, 'クリティカル・与ダメ増減が乗らない(防御0の物理500)')
assert.equal(t.units.find((x) => x.team === 'A').stealth, true, 'スペルのダメージで潜伏は解けない')
assert.ok(t.log.some((l) => l.startsWith('スペルで標的に500ダメージ')), '「スペルで」と書く')
console.log('スペルダメージ OK')
