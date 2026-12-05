// 周回ステージの報酬: node server/tests/farm_test.mjs
import assert from 'node:assert/strict'
import { judgeFarmReward } from '../rewards.js'
import { farmDrops, FARM_COST, FARM_LEVELS, SANITY_MAX, SANITY_REGEN_SEC, sanityNow, sanitySpend } from '../../web/src/farm.js'
const T0 = Date.parse('2026-12-04T03:00:00Z')
const tk = (o = {}) => ({ id: 't', level: 3, stage: 'exp', startedAt: T0, ...o })
const at = T0 + 60 * 1000
let bad = 0
const ok = (c, m) => { if (!c) { bad++; console.log('NG', m) } else console.log('ok', m) }
let j = judgeFarmReward({ ticket: tk(), ticketId: 't', result: 'win', }, at)
ok(j.ok && j.drops.exp2 === 3 && j.drops.exp1 === 3 && j.drops.credit === 2000, '勝つと、そのステージの素材がレベルに応じてもらえる(経験値 Stage III = 中級3 + 初級3 + クレジット2,000)')
ok(judgeFarmReward({ ticket: tk(), ticketId: 't', result: 'lose', }, at).drops.exp2 == null, '負けたら、もらえない')
ok(judgeFarmReward({ ticket: tk(), ticketId: 't', result: 'win', }, T0 + 5000).drops.exp2 == null, '短すぎる対戦は、もらえない')
ok(!judgeFarmReward({ ticket: tk(), ticketId: 'x', result: 'win', }, at).ok, '対戦券が違うと断る')
ok(!judgeFarmReward({ ticket: tk({ stage: 'zzz' }), ticketId: 't', result: 'win', }, at).ok, '知らないステージは断る')
for (let i = 0; i < 50; i++) j = judgeFarmReward({ ticket: tk(), ticketId: 't', result: 'win' }, at)
ok(j.drops.exp2 === 3, '何回でも、もらえる(回数の制限なし)')
// 理性
const S0 = Date.parse('2026-12-04T03:00:00Z')
ok(sanityNow(null, S0) === SANITY_MAX, '新規は満タン')
let st = sanitySpend(null, 30, S0)
ok(st && sanityNow(st, S0) === SANITY_MAX - 30, '使うと減る')
ok(sanityNow(st, S0 + SANITY_REGEN_SEC * 1000 * 5 + 1000) === SANITY_MAX - 25, '時間で回復する')
ok(sanityNow(st, S0 + 10 * 86400000) === SANITY_MAX, '上限を超えて増えない')
let t2 = { v: 10, at: S0 }
ok(sanitySpend(t2, 15, S0 + 3 * SANITY_REGEN_SEC * 1000) === null, '足りないと使えない')
const sp = sanitySpend({ v: 10, at: S0 }, 5, S0 + 90 * 1000) // 途中の端数
ok(sp.v === 5 && sp.at === S0, '回復の途中の端数を失わない')
ok(sanitySpend({ v: 20, at: S0 }, 20, S0).v === 0, 'ちょうど使い切れる')
for (const n of FARM_LEVELS) ok(FARM_COST[n] > 0 && FARM_COST[n] <= SANITY_MAX, `Lv${n}の消費がある`)
console.log(bad ? `NG ${bad}件` : 'OK: すべて合格'); process.exit(bad ? 1 : 0)
