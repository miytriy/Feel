// 途絶した輪廻・ゼラエル(支援・味方のターン終了時・元の速度の帯): node server/tests/zerael_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const Z = reg.chars.find((c) => c.id === 'neutral_9_01'); assert.ok(Z, '読み込まれる')
assert.deepEqual([Z.stats.hp, Z.stats.atk, Z.stats.def, Z.stats.spd], [900, 900, 90, 20])
const dm = (id, spd, hp = 99999) => ({ id, name: id, class: 'ニュートラル', rarity: 'gold', stats: { hp, atk: 1, def: 0, spd }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] })
const alive = (t) => t.units.filter((u) => u.team === 'A' && u.alive && u.name === Z.name)
const mk = (spds) => { const t = E.createBattle([...spds.map((s) => dm('s' + s, s)), Z], [dm('敵', 1)], {}); t.round = 10; return t }
const endOf = (t, name) => E.endTurnForTest(t, t.units.find((u) => u.team === 'A' && u.name === name))
// 1) 帯が足りないうちは出ない(場にキャラが5体いると満員で出せないので、4体で確かめる)
let t = mk([30, 40, 50, 60]); endOf(t, 's30'); assert.equal(alive(t).length, 0, '帯が足りないので出ない')
// 2) あとから出たユニットも数える(召喚で 80・90・100 を足す)
t.units.push(...[70, 80, 90, 100].map((s, i) => { const u = E.makeUnitForTest(dm('x' + s, s), 'A', 20 + i, 'summon', `As${90 + i}`); return u }))
for (const u of t.units.filter((x) => /^x/.test(x.name))) E.noteEnteredForTest(t, u)
endOf(t, 's30'); assert.equal(alive(t).length, 1, '30〜100が、すべてそろったので、直接召喚された')
assert.equal(t.support.A.length, 0, '支援フィールドから場へ')
// 3) 帯は10きざみで切り捨てる: 35 は 30、99 は 90
t = mk([35, 45, 55, 65]); for (const s of [75, 85, 99, 100]) { const u = E.makeUnitForTest(dm('y' + s, s), 'A', 30 + s, 'summon', `As${s}`); t.units.push(u); E.noteEnteredForTest(t, u) }
endOf(t, 's35'); assert.equal(alive(t).length, 1, '35→30, 45→40, …, 99→90')
// 4) 1つ欠ける(60の帯がない)と出ない
t = mk([30, 40, 50, 70]); for (const s of [80, 90, 100]) { const u = E.makeUnitForTest(dm('z' + s, s), 'A', 40 + s, 'summon', `Az${s}`); t.units.push(u); E.noteEnteredForTest(t, u) }
endOf(t, 's30'); assert.equal(alive(t).length, 0, '60の帯が欠けている')
// 5) 出たゼラエルは、【威圧】を持つ。ファンファーレは「相手のフォロワー1体を選んで900物理ダメージ」
t = mk([30, 40, 50, 60]); for (const s of [70, 80, 90, 100]) { const u = E.makeUnitForTest(dm('w' + s, s), 'A', 50 + s, 'summon', `Aw${s}`); t.units.push(u); E.noteEnteredForTest(t, u) }
endOf(t, 's30'); const zz = alive(t)[0]; assert.ok(zz, '直接召喚'); assert.ok(zz.keywords.includes('intimidate'), '【威圧】')
const fan = Z.passives.find((p) => p.trigger === 'fanfare'); assert.equal(fan.effects[0].add, 900); assert.equal(fan.effects[0].target, 'enemyFollowerOne'); assert.ok(fan.effects[0].choose)
console.log('OK')
// 6) 直接召喚されたユニットは、召喚フィールドに配置される(キャラの場ではない)。召喚物フィールドが満員(5体)のときは出せず、支援フィールドに残る
t = mk([30, 40, 50, 60]); for (const s of [70, 80, 90, 100]) { const u = E.makeUnitForTest(dm('q' + s, s), 'A', 70 + s, 'summon', `Aq${s}`); t.units.push(u); E.noteEnteredForTest(t, u) }
// 召喚物フィールドを、すでに4体いる(q70〜q100) + あと1体で満員にする
const filler = E.makeUnitForTest(dm('埋め', 5), 'A', 0, 'summon', 'Ap1'); t.units.push(filler)
endOf(t, 's30'); assert.equal(alive(t).length, 0, '召喚物フィールドが満員'); assert.equal(t.support.A.length, 1)
t.units = t.units.filter((u) => u.name !== '埋め'); endOf(t, 's30')
const zz2 = alive(t)[0]; assert.ok(zz2 && zz2.field === 'summon' && zz2.directSummoned, '召喚フィールドに、直接召喚として配置')
// 7) 勝利条件: 主キャラクターが全員倒されても、直接召喚されたユニットが生きていれば、戦闘は終わらない。倒されると終わる
for (const u of t.units) if (u.team === 'A' && u.field === 'main') u.alive = false
for (const u of t.units) if (u.team === 'A' && u.field === 'summon' && u.uid !== zz2.uid) u.alive = false
assert.equal(E.checkWinnerForTest(t), null, '直接召喚されたゼラエルが生きている間は、終わらない')
zz2.alive = false; assert.equal(E.checkWinnerForTest(t), 'B', '倒されると、相手の勝ち')
console.log('OK2')
