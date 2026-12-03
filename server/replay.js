// Feel サーバー - リプレイ(対戦の記録): 最初の盤面 + 行動 + 乱数の種 を、アカウントごとに残す
// 保存先: careers/{uid}/replays/{id}。一覧用の情報(meta)と、中身(data = gzip → base64 の文字列)を同じ文書に入れる。
// 中身はサーバーでは読まない(形と大きさだけ整える)。1人につき MAX_REPLAYS 件まで(古いものから消える)。
import zlib from 'zlib'

export const MAX_REPLAYS = 20
export const MAX_DATA = 700000 // 中身(文字数)の上限。Firestore の文書は1MBまで

const str = (v, n) => String(v ?? '').slice(0, n)
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : [])

// 一覧に出す情報を整える
export function sanitizeMeta(m, nowMs) {
  const t = Number.isFinite(Number(m?.t)) && Number(m.t) > 0 && Number(m.t) <= nowMs + 60000 ? Math.round(Number(m.t)) : nowMs
  return {
    t,
    kind: ['cpu', 'pvp'].includes(m?.kind) ? m.kind : 'cpu',
    side: m?.side === 'B' ? 'B' : 'A', // 再生するときの「自分」側
    result: ['win', 'lose', 'draw'].includes(m?.result) ? m.result : 'draw',
    level: Number.isFinite(Number(m?.level)) ? Math.max(0, Math.min(10, Math.round(Number(m.level)))) : 0,
    opp: str(m?.opp, 40),
    rounds: Number.isFinite(Number(m?.rounds)) ? Math.max(0, Math.min(10000, Math.round(Number(m.rounds)))) : 0,
    names: { A: list(m?.names?.A, 10).map((x) => str(x, 40)), B: list(m?.names?.B, 10).map((x) => str(x, 40)) },
  }
}

// 中身: 文字列で、大きすぎないこと。enc は 'gz'(gzip+base64) か 'json'
export function sanitizeData(d, enc) {
  if (typeof d !== 'string' || !d || d.length > MAX_DATA) return null
  if (!['gz', 'json'].includes(enc)) return null
  return { data: d, enc }
}

// サーバー(対人戦)が作るときの、中身の作り方: { init, seed, actions } → gzip + base64
export function packData(rec) {
  return zlib.gzipSync(Buffer.from(JSON.stringify(rec))).toString('base64')
}

// 1件を足して、古いものを消す。col = db.collection('careers').doc(uid).collection('replays')
export async function addReplay(col, meta, data, enc, id) {
  const doc = col.doc(id)
  await doc.set({ ...meta, id, data, enc })
  const snap = await col.orderBy('t', 'desc').get()
  const old = snap.docs.slice(MAX_REPLAYS)
  await Promise.all(old.map((d) => d.ref.delete()))
  return id
}

// 一覧(中身なし)
export async function listReplays(col) {
  const snap = await col.orderBy('t', 'desc').limit(MAX_REPLAYS).get()
  return snap.docs.map((d) => { const { data, enc, ...meta } = d.data(); return { ...meta, id: d.id } })
}
