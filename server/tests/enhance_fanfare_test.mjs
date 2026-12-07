// ファンファーレと同時のエンハンス: node server/tests/enhance_fanfare_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const noel0 = reg.chars.find((c) => c.id === 'royal_6_06'); assert.ok(noel0)
// MPは1ラウンド目から少ないので、エンハンスのコストを 1 / 2 にした写しで確かめる
const mkNoel = (c1, c2) => ({ ...noel0, traits: noel0.traits.map((t, i) => ({ ...t, cost: i ? c2 : c1 })) })
let noel = noel0
const fast = { ...reg.chars.find((c) => c.id === 'witch_09'), id: 'fast_x', name: 'fast_x', stats: { ...reg.chars.find((c) => c.id === 'witch_09').stats, spd: 300 } }
const foe = { ...reg.chars.find((c) => c.id === 'nightmare_05'), stats: { ...reg.chars.find((c) => c.id === 'nightmare_05').stats, hp: 99999 } }
for (const [c1, c2] of [[50, 60], [1, 60], [1, 2]]) {
  noel = mkNoel(c1, c2); const mp = `${c1}/${c2}`
  let s = E.createBattle([fast, noel], [foe], {}); s.rec = true; s.events = []
  for (let i = 0; i < 40 && !s.units.some((u) => u.team === 'A' && u.name === noel.name && u.hasActed !== false && s.active === u.uid); i++) {
    s = E.applyAction(s, s.pending ? E.legalActions(s)[0] : { type: 'endTurn' })
    if (s.units.find((u) => u.name === noel.name)?.hasActed || s.units.find((u) => u.name === noel.name)?.acts > 0) break
  }
  const soldiers = s.units.filter((u) => u.team === 'A' && u.name === '勇烈の兵士')
  const ab = (s.events || []).filter((e) => e.type === 'ability' && e.owner === noel.name && e.kind === 'ファンファーレ')
  console.log('mp', mp, 'soldiers', soldiers.length, 'kw', soldiers.map((u) => u.keywords.join('/')).join(' | '), 'mpLeft', s.mp.A, '\n  log:', ab.map((e) => e.log).join(' // '))
}
