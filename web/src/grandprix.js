// Feel - グランプリ(常時開催の8人トーナメント)。サーバーの server/grandprix.js と同じ決まり。
//   30分ごとに新しい大会が始まる(大会の番号 tid = 時刻 ÷ 30分)。あなた + CPU7人。準々決勝 → 準決勝 → 決勝。勝ち抜き戦。
//   CPU同士の試合は、大会の番号から決まる(だれが見ても同じ結果)。あなたの試合だけ、実際に戦う。
export const GP_SLOT_MS = 30 * 60 * 1000
export const GP_LEVELS = [3, 4, 5] // 準々決勝 / 準決勝 / 決勝 のCPUのレベル
export const GP_ROUND_NAMES = ['準々決勝', '準決勝', '決勝']
export const GP_REWARD = [20, 60, 150, 300] // 勝った回数ごとの交易石(仮の数字。サーバーの値が正)
export const gpTidAt = (ms) => Math.floor(ms / GP_SLOT_MS)
export const gpEndsAt = (tid) => (tid + 1) * GP_SLOT_MS

const NAMES = ['ルミナ', 'ガレオ', 'セツナ', 'ヴァルド', 'ミレイユ', 'ロウガ', 'ノエル', 'カイゼル', 'アストレア', 'ユグ', 'ティナ', 'バルバロッサ', 'フィオナ', 'ジン', 'エルミナ', 'ゼクト', 'ソフィア', 'ライオネル', 'ミコト', 'ハーゲン', 'クレア', 'オルド', 'ナギサ', 'レヴィ']
function rng(seed) { // mulberry32
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// 大会の組み合わせ。progress = { tid, wins, lost } (あなたの成績。大会が違えば、まだ参加していない)
export function bracketOf(tid, progress) {
  const r = rng(tid * 2654435761)
  const pool = [...NAMES]
  const seats = []
  for (let i = 0; i < 8; i++) seats.push({ name: pool.splice(Math.floor(r() * pool.length), 1)[0], power: r() })
  const me = Math.floor(r() * 8)
  seats[me] = { name: 'あなた', power: 0.5, me: true }
  const mine = progress && progress.tid === tid ? progress : { wins: 0, lost: false, none: true }
  const rounds = []
  let cur = seats.map((s, i) => ({ ...s, seat: i }))
  for (let rd = 1; rd <= 3; rd++) {
    const matches = [], next = []
    for (let i = 0; i < cur.length; i += 2) {
      const a = cur[i], b = cur[i + 1]
      let winner
      if (!a || !b) winner = undefined
      else if (a.me || b.me) {
        const other = a.me ? b : a
        if (mine.none) winner = undefined // まだ参加していない: 結果は未定
        else if (mine.wins >= rd) winner = a.me ? a : b
        else if (mine.lost && mine.wins === rd - 1) winner = other
        else winner = undefined
      } else winner = rng(tid * 31 + rd * 7 + i)() < 0.5 + 0.35 * (a.power - b.power) ? a : b // 試合ごとに決める(あなたの成績で、ほかの試合の結果が変わらないように)
      matches.push({ a, b, winner })
      next.push(winner)
    }
    rounds.push(matches)
    cur = next
  }
  return { seats, rounds, meSeat: me }
}
// あなたの回戦(round: 1〜3)の相手。まだ決まらないとき(CPU同士の試合の結果待ち)は、同じ大会で決まる勝者
export function opponentOf(tid, round) {
  const b = bracketOf(tid, { tid, wins: round - 1, lost: false })
  const m = b.rounds[round - 1].find((x) => x.a && x.b && (x.a.me || x.b.me))
  if (!m) return null
  return m.a.me ? m.b : m.a
}
export const gpStatus = (progress, tid) => {
  if (!progress || progress.tid !== tid) return { state: 'none', round: 1 }
  if (progress.lost) return { state: 'out', round: progress.wins + 1, wins: progress.wins }
  if (progress.wins >= 3) return { state: 'champion', round: 3, wins: 3 }
  return { state: 'playing', round: progress.wins + 1, wins: progress.wins }
}
export const rankName = (wins) => ['初戦敗退', 'ベスト4', '準優勝', '優勝'][Math.min(3, wins)]

const KEY = 'feel.gp.local'
export const loadLocalGp = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null } catch { return null } }
export const saveLocalGp = (p) => { try { localStorage.setItem(KEY, JSON.stringify(p)) } catch { /* 保存できなくても、大会は続けられる */ } }
const RKEY = 'feel.gp.record'
export const loadGpRecord = () => { try { return { champion: 0, runner: 0, best4: 0, entered: 0, ...(JSON.parse(localStorage.getItem(RKEY)) || {}) } } catch { return { champion: 0, runner: 0, best4: 0, entered: 0 } } }
export const addGpRecord = (wins) => { // 大会が終わったときに1回だけ呼ぶ
  const r = loadGpRecord(); r.entered++; if (wins >= 3) r.champion++; else if (wins === 2) r.runner++; else if (wins === 1) r.best4++
  try { localStorage.setItem(RKEY, JSON.stringify(r)) } catch { /* 無視 */ }
  return r
}
