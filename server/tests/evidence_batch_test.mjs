// 新しい【証拠】アミュレットが一気に複数出たとき: 全員が出てから、最後に出たもの以外が消滅し、最後に出たものの証拠が増える。node server/tests/evidence_batch_test.mjs
import assert from 'node:assert/strict'
import { loadRegistry } from '../pvp/registry.js'
const reg = await loadRegistry(); const E = reg.engine
const N = reg.chars.find((c) => c.id === 'nightmare_10_01'); const S = reg.spells.find((s) => s.id === 'nightmare_spell_05')
const dm = { id: 'dm', name: 'ダミー', class: 'ニュートラル', rarity: 'gold', stats: { hp: 99999, atk: 1, def: 0, spd: 1 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
const sp = E.createBattle([N], [dm], { record: true }); sp.spells.A = [{ slot: 'sp0', id: S.id, name: S.name, cost: S.cost, baseDesc: S.desc, desc: S.desc, baseEffects: S.effects, effects: S.effects, log: S.log, enhance: S.enhance, used: false }]
sp.mp.A = 5; sp.round = 10
const acts = E.legalActions(sp).filter((a) => a.type === 'spell')
const ev = (st) => st.units.filter((u) => u.team === 'A' && u.alive && u.isAmulet && (u.keywords || []).includes('evidence'))
// 場に、すでに証拠アミュレットが1つある状態から、エンハンス(2つ一気に)
const s1 = E.applyAction(JSON.parse(JSON.stringify(sp)), acts.find((a) => !a.enhance)); assert.equal(ev(s1).length, 1)
s1.mp.A = 5; s1.spells.A[0].used = false
const a2 = E.legalActions(s1).filter((a) => a.type === 'spell').find((a) => a.enhance)
const n0 = (s1.events || []).length
const s2 = E.applyAction(JSON.parse(JSON.stringify(s1)), a2)
const alive = ev(s2); assert.equal(alive.length, 1, '証拠アミュレットは最後の1つだけ残る'); assert.equal(alive[0].evidenceCount, 3, '合計(1+2)が、残った1つに入る'); assert.equal(s2.evidence.A, 3)
const last = alive[0]
const isEv = (id) => (s2.units.find((u) => u.uid === id)?.keywords || []).includes('evidence')
const evs = (s2.events || []).filter((e) => ['summon', 'vanish', 'merge'].includes(e.type) && (e.type !== 'summon' || isEv(e.target))).map((e) => e.type + (e.target ? ':' + e.target : ''))
console.log(evs.join(' → '))
const firstVanish = evs.findIndex((x) => x.startsWith('vanish')); const lastSummon = evs.map((x) => x.startsWith('summon')).lastIndexOf(true)
assert.ok(firstVanish > lastSummon, '消滅は、すべての【証拠】アミュレットの召喚のあと: ' + evs.join(' ')); assert.ok(evs.filter((x) => x.startsWith('summon')).length >= 2, '2つ以上召喚')
assert.ok(evs.filter((x) => x.startsWith('merge')).every((x) => x === 'merge:' + last.uid), '数が増えるのは、最後に出たもの')
console.log('ok 一気に出た証拠アミュレット: 最後に出たものだけ残り、証拠は', last.evidenceCount)
