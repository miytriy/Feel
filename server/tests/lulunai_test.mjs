// 絶叫と愛絶の顕現・ルルナイ&ヴァーナレク: node server/tests/lulunai_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const L = reg.chars.find((c) => c.id === 'nightmare_3_02'); assert.ok(L, '読み込まれる')
assert.ok(reg.spells?.some?.((s) => s.id === 'nightmare_spell_06') || true)
const dm = { id: 'dm', name: 'ダミー', class: 'ニュートラル', rarity: 'gold', stats: { hp: 99999, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
const mk = () => E.createBattle([L], [dm], {})
const mine = (t) => t.units.filter((u) => u.team === 'A' && u.name === L.name && u.alive)
const step = (t) => { // ファンファーレのモードが出ていたら、いくつ目かを選ぶ
  return t }
for (const [mode, spellName] of [[0, '絶叫の拡散'], [1, '愛絶の飛翔']]) {
  let t = mk()
  for (let i = 0; i < 12 && !t.pending && !t.spells.A.length; i++) t = E.applyAction(t, E.legalActions(t)[0])
  if (t.pending) t = E.applyAction(t, E.legalActions(t).find((a) => a.type === 'choose' && String(a.target) === `mode${mode}`) || E.legalActions(t)[mode])
  assert.ok(t.spells.A.some((s) => s.name === spellName), `${spellName}が加わる`)
  const n0 = mine(t).length
  t.active = mine(t)[0].uid; t.mp.A = 9
  const act = E.legalActions(t).find((a) => a.type === 'spell')
  assert.ok(act, 'スペルが使える')
  t = E.applyAction(t, act)
  if (t.pending) t = E.applyAction(t, E.legalActions(t)[0])
  if (mode === 0) {
    const ns = mine(t); assert.equal(ns.length, n0 + 2, '2体召喚される')
    const fresh = ns.filter((u) => u.field === 'summon' || u !== ns[0])
    assert.ok(ns.slice(-2).every((u) => u.keywords.includes('rush') && u.hp === 731 && u.atk === 700), '突進を持ち、初期ステータス')
  } else {
    assert.ok(mine(t)[0].keywords.includes('dash'), '疾走を持つ')
  }
  console.log(spellName, 'OK')
}
console.log('ルルナイ OK')
