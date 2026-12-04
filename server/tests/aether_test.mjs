// 天の守護神・アイテール: node server/tests/aether_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const by = (id) => reg.chars.find((c) => c.id === id); const A = by('bishop_2_02'); assert.ok(A, '登録されている')
assert.equal(A.rotation, 'インフィニティ・エボルヴ')
const N = 'ミッドナイトヴァンパイア・エラル'
const names = (s) => s.units.filter((u) => u.team === 'A' && u.alive && !u.isAmulet).map((u) => u.name)
// 速度70以上のエラル(71)がいる → アイテールの最初のターン(ファンファーレ)で、同名のコピーが出る
let s = E.createBattle([by('nightmare_05'), A], [by('nightmare_05')], {})
for (let i = 0; i < 12 && !s.log.some((l) => l.includes('天の守護神・アイテールは様子を見ている')); i++) s = s.pending ? E.applyAction(s, E.legalActions(s)[0]) : E.applyAction(s, { type: 'endTurn' })
console.log(names(s).join(','))
assert.ok(names(s).filter((n) => n === N).length >= 2, '速度70以上のフォロワーのコピーが出る')
assert.ok(!names(s).some((n, i, a) => n === '天の守護神・アイテール' && a.indexOf(n) !== i), '自分自身のコピーは出ない')
// 進化時: 他のフォロワーが+0/+200 と【オーラ】
for (let i = 0; i < 80 && !s.units.find((u) => u.team === 'A' && u.name === A.name).evolved; i++) {
  if (s.pending) { s = E.applyAction(s, E.legalActions(s)[0]); continue }
  const acts = E.legalActions(s), ev = acts.find((x) => x.type === 'evolve' && E.getActiveUnit(s).name === A.name)
  s = E.applyAction(s, ev || acts.find((x) => x.type === 'endTurn') || acts[0])
}
const others = s.units.filter((u) => u.team === 'A' && u.alive && !u.isAmulet && u.name !== A.name)
assert.ok(others.length && others.every((u) => u.keywords.includes('aura')), '他のフォロワーが【オーラ】を持つ')
console.log('OK')
