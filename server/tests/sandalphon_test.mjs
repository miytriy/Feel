// 天司長の後継・サンダルフォン(支援・直接召喚): node server/tests/sandalphon_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const S = reg.chars.find((c) => c.id === 'neutral_4_01'); assert.ok(S, '読み込まれる')
assert.deepEqual([S.stats.hp, S.stats.atk, S.stats.def, S.stats.spd], [661, 701, 100, 55])
const dm = (id, spd, hp = 99999) => ({ id, name: id, class: 'ニュートラル', rarity: 'gold', stats: { hp, atk: 1, def: 0, spd }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] })
const alive = (t, n) => t.units.filter((u) => u.team === 'A' && u.alive && u.name === n)

// 1) 支援フィールドにいて、場には出ない(キャラ5体の枠も使わない)
let t = E.createBattle([dm('遅い', 5), dm('速い', 90), S], [dm('敵', 1, 99999)], {})
assert.equal(alive(t, S.name).length, 0, '場には出ない')
assert.equal(t.support.A.length, 1, '支援フィールドにいる')
const mk = () => { const x = E.createBattle([dm('遅い', 5), dm('速い', 90), S], [dm('敵', 1)], {}); x.round = 10; return x }
const U = (x, n) => x.units.find((u) => u.team === 'A' && u.name === n)

// 2) 進化が5回(6回未満)なら、元の速度最小のキャラのターン開始でも出ない
t = mk(); t.evolveCount.A = 5
E.beginTurnForTest(t, U(t, '遅い'))
assert.equal(alive(t, S.name).length, 0, '進化5回では出ない')
// 3) 進化6回でも、元の速度最小ではないキャラのターン開始では出ない
t = mk(); t.evolveCount.A = 6
E.beginTurnForTest(t, U(t, '速い'))
assert.equal(alive(t, S.name).length, 0, '速度最小のターンではないので出ない')
// 4) 進化6回 + 速度最小のターン開始 → 直接召喚(支援フィールドから場へ)。クレストを持つ
t = mk(); t.evolveCount.A = 6
E.beginTurnForTest(t, U(t, '遅い'))
const sd = alive(t, S.name); assert.equal(sd.length, 1, '直接召喚された'); assert.equal(t.support.A.length, 0, '支援フィールドから場へ移った')
assert.ok(sd[0].directSummoned && sd[0].field === 'summon', '召喚フィールドに配置される')
const cr = t.crests.A.find((c) => c.name?.includes('サンダルフォン') || c.def?.name === '天司長の後継・サンダルフォン'); console.log('crest', t.crests.A.map((c) => [c.name, c.countdown]))
assert.ok(t.crests.A.length === 1 && t.crests.A[0].countdown === 2, 'クレスト(カウントダウン_2)を持つ')
// 5) もう1度ターン開始しても、2体目は出ない(支援フィールドは空)
E.beginTurnForTest(t, U(t, '遅い')); assert.equal(alive(t, S.name).length, 1)
// 6) 進化の回数が、エンジンの進化で数えられる(EPを使った進化・能力による進化)
t = mk(); const sl = U(t, '遅い'); t.ep.A = 3; assert.equal(t.evolveCount.A, 0)
t.active = sl.uid; const ev = E.legalActions(t).find((a) => a.type === 'evolve'); console.log('evolve action', !!ev)
if (ev) { const r = E.applyAction(t, ev); assert.equal(r.evolveCount.A, 1, '進化1回') }
// 7) 解放奥義: ファンファーレは、奥義ゲージ(ラウンド + 特性回数)が15以上のときだけ、200物理ダメージを5回(足りないと働かない)
for (const [round, expect] of [[20, true], [3, false]]) {
  const x = E.createBattle([dm('遅い', 5), S], [dm('敵', 1, 50000)], {}); x.round = round; x.evolveCount.A = 6
  E.beginTurnForTest(x, U(x, '遅い'))
  const sd2 = alive(x, S.name)[0]; assert.ok(sd2, '直接召喚')
  E.beginTurnForTest(x, sd2) // 直接召喚された自分の、最初のターン開始: ファンファーレ
  const f = x.units.find((u) => u.team === 'B'); const lost = f.maxHp - f.hp
  console.log('round', round, 'gauge', x.round + x.traitCount.A, 'foe lost', lost)
  if (expect) assert.ok(lost >= 5 * 200 * 0.6 && lost <= 5 * 200 * 2, '200ダメージ×5回')
  if (expect) assert.ok(x.events.filter((ev) => ev.type === 'damage' && ev.seq).length >= 5, 'ランダム5回は、1回ずつ区切る印(seq)が付く')
  else assert.equal(lost, 0, 'ゲージ15未満では働かない')
}
console.log('OK')
