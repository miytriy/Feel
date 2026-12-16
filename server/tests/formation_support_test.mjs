// 編成の「支援の枠」: node server/tests/formation_support_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const F = reg.formation
const S = reg.chars.find((c) => c.id === 'neutral_4_01'); assert.ok(S && F.isSupportChar(S))
const nm = reg.chars.find((c) => c.class === 'ネメシス' && !c.amulet && !F.isSupportChar(c) && !c.token)
const am = reg.chars.find((c) => c.amulet && !c.token)
assert.equal(F.TOTAL_SLOTS, 8); assert.equal(F.SUPPORT_SLOT, 7)
// 支援の枠には、【支援】のキャラだけ。【支援】のキャラは、ほかの枠に入れられない
assert.equal(F.canPlace(Array(8).fill(null), 7, nm).ok, false)
assert.equal(F.canPlace(Array(8).fill(null), 0, S).ok, false)
assert.equal(F.canPlace(Array(8).fill(null), 5, S).ok, false)
assert.equal(F.canPlace(Array(8).fill(null), 7, S).ok, true)
// 支援のキャラは、キャラ5体の枠を使わない(キャラ5体 + 支援1体 + アミュレット2つ)
const five = reg.chars.filter((c) => c.class === 'ネメシス' && !c.amulet && !F.isSupportChar(c) && !c.token).slice(0, 5)
const slots = [...five, null, null, null]; slots[7] = S
assert.equal(F.validateFormation(slots).ok, true, '5体 + 支援')
assert.equal(F.validateFormation([...five, S, S]).ok, false, '支援は1体まで')
// 簡易編成・並び直し: 支援とアミュレットの枠が、そのまま残る
const q = F.quickFill(five.slice(0, 2), [am, S].filter(Boolean)); assert.equal(q.length, 8); assert.equal(q[7], S)
const a = F.arrangeSlots([S, ...five]); assert.equal(a[7], S); assert.equal(a.slice(0, 5).filter(Boolean).length, 5)
// サーバーの編成の検査(buildTeam)が、支援つきの8個を受け付ける
const { buildTeam } = await import('../pvp/room.js')
const bt = buildTeam(reg, { ids: [...five.map((c) => c.id), S.id], spells: [] }, { format: 'unlimited' }) // 蒼空の六竜は、ローテーションの外なので、アンリミテッドで確かめる
assert.ok(!bt.error, `buildTeam: ${bt.error}`)
assert.ok(bt.defs?.some?.((d) => d.id === S.id) || JSON.stringify(bt).includes(S.id), '支援のキャラが、バトルの編成に入る')
console.log('OK')
