// 万術の咎人・セフィー: node server/tests/sephie_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const by = (id) => reg.chars.find((c) => c.id === id); assert.ok(by('witch_9_03'), '登録されている')
let s = E.createBattle([by('witch_9_03'), by('witch_09')], [by('witch_09')], {})
const js = () => s.units.filter((u) => u.alive && u.team === 'A' && u.name === '没入の実験体')
for (let i = 0; i < 40 && !(E.getActiveUnit(s)?.team === 'A' && E.getActiveUnit(s).name === '万術の咎人・セフィー'); i++) s = s.pending ? E.applyAction(s, E.legalActions(s)[0]) : E.applyAction(s, { type: 'endTurn' })
for (let i = 0; i < 10 && s.pending; i++) s = E.applyAction(s, E.legalActions(s)[0])
assert.equal(js().length, 2, 'ファンファーレで2体')
assert.ok(js().every((u) => !u.keywords.includes('dash')), '進化前は疾走なし')
const cr = by('witch_9_03').passives.find((p) => p.trigger === 'onEvolve').effects[0].crest
assert.equal(cr.passives[0].enterName, '没入の実験体'); assert.ok(cr.passives[0].oncePerTurn, 'クレスト: 1ターン1回')
console.log('OK')
