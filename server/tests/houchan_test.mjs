// 絢爛なる鳳凰・ほーちゃん: node server/tests/houchan_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const by = (id) => reg.chars.find((c) => c.id === id); const H = by('dragon_2_02'); assert.ok(H, '登録されている')
assert.equal(H.rotation, 'インフィニティ・エボルヴ')
// ほーちゃんを遅く動かして、味方が先に準備できている状態で確かめる
const noFan = { ...H, passives: [] }
const spdOf = (s, n) => s.units.find((u) => u.team === 'A' && u.name === n)?.spd
const advanceTo = (s, name) => { // ほーちゃんの最初のターン(ファンファーレ)まで進める
  for (let i = 0; i < 60 && !s.log.some((l) => l.includes(`${name}は様子を見ている`)); i++) s = s.pending ? E.applyAction(s, E.legalActions(s)[0]) : E.applyAction(s, { type: 'endTurn' })
  return s
}
const N = '絢爛なる鳳凰・ほーちゃん', M = 'ミッドナイトヴァンパイア・エラル'
const base = advanceTo(E.createBattle([noFan, by('nightmare_05')], [by('nightmare_05')], {}), N)
const s = advanceTo(E.createBattle([H, by('nightmare_05')], [by('nightmare_05')], {}), N)
for (const n of [N, M]) {
  const b = spdOf(base, n), a = spdOf(s, n)
  console.log(n, b, '->', a)
  assert.ok(Math.abs(a - Math.round(b * 1.5)) <= 1, `${n}: 速度が1.5倍(半分の値ぶん)`)
}
console.log('OK')
