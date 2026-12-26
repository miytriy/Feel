// 編成ガイド用: アクティブなユーザー(最近、編成を保存した人)の編成を集計して、人気のある編成を返す。
// 同じキャラの組み合わせ(順番は関係ない)を、1人1回ずつ数える。スペルは、その編成でいちばん多く選ばれた組み合わせを添える。
import { loadRegistry } from './pvp/registry.js'
import { toMillis } from './rewards.js'

const MAX_PARTIES = 12 // web/src/battle/parties.js と同じ
const FORMATS = ['rotation', 'unlimited', 'infinity'] // PARTY_FORMATS の順
export const ACTIVE_DAYS = 30
const TTL_MS = 10 * 60 * 1000
const TOP = 5
const MIN_USERS = 1

let cache = null

export function tally(users, charById, nowMs) {
  const since = nowMs - ACTIVE_DAYS * 86400000
  const acc = {} // format -> class -> key -> { ids, users:Set, spells: Map }
  let active = 0
  for (const u of users) {
    const t = toMillis(u.updatedAt)
    const list = u.parties && Array.isArray(u.parties.list) ? u.parties.list : null
    if (!list || (t && t < since)) continue
    active++
    list.forEach((p, flat) => {
      const fmt = FORMATS[Math.floor(flat / MAX_PARTIES)]
      if (!fmt || !p || !Array.isArray(p.ids)) return
      const ids = p.ids.filter(Boolean)
      const defs = ids.map((id) => charById.get(id))
      if (!ids.length || defs.some((d) => !d)) return
      const cls = defs.map((d) => d.class).find((k) => k && k !== 'ニュートラル')
      if (!cls) return
      const key = [...ids].sort().join('|')
      const slot = (((acc[fmt] ||= {})[cls] ||= {})[key] ||= { ids: [...ids].sort(), users: new Set(), spells: new Map() })
      slot.users.add(u.uid)
      const sk = (Array.isArray(p.spellIds) ? p.spellIds : []).join('|')
      slot.spells.set(sk, (slot.spells.get(sk) || 0) + 1)
    })
  }
  const formats = {}
  for (const [fmt, byCls] of Object.entries(acc)) {
    formats[fmt] = { classes: {} }
    for (const [cls, byKey] of Object.entries(byCls)) {
      const arr = Object.values(byKey).filter((s) => s.users.size >= MIN_USERS)
        .sort((a, b) => b.users.size - a.users.size).slice(0, TOP)
        .map((s) => ({ ids: s.ids, users: s.users.size, spells: ([...s.spells.entries()].sort((a, b) => b[1] - a[1])[0][0] || '').split('|').filter(Boolean) }))
      if (arr.length) formats[fmt].classes[cls] = arr
    }
  }
  return { generatedAt: nowMs, activeDays: ACTIVE_DAYS, activeUsers: active, formats }
}

export async function popularParties(db, nowMs = Date.now()) {
  if (cache && nowMs - cache.at < TTL_MS) return cache.data
  const reg = await loadRegistry()
  const snap = await db.collection('users').select('parties', 'updatedAt').get()
  const users = snap.docs.map((d) => ({ uid: d.id, ...d.data() }))
  const data = tally(users, reg.charById, nowMs)
  cache = { at: nowMs, data }
  return data
}
