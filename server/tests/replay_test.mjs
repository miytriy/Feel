// リプレイ: 対人戦を最後まで進め、保存した記録から、同じ最後の盤面が再現できるか(Firestore は偽物)
import zlib from 'zlib'
import { loadRegistry } from '../pvp/registry.js'
import { Room, buildTeam } from '../pvp/room.js'
import { saveReplays } from '../pvp/record.js'
import { replayStates } from '../../web/src/battle/replay.js'
import { MAX_REPLAYS, sanitizeData, sanitizeMeta } from '../replay.js'
const reg = await loadRegistry()
const mains = reg.chars.filter((c) => !c.amulet && !c.id.startsWith('test_') && c.class === 'ニュートラル')
const mk = (a, b) => buildTeam(reg, { ids: mains.slice(a, b).map((c) => c.id), spells: [] }, { format: 'unlimited' })
let failed = 0; const ok = (c, m) => { if (!c) { failed++; console.log('NG', m) } else console.log('ok', m) }
const store = {}
const col = (path) => ({
  doc: (id) => ({ set: async (v) => { store[`${path}/${id}`] = v }, ref: null }),
  orderBy: () => ({ get: async () => ({ docs: Object.keys(store).filter((k) => k.startsWith(path + '/')).map((k) => ({ data: () => store[k], ref: { delete: async () => { delete store[k] } } })).sort((a, b) => b.data().t - a.data().t) }) }),
})
const db = { collection: (n) => ({ doc: (id) => ({ collection: (sub) => col(`${n}/${id}/${sub}`) }) }) }
const room = new Room({ code: 'RPL111', reg, send: () => {}, onEnd: () => {} })
room.join('u1', 'ミナ', mk(0, 3)); room.join('u2', 'ケン', mk(3, 6))
for (let i = 0; i < 4000 && room.phase === 'battle'; i++) { const side = room.actorSide(); room.step(side, reg.ai.chooseAction(room.state, 2, Math.random), true) }
ok(room.phase === 'done', '最後まで対戦が終わる')
await saveReplays(db, room, room.state.winner)
const keys = Object.keys(store)
ok(keys.length === 2, '2人のアカウントに1件ずつ残る')
const mine = store[keys.find((k) => k.includes('/u1/'))], theirs = store[keys.find((k) => k.includes('/u2/'))]
ok(mine.kind === 'pvp' && mine.opp === 'ケン' && theirs.opp === 'ミナ', '相手の名前')
ok(mine.side === 'A' && theirs.side === 'B', '自分の側')
ok(mine.result !== theirs.result || mine.result === 'draw', '勝ち負けが逆')
ok(sanitizeData(mine.data, mine.enc) != null, '中身が保存してよい大きさ')
const rec = JSON.parse(zlib.gunzipSync(Buffer.from(mine.data, 'base64')).toString())
const r = replayStates(rec)
const last = r.states.at(-1)
ok(r.ok && r.states.length === rec.actions.length + 1, `行動を全部入れ直せる(${rec.actions.length}手)`)
ok(last.winner === room.state.winner && last.turns === room.state.turns && JSON.stringify(last.units) === JSON.stringify(room.state.units), '最後の盤面が同じ')
ok(sanitizeData('x'.repeat(800000), 'gz') === null && sanitizeData('abc', 'zip') === null, '大きすぎる・知らない形式は断る')
ok(sanitizeMeta({ kind: 'x', result: 'zzz', side: 'C', level: 99 }, 1000).kind === 'cpu', 'metaを整える')
// 上限: 古いものから消える
for (let i = 0; i < MAX_REPLAYS + 3; i++) { room.players.A.uid = 'u3'; room.players.B.uid = 'u4'; await saveReplays(db, room, 'A'); await new Promise((r2) => setTimeout(r2, 2)) }
ok(Object.keys(store).filter((k) => k.includes('/u3/')).length === MAX_REPLAYS, `${MAX_REPLAYS}件を超えたら古いものが消える`)
console.log(failed ? `${failed}件NG` : '全部OK'); process.exit(failed ? 1 : 0)
