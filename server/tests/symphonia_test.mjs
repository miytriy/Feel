// シンフォニアハート・ツヴァイ: node server/tests/symphonia_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const c = reg.chars.find((x) => x.id === 'nemesis_2_01'); assert.ok(c); assert.equal(c.rotation, 'インフィニティ・エボルヴ')
const foe = { ...reg.chars.find((x) => x.id === 'nightmare_05'), }
foe.stats = { ...foe.stats, hp: 99999 }
let s = E.createBattle([c], [foe], {})
const v = s.units.find((u) => u.team === 'A' && u.name === 'ヴィクトリア')
assert.ok(v, 'ヴィクトリアが召喚される'); assert.ok(v.keywords.includes('guard'), '人形なので守護を持つ'); assert.ok(v.keywords.includes('rush'))
const AI = await import('../../web/src/battle/ai.js')
for (let i = 0; i < 600 && !s.winner; i++) {
  const me = s.units.find((u) => u.team === 'A' && u.name === c.name && u.alive && u.uid === s.active)
  if (me) { s.ep.A = 3; s.round = Math.max(s.round, 10) }
  const ev = me && !s.pending && E.legalActions(s).find((a) => a.type === 'evolve')
  if (ev) { s = E.applyAction(s, ev); const p = s.units.find((u) => u.team === 'A' && u.name === '改良型・操り人形'); assert.ok(p && p.keywords.includes('guard'), '操り人形も守護'); console.log('OK 進化'); break }
  s = E.applyAction(s, s.pending ? E.legalActions(s)[0] : AI.chooseAction(s, 2))
}
