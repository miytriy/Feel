// 没入の実験体・心酔の研究者: node server/tests/jikken_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const by = (id) => reg.chars.find((c) => c.id === id); assert.ok(by('witch_9_01') && by('witch_9_02'), '登録されている')
assert.equal(by('witch_9_02').rotation, 'アズヴォルト・レヴナント')
let st = E.createBattle([by('witch_9_02'), by('witch_09')], [by('witch_09')], {})
for (let i = 0; i < 40; i++) {
  const a = E.getActiveUnit(st); if (!a) break
  if (st.pending) { st = E.applyAction(st, E.legalActions(st)[0]); continue }
  if (a.team === 'A' && a.name === '心酔の研究者') break
  st = E.applyAction(st, { type: 'endTurn' })
}
for (let i = 0; i < 10 && st.pending; i++) st = E.applyAction(st, E.legalActions(st)[0])
const js = () => st.units.filter((u) => u.alive && u.team === 'A' && u.name === '没入の実験体')
console.log('召喚された実験体:', js().length, 'entered:', JSON.stringify(st.entered.A))
assert.equal(js().length, 2, 'ファンファーレで2体')
assert.equal(st.entered.A['没入の実験体'], 2)
assert.ok(js().every((u) => u.keywords.includes('rush')), '突進を持つ')
st.mp.A = 10
const t = E.legalActions(st).find((a) => a.type === 'trait' && /エンハンス/.test(JSON.stringify(a)) || a.trait === 'enhance_8'); assert.ok(t, 'エンハンス_8が出る')
st = E.applyAction(st, t); for (let i = 0; i < 5 && st.pending; i++) st = E.applyAction(st, E.legalActions(st)[0])
console.log('エンハンス後:', js().length, js().map((u) => u.keywords.join('/')).join(' | '))
assert.equal(st.entered.A['没入の実験体'], 5, '場に出た数が5')
assert.ok(js().filter((u) => u.keywords.includes('guard')).length >= 3, '3体が守護')
// 5体目以降: 他に5体以上出たあとの実験体はファンファーレで強くなる(条件の単体確認)
const cond = by('witch_9_01').passives.find((p) => p.trigger === 'fanfare').condition
assert.deepEqual(cond, { enteredOthers: { name: '没入の実験体', atLeast: 5 } })
console.log('OK')
// 他に5体以上出たあとに出た実験体は、ファンファーレ(自分の最初のターン開始時)で+300/+300
{
  let s = E.createBattle([by('witch_9_02'), by('witch_09')], [by('witch_09')], {})
  for (let i = 0; i < 40 && !(E.getActiveUnit(s)?.team === 'A' && E.getActiveUnit(s).name === '心酔の研究者'); i++) s = s.pending ? E.applyAction(s, E.legalActions(s)[0]) : E.applyAction(s, { type: 'endTurn' })
  for (let i = 0; i < 10 && s.pending; i++) s = E.applyAction(s, E.legalActions(s)[0])
  const before = s.units.filter((u) => u.alive && u.team === 'A' && u.name === '没入の実験体').map((u) => u.atk)
  console.log('通常(他に出た数 <5):', before.join(','))
  assert.ok(before.every((a) => a === 200), '5体未満なら強くならない')
}
{
  let s = E.createBattle([by('witch_9_02'), by('witch_09')], [by('witch_09')], {})
  s.entered.A['没入の実験体'] = 4 // すでに4体出ている → 2体出ると、それぞれ「他に5体」
  for (let i = 0; i < 60; i++) {
    if (s.pending) { s = E.applyAction(s, E.legalActions(s)[0]); continue }
    const js = s.units.filter((u) => u.alive && u.team === 'A' && u.name === '没入の実験体')
    if (js.length && js.every((u) => u.atk > 200)) break
    s = E.applyAction(s, { type: 'endTurn' })
  }
  const atks = s.units.filter((u) => u.alive && u.team === 'A' && u.name === '没入の実験体').map((u) => `${u.atk}/${u.maxHp}`)
  console.log('既に4体出ている場合:', atks.join(' '))
  assert.ok(atks.length === 2 && atks.every((a) => a === '500/500'), '他に5体以上なら +300/+300')
}
