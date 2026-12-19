// 多才な発明家・ルミ: node server/tests/rumi_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const R = reg.chars.find((c) => c.id === 'neutral_11_02'); assert.ok(R, '読み込まれる')
const mk = (id, hp = 2000) => ({ id, name: id, class: 'ドラゴン', rarity: 'gold', stats: { hp, atk: 10, def: 0, spd: 5 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] })
// 攻撃対象: キャラを攻撃できない(召喚物だけなら攻撃できる)
// 【支援】: ルミは支援フィールドに置かれ、召喚が10回に達すると直接召喚される(HPが50%未満なら120ヒール / 以上なら120確定ダメージ)
const run = (hpRatio) => { for (let k = 0; k < 6; k++) { try { return run1(hpRatio) } catch (e) { if (k === 5) throw e } } } // 順番がランダムなので、直接召喚される前に決着することがあれば、やり直す
const run1 = (hpRatio) => {
  let t = E.createBattle([mk('ally'), R], [mk('foe')], {})
  assert.deepEqual(t.support.A.map((d) => d.name), [R.name], '支援フィールドにいる')
  const ally = t.units.find((u) => u.team === 'A'); ally.hp = Math.round(ally.maxHp * hpRatio)
  const foe = t.units.find((u) => u.team === 'B'); const foeHp = foe.hp
  t.summonedCount = { A: 10, B: 0 }
  for (let i = 0; i < 8 && !t.units.some((u) => u.name === R.name); i++) { if (t.pending) t = E.applyAction(t, E.legalActions(t)[0]); else t = E.applyAction(t, E.legalActions(t).find((a) => a.type === 'endTurn') || E.legalActions(t)[0]) }
  const rumi = t.units.find((u) => u.name === R.name); if (!rumi?.directSummoned) console.log(rumi && { f: rumi.field, a: rumi.alive, ds: rumi.directSummoned, team: rumi.team }, t.support.A.length); assert.ok(rumi && rumi.directSummoned, '10回で直接召喚される')
  return { t, ally: t.units.find((u) => u.team === 'A' && u.name === 'ally'), foe: t.units.find((u) => u.team === 'B'), foeHp, ally0: Math.round(ally.maxHp * hpRatio) }
}
{
  const low = run(0.3); console.log('低HP: ally', low.ally0, '->', low.ally.hp, ' foe', low.foeHp, '->', low.foe.hp)
  assert.ok(low.ally.hp > low.ally0, '50%未満なら味方がヒール'); assert.equal(low.foe.hp, low.foeHp, '相手にダメージなし')
  const hi = run(1.0); console.log('高HP: foe', hi.foeHp, '->', hi.foe.hp)
  assert.ok(hi.foe.hp < hi.foeHp, '50%以上なら相手にダメージ')
}
{ // 9回では直接召喚されない
  let t = E.createBattle([mk('ally'), R], [mk('foe')], {}); t.summonedCount = { A: 9, B: 0 }
  t = E.applyAction(t, E.legalActions(t).find((a) => a.type === 'endTurn'))
  assert.ok(!t.units.some((u) => u.name === R.name), '9回では直接召喚されない')
}
{ // 10回目の召喚のその場で直接召喚される(ターン開始を待たない)。9回目まではされない
  let t = E.createBattle([mk('ally'), R], [mk('foe')], {})
  t.summonedCount = { A: 8, B: 0 }
  E.summonForTest(t, { team: 'A', name: 'ally' }, mk('token1'), {})
  assert.ok(!t.units.some((u) => u.name === R.name), '9回目では、まだ直接召喚されない')
  E.summonForTest(t, { team: 'A', name: 'ally' }, mk('token2'), {})
  const rumi = t.units.find((u) => u.name === R.name)
  assert.ok(rumi && rumi.directSummoned && rumi.field === 'summon', '10回目の召喚で、その場で直接召喚される')
  assert.equal(t.support.A.length, 0, '支援フィールドから出ている')
  // 相手の召喚では、数えない
  let u = E.createBattle([mk('ally'), R], [mk('foe')], {}); u.summonedCount = { A: 9, B: 9 }
  E.summonForTest(u, { team: 'B', name: 'foe' }, mk('tokenB'), {})
  assert.ok(!u.units.some((x) => x.name === R.name), '相手の召喚では直接召喚されない')
}
console.log('ルミ OK')
