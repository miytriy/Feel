// 周回ステージの報酬: node server/tests/farm_test.mjs
import assert from 'node:assert/strict'
import { judgeFarmReward, farmTodayCounts } from '../rewards.js'
import { FARM_DAILY_LIMIT, FARM_AMOUNT } from '../../web/src/farm.js'
const T0 = Date.parse('2026-12-04T03:00:00Z')
const tk = (o = {}) => ({ id: 't', level: 3, stage: 'exp', startedAt: T0, ...o })
const at = T0 + 60 * 1000
let bad = 0
const ok = (c, m) => { if (!c) { bad++; console.log('NG', m) } else console.log('ok', m) }
let j = judgeFarmReward({ ticket: tk(), ticketId: 't', result: 'win', daily: null }, at)
ok(j.ok && j.amount === FARM_AMOUNT[3] && j.item === 'exp' && j.daily.counts.exp === 1, '勝つと、そのステージの素材がレベルに応じてもらえる')
ok(judgeFarmReward({ ticket: tk(), ticketId: 't', result: 'lose', daily: null }, at).amount === 0, '負けたら、もらえない')
ok(judgeFarmReward({ ticket: tk(), ticketId: 't', result: 'win', daily: null }, T0 + 5000).amount === 0, '短すぎる対戦は、もらえない')
ok(!judgeFarmReward({ ticket: tk(), ticketId: 'x', result: 'win', daily: null }, at).ok, '対戦券が違うと断る')
ok(!judgeFarmReward({ ticket: tk({ stage: 'zzz' }), ticketId: 't', result: 'win', daily: null }, at).ok, '知らないステージは断る')
let d = null
for (let i = 0; i < FARM_DAILY_LIMIT; i++) d = judgeFarmReward({ ticket: tk(), ticketId: 't', result: 'win', daily: d }, at).daily
j = judgeFarmReward({ ticket: tk(), ticketId: 't', result: 'win', daily: d }, at)
ok(j.amount === 0 && /上限/.test(j.reason), `1日${FARM_DAILY_LIMIT}回を超えると、もらえない`)
ok(judgeFarmReward({ ticket: tk({ stage: 'promo' }), ticketId: 't', result: 'win', daily: d }, at).amount > 0, '回数は、ステージごとに数える')
ok(judgeFarmReward({ ticket: tk({ startedAt: at + 23 * 3600 * 1000 }), ticketId: 't', result: 'win', daily: d }, at + 24 * 3600 * 1000).amount > 0, '翌日になると、また もらえる')
ok(farmTodayCounts(d, at).exp === FARM_DAILY_LIMIT && farmTodayCounts(d, at + 86400000).exp === undefined, '今日の回数は、翌日には空')
console.log(bad ? `NG ${bad}件` : 'OK: すべて合格'); process.exit(bad ? 1 : 0)
