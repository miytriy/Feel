// 絶大の顕現・マゼルベイン: node server/tests/mazelbane_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const m = reg.chars.find((c) => c.id === 'neutral_3_02'); assert.ok(m, '登録されている')
assert.equal(m.rotation, '絶傑の継承者')
const pool = reg.chars.filter((c) => c.rotation === '絶傑の継承者' && !c.token && !c.amulet).map((c) => c.name)
const fodder = reg.chars.filter((c) => c.rotation !== '絶傑の継承者' && !c.amulet && !c.token).slice(0, 2)
let s = E.createBattle([m, ...fodder], [reg.chars.find((c) => c.id === 'nightmare_05')], {})
for (let i = 0; i < 30 && !s.units.some((u) => u.team === 'A' && u.name === m.name && u.alive); i++) s = s.pending ? E.applyAction(s, E.legalActions(s)[0]) : s
const me = s.units.find((u) => u.team === 'A' && u.name === m.name); assert.ok(me && me.alive, '場に出ている')
// クレストを直接持たせて、効果を確かめる(進化時でも同じ)
const crest = m.passives.find((p) => p.trigger === 'onEvolve').effects[0].crest
assert.ok(crest.passives[0].everyTurns === 3)
const ally = () => s.units.filter((u) => u.team === 'A' && u.alive && u.name !== m.name)
// エンジンの effect を直接走らせる: ターン終了のクレスト → テスト用に fireCrests 相当を applyAction の endTurn で回す
s.crests.A.push({ ...JSON.parse(JSON.stringify(crest)), countdown: null, sourceUid: me.uid, team: 'A', ownerSpd: me.spd, slot: null })
const before = ally().map((u) => u.uid)
let fired = 0, tries = 0
while (!s.winner && tries++ < 200 && fired < 1) {
  const had = s.log.length
  s = s.pending ? E.applyAction(s, E.legalActions(s)[0]) : E.applyAction(s, E.legalActions(s).find((a) => a.type === 'endTurn') || E.legalActions(s)[0])
  if (s.log.slice(had).some((l) => l.includes('クレスト【絶大の顕現・マゼルベイン】が働いた'))) { fired++; console.log(s.log.slice(had).join(' | ')) }
}
console.log('fired', fired, 'ally now:', ally().map((u) => u.name).join(','), '/ pool:', pool.join(','))
assert.ok(fired >= 1, 'クレストが働いた')
assert.equal(ally().length, before.length, '破壊した数だけ配置された')
assert.ok(ally().every((u) => pool.includes(u.name) && !before.includes(u.uid)), '配置されたのは絶傑のキャラで、元の味方は破壊された')
assert.ok(s.units.find((u) => u.uid === me.uid).alive, 'マゼルベイン自身は残る')
console.log('OK')
