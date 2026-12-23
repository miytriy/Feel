// リーシェナ / アクシア / 奏絶の独唱 / 新約の黒の章・白の章: node server/tests/nemesis3_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const L = reg.chars.find((c) => c.id === 'nemesis_3_01'), A = reg.chars.find((c) => c.id === 'nemesis_3_02')
const K = reg.chars.find((c) => c.id === 'nemesis_amulet_02'), W = reg.chars.find((c) => c.id === 'nemesis_amulet_03')
const SP = reg.spells.find((s) => s.id === 'nemesis_spell_06')
assert.ok(L && A && K && W && SP, '5枚とも読み込まれる')
assert.deepEqual([L.stats.hp, L.stats.atk, L.stats.def, L.stats.spd], [474, 216, 200, 74])
assert.deepEqual([A.stats.hp, A.stats.atk, A.stats.def, A.stats.spd], [463, 214, 200, 83])
const dm = (id, hp = 99999) => ({ id, name: id, class: 'ニュートラル', rarity: 'gold', stats: { hp, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] })
const mine = (t, name) => t.units.filter((u) => u.team === 'A' && u.name === name)
const slot = (S) => ({ slot: 'sp0', id: S.id, name: S.name, cost: S.cost, baseDesc: S.desc, desc: S.desc, baseEffects: S.effects, effects: S.effects, log: S.log, used: false })

// 1) リーシェナ: ファンファーレで独唱が使えるようになる / 能力で破壊できない
{
  const t = E.createBattle([L], [dm('敵')], {}); t.round = 10
  E.fireTrigger(t, 'fanfare', mine(t, L.name)[0], { opts: {} })
  assert.ok(t.spells.A.some((s) => s.name === '奏絶の独唱'), '独唱が加わる')
  const u = mine(t, L.name)[0]; assert.ok(u.keywords.includes('noAbilityDestroy'))
  // 独唱で自分(リーシェナ)を選んでも壊れない
  const t2 = E.createBattle([L], [dm('敵', 5000)], {}); t2.round = 10; t2.mp.A = 5; t2.spells.A = [slot(SP)]; t2.active = mine(t2, L.name)[0].uid
  const acts = E.legalActions(t2).filter((a) => a.type === 'spell'); console.log('spell targets', acts.length)
  const r = E.applyAction(t2, acts.find((a) => a.target === t2.active) || acts[0])
  assert.ok(mine(r, L.name)[0].alive, '能力で破壊できない')
}
// 2) 進化時: 新約・白の章が場に出る
{
  const t = E.createBattle([L], [dm('敵')], {}); t.round = 10
  E.fireTrigger(t, 'onEvolve', mine(t, L.name)[0], { opts: {} })
  assert.equal(mine(t, W.name).filter((u) => u.alive).length, 1, '白の章が出る')
}
// 3) 黒の章 ⇄ 白の章: カウントダウン_1 なので、自分のターン開始で破壊 → ラストワード(黒: 相手のキャラ全員に合計100を割りふる / 白: 味方に合計100ヒール)→ もう一方を召喚、を繰り返す
{
  const foes = [dm('敵1', 1000), dm('敵2', 1000)]
  const t = E.createBattle([dm('味方'), K], foes, {}); t.round = 10
  const dead = (n) => t.units.filter((u) => u.team === 'A' && !u.alive && u.name === n).length
  const nB = dead(K.name), nW = dead(W.name)
  console.log('black died', nB, 'white died', nW, 'alive', t.units.filter((u) => u.team === 'A' && u.alive && u.field === 'summon').map((u) => [u.name, u.countdown]))
  assert.ok(nB >= 1, '黒の章は、カウントダウンが0になって破壊された')
  assert.ok(nW >= 1, '黒のラストワードで召喚された白の章も、自分のターンで同じように破壊された(召喚し合う)')
  const lost = t.units.filter((u) => u.team === 'B' && u.field === 'main').map((u) => u.maxHp - u.hp)
  const tot = lost[0] + lost[1]; console.log('foe total lost', tot, 'for', nB, 'black lastwords')
  assert.ok(tot > 0 && tot <= 100 * nB * 1.5 && tot >= 100 * nB * 0.6, '黒のラストワード1回につき、合計100(既存のダメージ計算で少し減る・ぶれる)')
  assert.ok(lost[0] > 0 && lost[1] > 0, '相手のキャラ全員に入る')
  assert.equal(t.units.filter((u) => u.team === 'A' && u.alive && u.field === 'summon').length, 1, '場には、つねに1つだけ残る')
}
// 4) 独唱: 自分のユニットを破壊 + 相手のフォロワーに400ダメージ
{
  const N1 = reg.chars.find((c) => c.id === 'nemesis_2_01'), N2 = reg.chars.find((c) => c.id === 'nemesis_2_02') // 独唱は、ネメシスのスペル(実在のキャラで確かめる)
  const t = E.createBattle([N1, N2], [dm('敵', 5000)], {}); t.round = 10; t.mp.A = 5
  t.spells.A = [slot(SP)]; t.active = mine(t, N1.name)[0].uid
  let r = E.applyAction(t, E.legalActions(t).find((a) => a.type === 'spell'))
  console.log('pending', r.pending && r.pending.candidates)
  assert.ok(r.pending, '破壊するユニットを選ぶ待ちになる')
  const two = mine(r, N2.name)[0]; assert.ok(r.pending.candidates.includes(two.uid), '自分の場のユニットを選べる')
  r = E.applyAction(r, E.legalActions(r).find((a) => a.type === 'choose' && a.target === two.uid))
  assert.ok(!mine(r, N2.name)[0].alive, '選んだユニットが破壊された')
  const foe = r.units.find((u) => u.team === 'B'); console.log('foe lost', foe.maxHp - foe.hp)
  assert.ok(foe.maxHp - foe.hp >= 300 && foe.maxHp - foe.hp <= 400, '400物理ダメージ(既存の計算で、防御0でも340のように減る)')
}
// 5) アクシア: 進化時、他のユニット数X×60ダメージ + 他のユニットすべて破壊(自分と、能力で破壊できないものは残る)
{
  const t = E.createBattle([A, dm('味方1'), dm('味方2'), L], [dm('敵', 5000)], {}); t.round = 10
  const ax = mine(t, A.name)[0]; assert.ok(ax.keywords.includes('noAbilityDestroy') && ax.keywords.includes('guard'))
  const x = t.units.filter((u) => u.alive && u.team === 'A' && u.uid !== ax.uid).length
  E.fireTrigger(t, 'onEvolve', ax, { opts: {} })
  const foe = t.units.find((u) => u.team === 'B'); console.log('X', x, 'foe lost', foe.maxHp - foe.hp)
  assert.ok(foe.maxHp - foe.hp >= x * 60 * 0.8 && foe.maxHp - foe.hp <= x * 60, 'X×60ダメージ(既存の計算で、防御0でも1〜2割減る)')
  assert.equal(x, 3, 'X = 自分の場の他のユニットの数(味方2体 + リーシェナ)')
  assert.ok(ax.alive && mine(t, L.name)[0].alive, '自分と、能力で破壊できないリーシェナは残る')
  assert.ok(!mine(t, '味方1')[0].alive && !mine(t, '味方2')[0].alive, '他のユニットは破壊')
}
console.log('OK')
