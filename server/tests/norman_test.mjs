// アダマントアルケミスト・ノーマン: node server/tests/norman_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const by = (id) => reg.chars.find((c) => c.id === id); assert.ok(by('witch_2_01'), '登録されている')
assert.equal(by('witch_2_01').rotation, 'インフィニティ・エボルヴ')
const start = (first) => E.createBattle([by(first), by('witch_2_01')], [by('nightmare_05')], {})
{ let s = start('nightmare_05') // 土の印なし → モードの選択は出ない
  for (let i = 0; i < 12; i++) { assert.ok(!(s.pending && s.pending.modes), '土の印が足りないと働かない'); s = s.pending ? E.applyAction(s, E.legalActions(s)[0]) : E.applyAction(s, { type: 'endTurn' }) }
  assert.ok(!s.units.some((u) => u.name === 'ガーディアンゴーレム' && u.team === 'A')) }
for (const mode of [0, 1, 2]) { // witch_03 が土の印を1つ出す → ノーマンのファンファーレでモード選択
  let s = start('witch_03'); assert.ok(s.pending && s.pending.modes && s.pending.modes.length === 3, 'モードの選択が出る')
  assert.equal(s.earth.A, 1, '土の印2のうち、1だけ消費(選ぶ前に払い済み)')
  const hurt = s.units.find((u) => u.team === 'A' && u.name !== 'アダマントアルケミスト・ノーマン' && !u.isAmulet && u.field === 'main'); hurt.hp = 50
  s = E.applyAction(s, E.legalActions(s)[mode])
  assert.equal(s.earth.A, 1, '土の印を二重に消費しない')
  if (mode === 0) { const g = s.units.find((u) => u.alive && u.team === 'A' && u.name === 'ガーディアンゴーレム'); assert.ok(g && g.keywords.includes('barrier') && g.barrier > 0, 'ゴーレムがバリア付きで出る') }
  if (mode === 2) { const h = s.units.find((u) => u.uid === hurt.uid); assert.ok(h.hp >= 50 + 400 || h.hp === h.maxHp, '400ヒール') }
  console.log('mode', mode, 'ok')
}
console.log('OK')
