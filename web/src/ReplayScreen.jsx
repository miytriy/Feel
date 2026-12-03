// Feel - リプレイ画面: 保存した対戦の一覧 → 選ぶと、戦闘画面で最初から自動で再生する
import { useEffect, useState } from 'react'
import { C, FONT, useIsDesktop, useRemembered } from './ui.js'
import { IconClose } from './icons.jsx'

const RES = { win: { label: '勝利', c: '#ffe600' }, lose: { label: '敗北', c: '#ff5a36' }, draw: { label: '引き分け', c: '#b4b4bb' } }
const fmtDate = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
const KIND = { cpu: 'CPU戦', pvp: '対人戦' }

export default function ReplayScreen({ onExit, fetchReplays, deleteReplay, onPlay }) {
  const desktop = useIsDesktop()
  const [list, setList] = useState([])
  const [status, setStatus] = useState('loading') // loading / ok / error
  const [err, setErr] = useState('')
  const [kind, setKind] = useRemembered('replay.kind', 'all') // all / cpu / pvp(最後に見ていたものに戻る)
  const [busy, setBusy] = useState(null) // 読みこみ中のid
  const [ask, setAsk] = useState(null) // 消す確認中のid
  useEffect(() => {
    let alive = true
    fetchReplays()
      .then((r) => { if (alive) { setList(r.replays || []); setStatus('ok') } })
      .catch((e) => { if (alive) { setErr(e.message); setStatus('error') } })
    return () => { alive = false }
  }, [fetchReplays])
  const shown = list.filter((r) => kind === 'all' || r.kind === kind)
  const play = async (r) => {
    setBusy(r.id); setErr('')
    try { await onPlay(r) } catch (e) { setErr(e.message || '再生できませんでした') } finally { setBusy(null) }
  }
  const remove = async (id) => {
    setAsk(null)
    try { await deleteReplay(id); setList((l) => l.filter((r) => r.id !== id)) } catch (e) { setErr(e.message) }
  }
  const pill = (on) => ({ border: `1px solid ${on ? '#ffe600' : '#3a3a40'}`, background: on ? '#ffe600' : 'transparent', color: on ? '#121212' : C.ink, padding: '6px 16px', fontFamily: FONT, fontSize: 13, fontWeight: 700, cursor: 'pointer' })
  return (
    <div className="theme-dark" style={{ minHeight: '100vh', background: '#050506', color: C.ink, fontFamily: FONT, padding: desktop ? '28px 48px' : '16px 16px 40px' }}>
      <div style={{ maxWidth: 760, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 1 }}>//<b style={{ color: '#ffe600' }}>リプレイ</b></div>
          <button type="button" onClick={onExit} aria-label="閉じる" style={{ background: 'none', border: 'none', color: C.ink, cursor: 'pointer', padding: 8 }}><IconClose /></button>
        </div>
        <div role="radiogroup" aria-label="絞り込み" style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          {[['all', 'すべて'], ['cpu', 'CPU戦'], ['pvp', '対人戦']].map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)} style={pill(kind === k)}>{label}</button>
          ))}
        </div>
        <div style={{ fontSize: 12, color: C.mute, marginBottom: 12 }}>直近の対戦が20戦まで残ります。ゲームの更新で、古いリプレイが再現できなくなることがあります。</div>
        {status === 'loading' && <div style={{ color: C.mute }}>読みこみ中…</div>}
        {status === 'error' && <div style={{ color: C.bad }}>読みこめませんでした: {err}</div>}
        {status === 'ok' && err && <div style={{ color: C.bad, marginBottom: 10 }}>{err}</div>}
        {status === 'ok' && !shown.length && <div style={{ color: C.mute }}>リプレイはまだありません。ログイン中に対戦すると、自動で残ります。</div>}
        <div style={{ display: 'grid', gap: 8 }}>
          {shown.map((r) => {
            const res = RES[r.result] || RES.draw
            const mine = r.names?.[r.side || 'A'] || [], foe = r.names?.[r.side === 'B' ? 'A' : 'B'] || []
            return (
              <div key={r.id} style={{ border: '1px solid #2a2a30', borderLeft: `4px solid ${res.c}`, background: '#0c0c0f', padding: '10px 12px', display: 'flex', gap: 10, alignItems: 'center' }}>
                <button type="button" onClick={() => play(r)} disabled={busy != null} data-testid="replay-item" style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'none', border: 'none', color: C.ink, cursor: 'pointer', fontFamily: FONT, padding: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 800 }}><span style={{ color: res.c }}>{res.label}</span> <span style={{ color: C.mute, fontWeight: 400, fontSize: 12 }}>{KIND[r.kind] || ''}{r.kind === 'cpu' && r.level ? ` Lv.${r.level}` : ''}{r.opp ? ` ・ ${r.opp}` : ''} ・ {r.rounds}R ・ {fmtDate(r.t)}</span></div>
                  <div style={{ fontSize: 12, color: C.mute, marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mine.join('・')} <span style={{ color: '#ff5a36' }}>vs</span> {foe.join('・')}</div>
                  {busy === r.id && <div style={{ fontSize: 12, color: '#ffe600', marginTop: 3 }}>準備中…</div>}
                </button>
                {ask === r.id
                  ? <><button type="button" onClick={() => remove(r.id)} style={pill(true)}>消す</button><button type="button" onClick={() => setAsk(null)} style={pill(false)}>やめる</button></>
                  : <button type="button" onClick={() => setAsk(r.id)} aria-label="このリプレイを消す" style={{ ...pill(false), padding: '4px 10px', fontSize: 12 }}>削除</button>}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
