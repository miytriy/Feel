// 香風の変貌・ヒエン: node server/tests/hien_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const H = reg.chars.find((c) => c.id === 'elf_9_01'); assert.ok(H, '読み込まれる')
const dm = { id: 'dm', name: 'ダミー', class: 'ニュートラル', rarity: 'gold', stats: { hp: 99999, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
const tr = { ...dm, id: 'tr', name: '特性持ち', traits: [{ id: 'nop', name: '気合', cost: 0, target: 'self', desc: '', effects: [{ type: 'mp', amount: 0 }] }] }
let t = E.createBattle([tr, H], [dm], {}); t.round = 10
const hien = () => t.units.find((u) => u.team === 'A' && u.name === H.name && u.alive)
const spd0 = hien().spd
// 味方が特性を発動 → 速度+10
t.active = t.units.find((u) => u.name === '特性持ち').uid; t.mp.A = 9
const act = E.legalActions(t).find((a) => a.type === 'trait'); assert.ok(act, '特性が使える')
t = E.applyAction(t, act)
console.log('spd', spd0, '->', hien().spd)
assert.equal(hien().spd, spd0 + 10, '速度+10')
// ラストワード: 倒れると同じキャラが召喚される
const h = hien(); h.hp = 0; h.alive = false
t.active = t.units.find((u) => u.name === '特性持ち').uid
t.spells.A = [{ slot: 'sp0', id: 'x', name: 'テスト', cost: 0, baseDesc: '', desc: '', baseEffects: [], effects: [{ type: 'mp', amount: 0 }], log: '', used: false }]
t = E.applyAction(t, E.legalActions(t).find((a) => a.type === 'spell'))
const alive = t.units.filter((u) => u.team === 'A' && u.name === H.name && u.alive)
console.log('ヒエン', alive.length)
assert.equal(alive.length, 1, 'ラストワードで1体召喚')
assert.equal(alive[0].hp, H.stats.hp, '倒れた体力0を引き継がず、元の体力で召喚される')
console.log('ヒエン OK')
