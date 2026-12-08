// 侮蔑の継承者・アジュラフリート: node server/tests/azhuraflit_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const g = reg.chars.find((c) => c.id === 'dragon_3_02'); assert.ok(g, '登録されている')
const AI = await import('../../web/src/battle/ai.js')
let fan = 0, surv = 0, nod = 0
for (let k = 0; k < 40; k++) {
  const foes = reg.chars.filter((c) => c.id !== g.id).sort(() => Math.random() - 0.5).slice(0, 2)
  let t; try { t = E.createBattle([g], foes, {}) } catch { continue }
  for (let i = 0; i < 400 && !t.winner; i++) t = E.applyAction(t, t.pending ? E.legalActions(t)[0] : AI.chooseAction(t, 2))
  fan += t.log.filter((l) => l.includes('アジュラフリートの【ファンファーレ】')).length
  surv += t.log.filter((l) => l.includes('アジュラフリートの【常時】')).length
  nod += t.log.filter((l) => l.includes('ダメージを受けない')).length
}
console.log('fanfare', fan, 'survive', surv, 'noDamage', nod)
assert.ok(fan > 0)
// 進化: 全回復 + ダメージ0(自身のターン終了まで)
{
  let t = E.createBattle([{ ...g, stats: { ...g.stats, hp: 9999 } }], [(() => { const c = reg.chars.find((c) => c.id === 'nightmare_05'); return { ...c, stats: { ...c.stats, hp: 99999 } } })()], {}), done = false
  for (let i = 0; i < 800 && !t.winner && !done; i++) {
    const me = t.units.find((u) => u.team === 'A' && u.name === g.name && u.alive && u.uid === t.active)
    if (me) { t.ep.A = 3; t.round = Math.max(t.round, 10) }
    const ev = me && !t.pending && E.legalActions(t).find((a) => a.type === 'evolve')
    if (ev) { me.hp = 100; const n0 = t.log.filter((l) => l.includes('アジュラフリートの【常時】')).length; t = E.applyAction(t, ev); const n1 = t.log.filter((l) => l.includes('アジュラフリートの【常時】')).length; assert.equal(t.log.filter((l) => l.includes('0ダメージを受けた')).length >= 3, true, '進化の全体ダメージ3回は、0ダメージとして受ける'); assert.ok(n1 - n0 >= 3, '0ダメージでも【常時】が働く(' + (n1 - n0) + '回)'); const m2 = t.units.find((u) => u.uid === me.uid); assert.equal(m2.hp, m2.maxHp, '上限までヒール'); assert.ok(m2.keywords.includes('noDamage')); done = true; break }
    t = E.applyAction(t, t.pending ? E.legalActions(t)[0] : AI.chooseAction(t, 2))
  }
  console.log('evolve test', done ? 'ok' : '進化の機会なし(未確認)')
}
