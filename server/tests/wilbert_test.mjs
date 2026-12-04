// 嗚咽の聖騎士・ウィルバート: node server/tests/wilbert_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const by = (id) => reg.chars.find((c) => c.id === id); const W = by('bishop_2_01'); assert.ok(W, '登録されている')
assert.equal(W.rotation, 'インフィニティ・エボルヴ')
// ラストワード: 倒れると『聖騎兵』2体
let s = E.createBattle([W, by('nightmare_05')], [by('nightmare_05')], {})
const id = s.units.find((u) => u.team === 'A' && u.name === W.name).uid; s.units.find((u) => u.uid === id).hp = 1
for (let i = 0; i < 40 && s.units.find((u) => u.uid === id).alive; i++) {
  if (s.pending) { s = E.applyAction(s, E.legalActions(s)[0]); continue }
  const a = E.getActiveUnit(s), acts = E.legalActions(s)
  s = E.applyAction(s, (a.team === 'B' && acts.find((x) => x.target === id)) || acts.find((x) => x.type === 'endTurn') || acts[0])
}
const kn = s.units.filter((u) => u.team === 'A' && u.name === '聖騎兵' && u.alive)
console.log('聖騎兵', kn.length, kn.map((u) => `${u.atk}/${u.maxHp}`).join(' '))
assert.equal(kn.length, 2, '聖騎兵が2体')
// クレスト: 進化して、そのあと倒れると、出てくる聖騎兵(守護)が +100/+200 になる
{
  let t = E.createBattle([W, by('nightmare_05')], [by('nightmare_05')], {})
  const wid = t.units.find((u) => u.team === 'A' && u.name === W.name).uid
  for (let i = 0; i < 80 && !t.units.find((u) => u.uid === wid).evolved; i++) {
    if (t.pending) { t = E.applyAction(t, E.legalActions(t)[0]); continue }
    const acts = E.legalActions(t), ev = acts.find((x) => x.type === 'evolve' && E.getActiveUnit(t).uid === wid)
    t = E.applyAction(t, ev || acts.find((x) => x.type === 'endTurn') || acts[0])
  }
  assert.ok(t.units.find((u) => u.uid === wid).evolved, '進化できた')
  assert.ok(t.crests.A.some((c) => c.name === W.name), 'クレストを持つ')
  t.units.find((u) => u.uid === wid).hp = 1
  for (let i = 0; i < 40 && t.units.find((u) => u.uid === wid).alive; i++) {
    if (t.pending) { t = E.applyAction(t, E.legalActions(t)[0]); continue }
    const a2 = E.getActiveUnit(t), acts = E.legalActions(t)
    t = E.applyAction(t, (a2.team === 'B' && acts.find((x) => x.target === wid)) || acts.find((x) => x.type === 'endTurn') || acts[0])
  }
  const k2 = t.units.filter((u) => u.team === 'A' && u.name === '聖騎兵' && u.alive)
  console.log('進化後の聖騎兵', k2.map((u) => `${u.atk}/${u.maxHp}`).join(' '))
  assert.ok(k2.length === 2 && k2.every((u) => u.atk === 200 && u.maxHp === 400), '守護の聖騎兵が +100/+200')
}
console.log('OK')
