// マインドアーツ・カルラ: node server/tests/karla_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const c = reg.chars.find((x) => x.id === 'nemesis_2_02'); assert.ok(c); assert.equal(c.rotation, 'インフィニティ・エボルヴ')
const mkU = (id, cost, extra = {}) => ({ id, name: id, class: 'ネメシス', rarity: 'bronze', cost, stats: { hp: 200, atk: 100, def: 50, spd: 30 }, tags: [], skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [], ...extra })
const foe = reg.chars.find((x) => x.id === 'nightmare_05')
const arts = [mkU('art_cheap', 3), mkU('art_big', 6), mkU('art_amu', 2, { amulet: true })]
let s = E.createBattle([c], [foe], { artifacts: { A: arts, B: [] } })
assert.ok(s.pending && s.pending.modes, '選択が出る')
const names = s.pending.modes.map((m) => m.name).join()
console.log(names)
assert.ok(names.includes('art_cheap') && !names.includes('art_big') && !names.includes('art_amu') && !names.includes('[場]'), 'コスト5以下のフォロワーの手持ちだけ')
s = E.applyAction(s, E.legalActions(s)[0])
assert.ok(s.units.some((u) => u.team === 'A' && u.name === 'art_cheap'), 'コピーが召喚される')
console.log('OK')
