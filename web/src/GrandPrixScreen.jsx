// グランプリ(常時開催の8人トーナメント)。30分ごとに新しい大会。CPU同士の試合は大会の番号で決まり、あなたの試合だけ実際に戦う。
import { useEffect, useState } from 'react'
import { C, FONT, DISPLAY } from './ui.js'
import { ScreenHeader } from './chrome.jsx'
import { GP_SLOT_MS, GP_LEVELS, GP_ROUND_NAMES, GP_REWARD, gpTidAt, gpEndsAt, bracketOf, opponentOf, gpStatus, rankName, loadGpRecord } from './grandprix.js'

const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

export default function GrandPrixScreen({ progress, loggedIn, rule, onStart, onClaim, onExit }) {
  const [now, setNow] = useState(() => Date.now())
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const tid = gpTidAt(now)
  const st = gpStatus(progress, tid)
  const b = bracketOf(tid, progress)
  const reward = (rule && rule.reward) || GP_REWARD
  const rec = loadGpRecord()
  // 前の大会の結果(まだ報酬を受け取っていないもの)
  const prev = progress && progress.tid !== tid ? progress : null
  const prevDone = prev && (prev.lost || prev.wins >= 3) && !prev.claimed && prev.wins > 0
  const mine = progress && progress.tid === tid ? progress : null
  const doneNow = mine && (mine.lost || mine.wins >= 3) && !mine.claimed && mine.wins > 0
  const claimable = loggedIn && (prevDone || doneNow)
  const claimWins = prevDone ? prev.wins : mine ? mine.wins : 0
  const opp = st.state === 'none' || st.state === 'playing' ? opponentOf(tid, st.round) : null
  const lv = GP_LEVELS[st.round - 1]
  const cell = (s, win, lose) => (
    <div style={{ padding: '6px 8px', border: `1px solid ${s && s.me ? C.player : C.line}`, background: win ? 'rgba(255,255,255,0.08)' : 'transparent', opacity: lose ? 0.45 : 1, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s ? s.name : '—'}</div>
  )
  const run = async (fn) => { setBusy(true); setMsg(''); try { setMsg(await fn()) } catch (e) { setMsg(`できませんでした: ${e.message}`) } setBusy(false) }
  return (
    <div className="theme-dark" style={{ minHeight: '100vh', background: C.paper, color: C.ink, fontFamily: FONT }}>
      <ScreenHeader title="グランプリ" onClose={onExit} />
      <div style={{ maxWidth: 860, margin: '0 auto', padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ fontFamily: DISPLAY, fontSize: 20, fontWeight: 700 }}>第{tid % 100000}回大会</div>
          <div data-testid="gp-timer" style={{ fontFamily: DISPLAY, color: C.mute }}>次の大会まで {mmss(gpEndsAt(tid) - now)}</div>
        </div>
        <div style={{ color: C.mute, fontSize: 13, margin: '4px 0 12px' }}>{GP_SLOT_MS / 60000}分ごとに開かれる、8人の勝ち抜き戦です。参加は無料。{loggedIn ? '順位に応じて交易石がもらえます。' : 'ログインすると、順位に応じて交易石がもらえます。'}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, alignItems: 'center' }}>
          {GP_ROUND_NAMES.map((n, i) => <div key={n} style={{ fontFamily: DISPLAY, fontSize: 12, letterSpacing: '0.1em', color: C.mute }}>{n}(CPU Lv.{GP_LEVELS[i]})</div>)}
          {[0, 1, 2].map((ri) => (
            <div key={ri} style={{ display: 'flex', flexDirection: 'column', gap: ri === 0 ? 6 : ri === 1 ? 30 : 90, justifyContent: 'center' }}>
              {b.rounds[ri].map((m, mi) => (
                <div key={mi} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {cell(m.a, m.winner && m.winner === m.a, m.winner && m.winner !== m.a)}
                  {cell(m.b, m.winner && m.winner === m.b, m.winner && m.winner !== m.b)}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div style={{ marginTop: 16, padding: 12, border: `1px solid ${C.line}` }}>
          {st.state === 'none' && <div>この大会にはまだ参加していません。初戦の相手は <b>{opp ? opp.name : 'CPU'}</b>(CPU Lv.{lv})。</div>}
          {st.state === 'playing' && <div>{GP_ROUND_NAMES[st.round - 1]}へ進出中。相手は <b>{opp ? opp.name : 'CPU'}</b>(CPU Lv.{lv})。</div>}
          {st.state === 'out' && <div>敗退しました({rankName(st.wins)})。次の大会まで待ちましょう。</div>}
          {st.state === 'champion' && <div>優勝しました!</div>}
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            {(st.state === 'none' || st.state === 'playing') && <button type="button" className="fx-pill" disabled={busy} onClick={() => onStart(tid, st.round)}>{st.state === 'none' ? '参加する' : '次の回戦へ'}</button>}
            {claimable && <button type="button" className="fx-pill" disabled={busy} onClick={() => run(async () => { const r = await onClaim(); return r && r.reward ? `交易石 +${r.reward}` : '受け取りました' })}>報酬を受け取る(交易石 {reward[Math.min(3, claimWins)]})</button>}
          </div>
          {msg && <div style={{ marginTop: 8, fontSize: 13, color: C.mute }}>{msg}</div>}
        </div>
        <div style={{ marginTop: 12, fontSize: 13, color: C.mute }}>戦績(この端末): 優勝 {rec.champion}回 / 準優勝 {rec.runner}回 / ベスト4 {rec.best4}回 / 参加 {rec.entered}回</div>
        <div style={{ marginTop: 6, fontSize: 12, color: C.mute }}>報酬: 初戦敗退 {reward[0]} / ベスト4 {reward[1]} / 準優勝 {reward[2]} / 優勝 {reward[3]}(交易石)。勝ち数が0のときは報酬なし。</div>
      </div>
    </div>
  )
}
