// ヴィクトリア: node server/tests/victoria_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const src = (await import('../../web/src/battle/characters/nemesis/1/tokens/nemesis_token_03.js')).default
const dummy = reg.chars.find((c) => c.id === 'nightmare_05')
let t = E.createBattle([dummy], [dummy], {})
const me = t.units.find((u) => u.team === 'A' && !u.isAmulet)
assert.ok(src.passives.includes('rush'))
console.log('ok 定義読み込み', me.name, src.stats)
const AI = await import('../../web/src/battle/ai.js')
const summoners = reg.chars.filter((c) => (c.passives || []).some((p) => p.trigger === 'fanfare' && (p.effects || []).some((e) => e.type === 'summon')))
let fired = 0, runs = 0
for (const sm of summoners.slice(0, 25)) {
  try {
    let s = E.createBattle([src], [sm], {}); runs++
    for (let i = 0; i < 300 && !s.winner; i++) s = E.applyAction(s, s.pending ? E.legalActions(s)[0] : AI.chooseAction(s, 2))
    fired += s.log.filter((l) => l.includes('ヴィクトリアの【攻撃時】')).length
  } catch (e) { console.log('skip', sm.id, e.message.slice(0, 60)) }
}
console.log('runs', runs, 'fired', fired)
