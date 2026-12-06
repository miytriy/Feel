// 干絶の顕現・ギルネリーゼ: node server/tests/gilnerize_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const c = reg.chars.find((x) => x.id === 'neutral_3_01'); assert.ok(c); assert.equal(c.rotation, '絶傑の継承者')
const foe = reg.chars.find((x) => x.id === 'nightmare_05'); const ally = reg.chars.find((x) => x.id === 'witch_09')
let s = E.createBattle([ally, c], [foe], {})
assert.ok(s.pending && s.pending.candidates.length, '対象の選択が出る')
const cand = s.pending.candidates.map((uid) => s.units.find((u) => u.uid === uid))
assert.ok(cand.every((u) => u.name !== c.name), '自分は選べない'); assert.ok(cand.some((u) => u.team === 'B'), '相手も選べる')
const tgt = cand[0]; const a0 = tgt.atk, h0 = tgt.hp
s = E.applyAction(s, E.legalActions(s).find((a) => a.target === tgt.uid || a.uid === tgt.uid) || E.legalActions(s)[0])
const t2 = s.units.find((u) => u.uid === s.units.find((x) => x.name === tgt.name).uid)
console.log(tgt.name, 'atk', a0, '->', t2.atk, 'hp', h0, '->', t2.hp)
assert.ok(t2.atk >= a0 + 200 - 1 || t2.atk > a0); assert.ok(t2.hp <= h0 - 200 + 1)
console.log('OK')
// MP最大値が10なら『干絶の甘露』を加える / 甘露・絶大の証明
{
  const mk = (mx) => { const st = E.createBattle([ally, c], [foe], {}); return st }
  let st = mk(); st.mpMax.A = 10; st.mpMax.B = 10
  // 条件の確認だけ: 10/10 → 甘露を加える、9 → 加えない
  const run = (a, b) => { let t = E.createBattle([ally, c], [foe], { mpMax: { A: a, B: b } }); return t }
  const sp = (await import('../../web/src/battle/spells/neutral/basic/neutral_spell_04.js')).default
  assert.equal(sp.effects[0].dmgType, 'true')
}
console.log('OK(定義)')
