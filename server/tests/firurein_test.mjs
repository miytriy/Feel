// 銀氷の竜少女・フィルレイン: node server/tests/firurein_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const by = (id) => reg.chars.find((c) => c.id === id); const F = by('dragon_2_01'); assert.ok(F, '登録されている')
assert.equal(F.rotation, 'インフィニティ・エボルヴ')
const hasBreath = (s) => s.spells.A.some((x) => x.id === 'dragon_spell_token_01')
// ファンファーレは、最初の自分のターン開始時(MP最大値が小さい序盤)に働くので、【覚醒】の条件だけ外した写しで、効果そのものを確かめる
const noCond = { ...F, passives: F.passives.map((p) => (p.trigger === 'fanfare' ? { ...p, condition: undefined } : p)) }
let s = E.createBattle([noCond, by('nightmare_05')], [by('nightmare_05')], {})
assert.ok(hasBreath(s), '効果: 『銀氷の吐息』が自分のスペルに加わる')
assert.equal(s.spells.A.filter((x) => x.id === 'dragon_spell_token_01').length, 1, '1つだけ')
s = E.createBattle([F, by('nightmare_05')], [by('nightmare_05')], {})
assert.ok(!hasBreath(s), '覚醒でない序盤は加わらない')
const fan = F.passives.find((p) => p.trigger === 'fanfare'); assert.deepEqual(fan.condition, { awaken: true })
assert.ok(F.passives.includes('finisher'))
console.log('OK')
