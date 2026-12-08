// デッドプレゼンター・マクミラン: node server/tests/macmillan_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const M = reg.chars.find((c) => c.id === 'nightmare_7_02'); assert.ok(M, '読み込まれる')
const sk = reg.chars.find((c) => c.id === 'nightmare_token_01'), zb = reg.chars.find((c) => c.id === 'nightmare_token_04')
const dm = { id: 'dm', name: 'ダミー', class: 'ニュートラル', rarity: 'gold', stats: { hp: 99999, atk: 1, def: 0, mag: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
const cast = (t, effects, turnOf) => { t.active = turnOf; t.spells.A = [{ slot: 'sp0', id: 'x', name: 'テスト', cost: 0, baseDesc: '', desc: '', baseEffects: effects, effects, log: '', used: false }]; t.mp.A = 9; return E.applyAction(t, E.legalActions(t).find((a) => a.type === 'spell')) }
const mkT = () => { const t = E.createBattle([M], [dm], {}); t.round = 10; return t }
const A = (t, n) => t.units.filter((u) => u.team === 'A' && u.alive && u.name === n)
// ファンファーレ: 墓場10未満なら働かない / 10あれば3体
{
  const fan = M.passives[0].effects
  let t = mkT(); const me = A(t, M.name)[0]
  t.graveyard.A = 9; const z0 = A(t, '腐臭のゾンビ').length
  t = cast(t, fan, me.uid); assert.equal(A(t, '腐臭のゾンビ').length, z0, '墓場9: 働かない')
  t.graveyard.A = 10; t = cast(t, fan, me.uid); assert.equal(A(t, '腐臭のゾンビ').length, z0 + 3, '墓場10: 3体'); assert.equal(t.graveyard.A, 0, '墓場を10消費')
}
// 常時: 味方のターンに死者が出ると、+100/+0・突進・守護、相手のキャラ全員に50魔法
{
  let t = mkT(); const me = A(t, M.name)[0]; const foe = t.units.find((u) => u.team === 'B'); const hp0 = foe.hp
  t = cast(t, [{ type: 'summon', count: 1, unit: sk }], me.uid)
  const s = A(t, 'スケルトン')[0]; assert.ok(s, '召喚された')
  assert.ok(s.keywords.includes('rush') && s.keywords.includes('guard'), '突進と守護'); assert.equal(s.atk, 200, '攻撃力+100(スケルトン100)')
  assert.equal(hp0 - t.units.find((u) => u.team === 'B').hp, 50, '相手に50魔法ダメージ')
  // 死者でないフォロワー(ダミー)では働かない
  let u = mkT(); const m2 = A(u, M.name)[0]; const h1 = u.units.find((x) => x.team === 'B').hp
  u = cast(u, [{ type: 'summon', count: 1, unit: { ...dm, id: 'a1', name: '生者', class: 'ナイトメア', type: 'ー' } }], m2.uid)
  assert.equal(u.units.find((x) => x.team === 'B').hp, h1, '死者でなければ働かない')
}
console.log('マクミラン OK')
