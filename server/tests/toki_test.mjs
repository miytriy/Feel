// 傍死のアナテマ・徒姫: node server/tests/toki_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const T = reg.chars.find((c) => c.id === 'nightmare_7_01'); assert.ok(T, '読み込まれる')
const by = (id) => reg.chars.find((c) => c.id === id)
const dm = { id: 'dm', name: 'ダミー', class: 'ニュートラル', rarity: 'gold', stats: { hp: 99999, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
let t = E.createBattle([T, by('nightmare_01'), by('nightmare_02')], [dm], {})
const mine = () => t.units.filter((u) => u.team === 'A' && u.alive && !u.isAmulet)
const n0 = mine().length
let evo = false, atk0 = null
for (let i = 0; i < 200 && !t.winner; i++) {
  if (t.pending) { t = E.applyAction(t, E.legalActions(t)[0]); continue }
  const me = t.units.find((u) => u.uid === t.active && u.team === 'A')
  if (me && me.name === T.name && !evo) {
    t.ep.A = 3; t.round = Math.max(t.round, 10)
    const ev = E.legalActions(t).find((a) => a.type === 'evolve')
    if (ev) { atk0 = Object.fromEntries(mine().map((u) => [u.uid, [u.atk, u.maxHp]])); t = E.applyAction(t, ev); evo = true; break }
  }
  const acts = E.legalActions(t); t = E.applyAction(t, acts.find((x) => x.type === 'endTurn') || acts[0])
}
const log = t.log.join('\n')
console.log('units', n0, '->', mine().length, mine().map((u) => u.name + (u.keywords.includes('rush') ? '(突進)' : '')).join(', '))
assert.ok(/ファンファーレ/.test(log), 'ファンファーレが働いた')
assert.equal(t.units.filter((u) => u.team === 'A' && u.field === 'summon').length, 2, 'ナイトメアが2種類(2体)召喚された')
assert.ok(t.units.filter((u) => u.team === 'A' && u.field === 'summon' && u.keywords.includes('rush')).length === 2, '出てきたナイトメアは【突進】を持つ')
assert.ok(evo, '進化した')
for (const u of mine()) if (u.name !== T.name && atk0[u.uid]) { assert.equal(u.atk - atk0[u.uid][0] >= 200, true, '攻撃力+200'); assert.equal(u.maxHp - atk0[u.uid][1], 200, '体力+200') }
console.log('徒姫 OK')
