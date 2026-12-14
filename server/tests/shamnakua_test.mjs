// 混融の継承者・シャム=ナクア: node server/tests/shamnakua_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const S = reg.chars.find((c) => c.id === 'nightmare_3_01'); assert.ok(S, '読み込まれる')
const G = reg.chars.find((c) => c.id === 'nightmare_9_01') // ファンファーレで【モード】を選ぶ(2択)
const dm = { id: 'dm', name: 'ダミー', class: 'ニュートラル', rarity: 'gold', stats: { hp: 99999, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
const foe2 = { ...dm, id: 'dm2', name: 'ターゲット', stats: { hp: 500, atk: 1, def: 0, spd: 2 } }

// 1) 【アクティブ】: 信仰値10以上で使え、-10して「選ぶモードの数+1」を持つ
let t = E.createBattle([S], [dm], {}); t.round = 10
const sn = () => t.units.find((u) => u.team === 'A' && u.name === S.name)
t.active = sn().uid; t.mp.A = 9
assert.ok(!E.legalActions(t).some((a) => a.type === 'trait'), '信仰値が足りないと使えない')
t.faith.A = 12
const act = E.legalActions(t).find((a) => a.type === 'trait'); assert.ok(act, '信仰値12なら使える')
t = E.applyAction(t, act)
const fcrest = () => t.crests.A.find((c) => c.faith)
console.log('faith', t.faith.A, 'extra', fcrest()?.passives.map((p) => p.modeExtra || 0))
assert.equal(t.faith.A, 2, '信仰値-10')
assert.ok(fcrest(), '信仰が、バトル開始時にクレストエリアに置かれている')
assert.equal(fcrest().name, '信仰：混融の継承者・シャム=ナクア')
assert.equal(fcrest().passives.reduce((n, p) => n + (p.modeExtra || 0), 0), 1, '信仰に「モードの数+1」が足された')

// 2) 【モード】を選んだとき信仰値+1。モードの数+1なら、続けてもう1つ選べて、信仰値は選んだ数だけ増える
{
  const g = { ...G }
  let s = E.createBattle([S, g], [dm], {}); s.round = 10
  const gu = s.units.find((u) => u.team === 'A' && u.name === G.name)
  s.faith.A = 0
  // ファンファーレを直接働かせる(出したときと同じ処理)
  const fire = (state, extra) => {
    if (extra) state.crests.A.find((c) => c.faith).passives.push({ name: '信仰', trigger: 'faithRule', modeExtra: extra, effects: [] })
    const f = state.units.find((u) => u.team === 'A' && u.name === G.name)
    E.fireTrigger(state, 'fanfare', f, { opts: {}, allowPending: true })
  }
  {
    fire(s, 1)
    assert.ok(s.pending && s.pending.modes, 'モードの選択待ちになる')
    s = E.applyAction(s, { type: 'choose', target: 'mode0' })
    assert.ok(s.pending && s.pending.modes && s.pending.modes.length === 1, 'もう1つ、残りのモードを選べる')
    s = E.applyAction(s, { type: 'choose', target: 'mode0' })
    assert.ok(!s.pending, '2つ選んだら終わり')
    console.log('faith after 2 modes', s.faith.A)
    assert.equal(s.faith.A, 2, 'モードを2つ選んで、信仰値+2')
  }
}
console.log('shamnakua mode OK')

// シャム=ナクアが倒れても、信仰の「モード+1」は残る
{
  let s = E.createBattle([S, G], [dm], {}); s.round = 10; s.faith.A = 0
  s.crests.A.find((c) => c.faith).passives.push({ name: '信仰', trigger: 'faithRule', modeExtra: 1, effects: [] })
  const sn = s.units.find((u) => u.team === 'A' && u.name === S.name); sn.hp = 0; sn.alive = false
  const gu2 = s.units.find((u) => u.team === 'A' && u.name === G.name); s.active = gu2.uid
  E.fireTrigger(s, 'fanfare', gu2, { opts: {}, allowPending: true })
  s = E.applyAction(s, { type: 'choose', target: 'mode0' })
  assert.ok(s.pending && s.pending.modes.length === 1, 'シャム=ナクアがいなくても、もう1つ選べる')
  s = E.applyAction(s, { type: 'choose', target: 'mode0' })
  assert.equal(s.faith.A, 2, 'シャム=ナクアがいなくても、信仰値は増える')
}

// 3) 追加の選択がないとき(モードの数+0)は、1つ選んで終わり。信仰値+1
{
  let s = E.createBattle([S, G], [dm], {}); s.round = 10; s.faith.A = 0
  E.fireTrigger(s, 'fanfare', s.units.find((u) => u.team === 'A' && u.name === G.name), { opts: {}, allowPending: true })
  s = E.applyAction(s, { type: 'choose', target: 'mode1' })
  assert.ok(!s.pending, '1つ選んで終わり')
  assert.equal(s.faith.A, 1, '信仰値+1')
}

// 4) 【進化時】: 相手のフォロワー1体を選んで破壊し、同名のフォロワーを自分の場に召喚する
{
  let s = E.createBattle([S], [dm, foe2], {}); s.round = 10
  const su = s.units.find((u) => u.team === 'A' && u.name === S.name)
  E.fireTrigger(s, 'onEvolve', su, { opts: {}, allowPending: true })
  assert.ok(s.pending, '選ぶ待ちになる')
  const target = s.units.find((u) => u.team === 'B' && u.name === 'ターゲット')
  s = E.applyAction(s, { type: 'choose', target: target.uid })
  const t2 = s.units.find((u) => u.uid === target.uid)
  console.log('target alive', t2.alive, 'mine', s.units.filter((u) => u.team === 'A' && u.name === 'ターゲット' && u.alive).length)
  assert.equal(t2.alive, false, '選んだ相手は破壊される')
  const mine = s.units.filter((u) => u.team === 'A' && u.name === 'ターゲット' && u.alive)
  assert.equal(mine.length, 1, '同名のフォロワーが自分の場に1体召喚される')
  assert.equal(mine[0].hp, 500, '初期ステータスで召喚される')
}
console.log('shamnakua OK')
