// DPTテスト場の「開始時の状態」: node server/tests/dpt_start_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
import { applyStart, hasStart, measureDpt, makeDummy } from '../../web/src/dpt.js'
const reg = await loadRegistry(); const E = reg.engine
const S = reg.chars.find((c) => c.id === 'neutral_4_01')
const nm = reg.chars.filter((c) => c.class === 'ニュートラル' && !c.amulet && !c.token && c.stats && c.id !== S.id).slice(0, 2)
const dm = { id: 'dm', name: 'ダミー', class: 'ニュートラル', rarity: 'gold', stats: { hp: 99999, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
assert.equal(hasStart({}), false); assert.equal(hasStart({ gauge: '' }), false); assert.equal(hasStart({ gauge: 15 }), true)

// 1) 値が、そのまま状態に入る(奥義ゲージ = ラウンド + 特性の回数)
let t = E.createBattle(nm, [dm], {})
applyStart(t, { round: 4, gauge: 15, mp: 7, ep: 3, graveyard: 12, faith: 9, evolve: 6 })
assert.equal(t.round, 4); assert.equal(E.gaugeOf(t, 'A'), 15, '奥義ゲージ15')
assert.equal(t.mp.A, 7); assert.ok(t.mpMax.A >= 7); assert.equal(t.ep.A, 3); assert.equal(t.graveyard.A, 12); assert.equal(t.faith.A, 9); assert.equal(t.evolveCount.A, 6)
assert.equal(t.mp.B === 7, false, '相手には入らない')
// 2) 空欄は触らない / 範囲の外は丸める
t = E.createBattle(nm, [dm], {}); const mp0 = t.mp.A
applyStart(t, { gauge: '', mp: '', graveyard: 500 }); assert.equal(t.mp.A, mp0); assert.equal(t.graveyard.A, 99)
// 3) hold のときは、開始ラウンドを動かさない
t = E.createBattle(nm, [dm], {}); t.round = 8; applyStart(t, { round: 2, gauge: 20 }, 'A', { hold: true }); assert.equal(t.round, 8); assert.equal(E.gaugeOf(t, 'A'), 20)
// 4) 測定: 開始時の奥義ゲージ15 なら、サンダルフォンの【解放奥義】のファンファーレが働く(ゲージ0のままなら働かない)
const run = (start) => measureDpt({ team: [S, ...nm], pool: [], catalog: [], artifactCatalog: [], start: { evolve: 6, ...start }, enemies: [{ ...dm, stats: { ...dm.stats, hp: 99999 } }], rounds: 6, level: 3 })
const withG = await run({ gauge: 15, hold: true }), without = await run({ gauge: 1, hold: true })
console.log('DPT gauge15', Math.round(withG.total), 'gauge1', Math.round(without.total))
assert.ok(withG.total > without.total, 'ゲージが高いと、解放奥義で与えるダメージが増える')
console.log('OK')
