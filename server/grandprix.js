// グランプリ(常時開催の8人トーナメント)の決まりごと。サーバーとアプリで同じ数字を使う(web/src/grandprix.js)。
//   30分ごとに新しい大会が始まる(大会の番号 tid = 時刻 ÷ 30分)。参加者は、あなた + CPU7人。勝ち抜き戦: 準々決勝 → 準決勝 → 決勝(3回勝てば優勝)
//   CPUは、ラウンドが進むほど強くなる(Lv.3 → Lv.4 → Lv.5)。報酬は、順位(何回勝ったか)で決まる。参加は無料
export const GP = {
  SLOT_MS: 30 * 60 * 1000,
  LEVELS: [3, 4, 5], // 準々決勝 / 準決勝 / 決勝 の、CPUのレベル
  REWARD: [20, 60, 150, 300], // 勝った回数(0〜3)ごとの交易石(仮の数字)
}
export const gpTidAt = (nowMs) => Math.floor(nowMs / GP.SLOT_MS)
const finished = (p) => !!p && (p.lost || p.wins >= GP.LEVELS.length)

// 対戦を始める(round: 1〜3)。progress = ユーザーの gp { tid, wins, lost, claimed }
export function judgeGpStart({ gp, progress, nowMs }) {
  const tid = gp && gp.tid, round = gp && gp.round
  if (!Number.isInteger(tid) || !Number.isInteger(round) || round < 1 || round > GP.LEVELS.length) return { ok: false, error: 'グランプリの指定が正しくありません' }
  const cur = gpTidAt(nowMs)
  if (tid !== cur && tid !== cur - 1) return { ok: false, error: 'この大会は終了しています' } // 終わった直後(1つ前)までは、続きを戦える
  if (finished(progress) && !progress.claimed && progress.tid !== tid) return { ok: false, error: '前の大会の報酬を、先に受け取ってください' }
  const same = progress && progress.tid === tid
  if (round === 1) {
    if (same && (progress.wins > 0 || progress.lost)) return { ok: false, error: 'この大会には、もう参加しています' }
    return { ok: true, progress: { tid, wins: 0, lost: false, claimed: false } }
  }
  if (!same || progress.lost || progress.wins !== round - 1) return { ok: false, error: 'この回戦には、まだ進めません' }
  return { ok: true, progress }
}

// 対戦が終わった。ticket = { id, gp: { tid, round }, startedAt }
export function judgeGpFinish({ ticket, ticketId, result, progress }, nowMs, cfg = { minSec: 30, maxMin: 120 }) {
  if (!ticket || ticket.id !== ticketId || !ticket.gp) return { ok: false, error: '対戦の記録が見つかりません' }
  if (!progress || progress.tid !== ticket.gp.tid) return { ok: false, error: 'グランプリの記録が見つかりません' }
  if (result !== 'win') return { ok: true, progress: { ...progress, lost: true }, reason: '敗退しました' }
  const elapsed = (nowMs - ticket.startedAt) / 1000
  if (elapsed < cfg.minSec) return { ok: true, progress, reason: '対戦が短すぎるため、勝利になりません' }
  if (elapsed > cfg.maxMin * 60) return { ok: true, progress, reason: '時間が経ちすぎたため、勝利になりません' }
  if (progress.wins !== ticket.gp.round - 1) return { ok: true, progress, reason: 'この回戦は、すでに終わっています' }
  return { ok: true, progress: { ...progress, wins: progress.wins + 1 }, reason: '' }
}

export function judgeGpClaim({ progress }) {
  if (!progress) return { ok: false, error: '参加した大会がありません' }
  if (!finished(progress)) return { ok: false, error: '大会が、まだ終わっていません' }
  if (progress.claimed) return { ok: false, error: '報酬は受け取り済みです' }
  return { ok: true, amount: GP.REWARD[Math.min(progress.wins, GP.REWARD.length - 1)] || 0 }
}
