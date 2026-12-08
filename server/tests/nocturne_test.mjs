// 残思探偵・ノクターン / 遺言の聴取: node server/tests/nocturne_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const N = reg.chars.find((c) => c.id === 'nightmare_10_01'); assert.ok(N, '読み込まれる')
const S = reg.spells.find((s) => s.id === 'nightmare_spell_05'); assert.ok(S, 'スペルが読み込まれる')
const dm = { id: 'dm', name: 'ダミー', class: 'ニュートラル', rarity: 'gold', stats: { hp: 99999, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
let t = E.createBattle([N], [dm], {})
const A = () => t.units.filter((u) => u.team === 'A' && u.alive)
// ファンファーレ: ゴーストが必殺つきで出る
const g = A().find((u) => u.name === 'ゴースト'); assert.ok(g, 'ゴースト召喚'); assert.ok(g.keywords.includes('finisher'), '必殺を持つ')
const me = A().find((u) => u.name === N.name)
// 消滅 → 味方のターンなら スケルトン(2回に1回)。engine内部の vanish を、効果として使えるキャラで起こす代わりに、ゴーストの【場を離れる場合】=破壊で消滅させる
const skel0 = A().filter((u) => u.name === 'スケルトン').length
t.active = me.uid
const killGhost = () => { const gg = A().find((u) => u.name === 'ゴースト'); if (!gg) return false; gg.hp = 0; gg.alive = false; return true }
// 破壊の処理は resolveDeaths を通る: 敵の攻撃でゴーストを倒す代わりに、ゴーストにダメージの効果を当てるのは難しいので、実際の戦闘を回す
let skelAfter = 0, vanishedSeen = 0
for (let i = 0; i < 400 && !t.winner; i++) {
  if (t.pending) { t = E.applyAction(t, E.legalActions(t)[0]); continue }
  const acts = E.legalActions(t); t = E.applyAction(t, acts.find((x) => x.type === 'endTurn') || acts[0])
}
console.log('log: 消滅', t.log.filter((l) => l.includes('消滅した')).length, '/ スケルトン召喚', t.log.filter((l) => l.includes('スケルトンを召喚')).length)
// スペル: 神域の物証 1つ / エンハンスで2つ
const sp = E.createBattle([N], [dm], {}); sp.spells.A = [{ slot: 'sp0', id: S.id, name: S.name, cost: S.cost, baseDesc: S.desc, desc: S.desc, baseEffects: S.effects, effects: S.effects, log: S.log, enhance: S.enhance, used: false }]
sp.mp.A = 5; sp.round = 10
const acts = E.legalActions(sp).filter((a) => a.type === 'spell')
console.log('spell actions', acts.map((a) => a.enhance ? 'enhance' : 'normal'))
const amu = (st) => st.units.filter((u) => u.team === 'A' && u.alive && u.isAmulet).length
const base = amu(sp)
const n1 = E.applyAction(JSON.parse(JSON.stringify(sp)), acts.find((a) => !a.enhance)); const n2 = acts.find((a) => a.enhance) && E.applyAction(JSON.parse(JSON.stringify(sp)), acts.find((a) => a.enhance))
console.log('evidence', n1.evidence.A, n2 && n2.evidence.A); console.log('amulets +', amu(n1) - base, n2 ? amu(n2) - base : '-')
assert.equal(n1.evidence.A - sp.evidence.A, 1, 'ふつうは1つ(証拠は合算される)')
assert.equal(n2 && n2.evidence.A - sp.evidence.A, 2, 'エンハンスは2つ')
const sk = t.units.find((u) => u.team === 'A' && u.name === 'スケルトン')
assert.ok(sk, 'スケルトンが召喚された'); assert.ok(sk.keywords.includes('guard'), '守護'); assert.equal(sk.atk, 300); assert.equal(sk.maxHp, 500)
// 2回に1回有効(消滅のたびに数えて、1・3・5回目に働く)・味方のターンだけ
{
  let u = E.createBattle([N], [dm], {}); u.round = 10
  const me2 = u.units.find((x) => x.team === 'A' && x.name === N.name)
  const ghost = u.units.find((x) => x.team === 'A' && x.name === 'ゴースト').charDef
  const eff = [{ type: 'summon', count: 1, unit: ghost }, { type: 'vanish', target: 'allyFollowers', filter: { type: '死者' } }]
  const vs = { slot: 'sp0', id: 'v', name: '消滅', cost: 0, baseDesc: '', desc: '', baseEffects: eff, effects: eff, log: '', used: false }
  const count = (w) => u.log.filter((l) => l.includes(w)).length
  const castOnce = () => { u.active = me2.uid; u.spells.A = [{ ...vs, used: false }]; u.mp.A = 9; u = E.applyAction(u, E.legalActions(u).find((x) => x.type === 'spell')) }
  for (let k = 0; k < 3; k++) castOnce()
  const v = count('は消滅した'), sm = count('スケルトンを召喚')
  console.log('消滅', v, '回 → スケルトン召喚', sm, '回')
  assert.equal(sm, Math.ceil(v / 2), '2回に1回(1回目から)')
  assert.ok(v >= 3, '消滅が3回以上')
}
console.log('ノクターン OK')
