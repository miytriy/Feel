// Feel - 人事: レベルの表示(LvX/Y とバー)・昇進の確認(虫眼鏡)・レベルアップ/昇進の全画面
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { C, DISPLAY } from './ui.js'
import { StatIcon } from './icons.jsx'
import { capOf, maxLevel, promoCost, promoCredit, MAX_PROMO, EXP_ITEMS, cumExp, levelAtExp, levelUp, autoUse, growStats, speedRate, skillCap, MAX_SKILL_LV, SPEED_MAX_TIER } from './growth.js'
import { itemName } from './farm.js'
import { Emblem } from './emblem.jsx'
import { artOf, ArtImg } from './charArt.jsx'

const num = (n) => Math.round(Number(n) || 0).toLocaleString('ja-JP')
const TIER = { exp1: '#4fa86b', exp2: '#4a86d6', exp3: '#a05be0', promo: '#e0a73c' } // 素材の色(初級・中級・上級)

// いまのレベルの最大値(Y)までの進み具合 0〜1
export const levelFrac = (expNow, lvCap) => Math.max(0, Math.min(1, expNow / Math.max(1, cumExp(lvCap))))

// ---- 「Lv X/Y」とバー(バーの右上に虫眼鏡)。バーは transform だけで動かす ----
export function LevelBar({ lv, cap, frac, onInfo, dur = 0 }) {
  return (
    <div className="jg-lv" data-testid="jg-lv">
      <div className="jg-lv-h">
        <b data-testid="sum-level">Lv.{lv}<i>/{cap}</i></b>
        <button type="button" className="jg-mag" data-testid="jg-promo-info" aria-label="昇進の進捗を見る" onClick={onInfo}>
          <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="10" cy="10" r="6.2" /><path d="M15 15l6 6" /></svg>
        </button>
      </div>
      <div className="jg-bar"><i style={{ transform: `scaleX(${frac})`, transition: dur ? `transform ${dur}ms cubic-bezier(0.25, 0.8, 0.3, 1)` : 'none' }} /></div>
    </div>
  )
}

// ---- 昇進の進捗(虫眼鏡): いまの昇進・必要素材・報酬 ----
export function PromoInfo({ c, promoN, lv, materials, onClose }) {
  const have = materials.promo || 0, credit = materials.credit || 0
  return createPortal(
    <div className="jg-back" data-testid="jg-promo-pop" onClick={onClose}>
      <div className="jg-pop" onClick={(e) => e.stopPropagation()}>
        <div className="jg-pop-h"><b>昇進の進捗</b><span>{c.name}</span><button type="button" aria-label="閉じる" onClick={onClose}>✕</button></div>
        <div className="jg-pop-now">いま: 昇進 <b>{promoN}</b>/{MAX_PROMO}回 ・ Lv.{lv}/{capOf(promoN)}</div>
        {Array.from({ length: MAX_PROMO }, (_, i) => {
          const done = promoN > i, next = promoN === i
          return (
            <div key={i} className={`jg-step${done ? ' done' : next ? ' next' : ''}`} data-testid={`jg-promo-${i + 1}`}>
              <div className="t"><b>昇進 {i + 1}</b><em>{done ? '済み' : next ? (lv >= capOf(i) ? '昇進できます' : `Lv.${capOf(i)}で昇進できます`) : '未'}</em></div>
              <div className="r">必要: <u>{itemName('promo')} {promoCost(i)}個{next ? `(所持 ${have})` : ''}</u> ・ <u>クレジット {num(promoCredit(i))}{next ? `(所持 ${num(credit)})` : ''}</u></div>
              <div className="r">報酬: <u>最大レベル Lv.{capOf(i)} → Lv.{capOf(i + 1)}</u> ・ <u>基礎速度 {Math.round(speedRate(i) * 100)}% → {Math.round(speedRate(i + 1) * 100)}%</u></div>
            </div>
          )
        })}
        <div className="jg-pop-n">昇進するたびに、基礎速度が上がります(昇進{SPEED_MAX_TIER - 1}回で100%)。スキルレベルの上限は、キャラクターのレベルで上がります。</div>
      </div>
    </div>, document.body)
}

// ---- レベルアップ・昇進の全画面 ----
export function GrowthScreen({ c, lv, promoN, expNow, materials, onLevelUp, onPromote, onFarm, onClose }) {
  const id = c.id
  const cap = capOf(promoN)
  const promoting = lv >= cap && lv < maxLevel() // Lvが上限 → 昇進(経験値素材は隠して、昇進素材を出す)
  const maxed = lv >= maxLevel()
  const [use, setUse] = useState({})
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [quick, setQuick] = useState(false) // クイックレベルアップ: 上限まで、素材を自動で選ぶ
  // バーと数字は別に持つ: レベルアップのあと、バーが進みきってから数字が変わる
  const [numExp, setNumExp] = useState(expNow), [numPromo, setNumPromo] = useState(promoN), [barExp, setBarExp] = useState(expNow)
  const pending = useRef(false), timer = useRef(null)
  useEffect(() => {
    if (!pending.current) { setNumExp(expNow); setNumPromo(promoN); setBarExp(expNow); return }
    setBarExp(expNow)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { setNumExp(expNow); setNumPromo(promoN); pending.current = false }, 1000)
  }, [expNow, promoN])
  useEffect(() => () => clearTimeout(timer.current), [])

  const mats = materials
  const dataNow = { promo: { [id]: numPromo }, exp: { [id]: numExp } }
  const lvNow = Math.min(levelAtExp(numExp), capOf(numPromo))
  const capNow = capOf(numPromo)
  const room = cumExp(capNow) - numExp
  const gain = EXP_ITEMS.reduce((a, it) => a + (use[it.id] || 0) * it.exp, 0)
  const res = !promoting && !maxed && gain > 0 ? levelUp(dataNow, id, use, mats) : null
  const lvAfter = res && !res.error ? res.lv : lvNow
  const gr = (l, p) => growStats(c.stats, { lv: l, promo: p })
  const left = gr(lvNow, numPromo)
  const nextPromo = promoting ? numPromo + 1 : numPromo
  const right = gr(lvAfter, nextPromo)
  const credit = mats.credit || 0
  const costCredit = promoting ? promoCredit(numPromo) : res && !res.error ? res.credit : 0
  const promoHave = mats.promo || 0, promoNeed = promoCost(numPromo)

  const total = (k) => (use[k] || 0)
  const tap = (it) => setUse((u) => {
    if ((u[it.id] || 0) >= (mats[it.id] || 0)) return u
    if (gain >= room) return u // もう上限まで入る(これ以上は、あふれるだけ)
    return { ...u, [it.id]: (u[it.id] || 0) + 1 }
  })
  const untap = (it) => setUse((u) => ({ ...u, [it.id]: Math.max(0, (u[it.id] || 0) - 1) }))
  const auto = () => setUse(autoUse(dataNow, id, mats))
  useEffect(() => { if (quick && !promoting && !maxed) setUse(autoUse({ promo: { [id]: numPromo }, exp: { [id]: numExp } }, id, mats)); else if (!quick) setUse({}) }, [quick, numExp, numPromo]) // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (fn) => { if (busy) return; setBusy(true); setMsg(''); pending.current = true; try { await fn(); setUse({}) } catch (e) { pending.current = false; setMsg(e.message || '失敗しました') } finally { setBusy(false) } }
  const confirm = () => run(promoting ? () => onPromote(id) : () => onLevelUp(id, use))
  const canGo = !busy && (promoting ? onPromote && promoHave >= promoNeed && credit >= costCredit : onLevelUp && !!res && !res.error && credit >= costCredit)
  const label = maxed ? '最大レベルです' : promoting ? '昇進' : 'レベルアップ'
  const Row = ({ k, label: lb, a, b }) => (
    <div className="jg-sr" data-testid={`jg-stat-${k}`}><span><StatIcon stat={k} style={{ verticalAlign: '-0.14em', marginRight: 8 }} />{lb}</span><b>{num(a)}</b><em>→</em><b className={b > a ? 'up' : ''}>{num(b)}{b > a ? <u>▲</u> : null}</b></div>
  )
  const tiles = promoting ? [{ id: 'promo', fixed: true, need: promoNeed }] : EXP_ITEMS
  return createPortal(
    <div className="jg-full" data-testid="jg-full">
      <div className="jg-hd">
        <div className="jg-ttl"><small>{promoting ? '昇進' : 'レベルアップ'}</small><b>{c.name}</b></div>
        <span className="jg-cr" data-testid="jg-credit"><i>¢</i>{num(credit)}</span>
        <button type="button" className="jg-bk" aria-label="戻る" onClick={onClose}><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 7L4 12l5 5" /><path d="M4 12h11a5 5 0 0 1 0 10h-3" /></svg></button>
      </div>
      <div className="jg-fig" aria-hidden="true">{artOf(c.id) ? <ArtImg id={c.id} /> : <div className="pl"><Emblem seed={c.id} /></div>}</div>
      <div className="jg-side">
      <div className="jg-mid">
        <div className="jg-pips" data-testid="jg-pips" aria-label={`昇進 ${numPromo} → ${nextPromo}`}>
          <span>{Array.from({ length: MAX_PROMO }, (_, i) => <i key={i} className={i < numPromo ? 'on' : ''}>◆</i>)}</span>
          <span>{Array.from({ length: MAX_PROMO }, (_, i) => <i key={i} className={i < nextPromo ? 'on' : i === numPromo && promoting ? 'new' : ''}>◆</i>)}</span>
        </div>
        <div className="jg-lvrow"><b data-testid="jg-lv-now">Lv. {lvNow}<i>/{capNow}</i></b><span className="jg-arr">»</span><b className="jg-to" data-testid="jg-lv-after">Lv. {promoting ? lvNow : lvAfter}<i>/{promoting ? capOf(nextPromo) : capNow}</i></b></div>
        {!promoting && !maxed && <div className="jg-exp" data-testid="jg-exp">{gain > 0 && <u>+{num(Math.min(gain, room))}</u>} 経験値 {num(numExp - cumExp(lvNow))}/{num(cumExp(Math.min(lvNow + 1, 50)) - cumExp(lvNow))}</div>}
        <div className="jg-bar big"><i style={{ transform: `scaleX(${levelFrac(barExp, capNow)})`, transition: 'transform 900ms cubic-bezier(0.25, 0.8, 0.3, 1)' }} />{res && !res.error && <s style={{ transform: `scaleX(${levelFrac(Math.min(cumExp(capNow), numExp + gain), capNow)})` }} />}</div>
        <div className="jg-stats">
          <Row k="hp" label="HP" a={left.hp} b={right.hp} />
          <Row k="atk" label="攻撃力" a={left.atk} b={right.atk} />
          <Row k="def" label="防御力" a={left.def} b={right.def} />
          {promoting && <Row k="spd" label="基礎速度" a={left.spd} b={right.spd} />}
        </div>
        {!promoting && !maxed && gain > room && <div className="jg-gain" data-testid="jg-gain">経験値 +{num(Math.min(gain, room))}{gain > room ? `(あふれ ${num(gain - room)} は初級素材で返ります)` : ''}</div>}
        {msg && <div className="jg-msg">{msg}</div>}
      </div>
      <div className="jg-bottom">
        <div className="jg-mt"><span>{promoting ? '昇進素材' : '消費素材'}</span>{!promoting && !maxed && <label className="jg-qk"><span>クイックレベルアップ</span><input type="checkbox" data-testid="jg-quick" checked={quick} onChange={(e) => setQuick(e.target.checked)} /><i /></label>}{!promoting && !maxed && <button type="button" className="jg-auto" data-testid="jg-auto" disabled={busy || !EXP_ITEMS.some((it) => (mats[it.id] || 0) > 0)} onClick={auto}>自動選択</button>}</div>
        {!maxed && (
          <div className="jg-tiles">
            {tiles.map((it) => {
              const have = mats[it.id] || 0, n = it.fixed ? it.need : total(it.id)
              const sel = !it.fixed && n > 0
              return (
                <button key={it.id} type="button" className={`jg-tile${it.fixed ? ' fix' : ''}${sel ? ' sel' : ''}${it.fixed && have < it.need ? ' lack' : ''}`} style={{ '--tc': TIER[it.id] }} data-testid={`jg-tile-${it.id}`} disabled={busy || it.fixed || have < 1} onClick={() => tap(it)}>
                  {sel && <span className="jg-minus" role="button" aria-label="ひとつ減らす" data-testid={`jg-minus-${it.id}`} onClick={(e) => { e.stopPropagation(); untap(it) }}>−</span>}
                  <span className="jg-st">{'★'.repeat(it.id === 'exp1' ? 2 : it.id === 'exp2' ? 3 : 4)}</span>
                  <b>{itemName(it.id).replace('経験値素材', '経験値')}</b>
                  {!it.fixed && <small>+{num(it.exp)}</small>}
                  <em>{it.fixed ? `${have}/${it.need}` : `${n}/${num(have)}`}</em>
                </button>
              )
            })}
          </div>
        )}
        <div className="jg-row">
          {onFarm && !maxed && <button type="button" className="jg-get" data-testid="jg-get" onClick={() => onFarm(promoting ? 'promo' : 'exp')}>クイック獲得 ▸</button>}
          <div className="jg-cost"><span>{promoting ? '昇進' : '消費'}クレジット</span><b data-testid="jg-cost"><i>¢</i>×{num(costCredit)}</b></div>
        </div>
        <button type="button" className="jg-go" data-testid="jg-go" disabled={!canGo || maxed} onClick={confirm}>{label}</button>
        {!maxed && !canGo && !busy && <div className="jg-why">{promoting ? (promoHave < promoNeed ? `昇進素材が足りません(${promoNeed}個必要)` : credit < costCredit ? 'クレジットが足りません' : '') : gain <= 0 ? '使う素材を選んでください' : credit < costCredit ? 'クレジットが足りません' : ''}</div>}
      </div>
      </div>
      <style>{CSS}</style>
    </div>, document.body)
}

export const CSS = `
.jg-exp { color: #9ab; font-size: 18px; } .jg-exp u { text-decoration: none; color: #7fe0b0; margin-right: 8px; }
.jg-pips { display: flex; justify-content: space-between; margin: 2px 0 6px; color: #555; font-size: 20px; } .jg-pips span { display: flex; gap: 6px; } .jg-pips .on { color: #f1c75a; } .jg-pips .new { color: #fff; text-shadow: 0 0 10px #ffd86a; }
.jg-st { color: #f1c75a; font-size: 11px; letter-spacing: 1px; }
.jg-qk { order: 1; margin-left: auto; display: inline-flex; align-items: center; gap: 8px; cursor: pointer; color: #ddd; } .jg-qk input { position: absolute; opacity: 0; } .jg-qk i { width: 46px; height: 24px; border-radius: 999px; background: #3a3b44; position: relative; transition: background 0.2s; } .jg-qk i::after { content: ''; position: absolute; left: 3px; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: transform 0.2s; } .jg-qk input:checked + i { background: ${C.player}; } .jg-qk input:checked + i::after { transform: translateX(22px); }
.jg-mt::after { order: 2 !important; display: none; } .jg-auto { order: 3 !important; }
.jg-get { border: 1px solid rgba(255,255,255,0.4); background: rgba(255,255,255,0.06); color: #fff; border-radius: 999px; padding: 8px 18px; cursor: pointer; font-size: 15px; font-family: inherit; }
.jg-lv { margin-top: 12px; background: rgba(0,0,0,0.78); padding: 12px 18px 16px; }
.jg-lv-h { display: flex; align-items: center; justify-content: space-between; }
.jg-lv-h b { font-family: ${DISPLAY}; font-size: 34px; } .jg-lv-h b i { font-style: normal; font-size: 24px; color: #c9c9ce; }
.jg-mag { border: 0; background: transparent; color: #fff; padding: 4px; cursor: pointer; line-height: 0; opacity: 0.9; }
.jg-mag:hover, .jg-mag:focus-visible { color: ${C.player}; outline: none; }
.jg-bar { position: relative; height: 14px; background: rgba(255,255,255,0.16); overflow: hidden; margin-top: 8px; }
.jg-bar > i { position: absolute; inset: 0; background: ${C.player}; transform-origin: left center; will-change: transform; }
.jg-bar > s { position: absolute; inset: 0; background: rgba(255,255,255,0.45); transform-origin: left center; }
.jg-bar.big { height: 12px; margin: 10px 0 24px; }
.jg-back { position: fixed; inset: 0; z-index: 90; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; padding: 16px; }
.jg-pop { width: min(560px, 100%); max-height: 90vh; overflow: auto; background: #15161a; color: #fff; border: 1px solid #3a3b44; padding: 16px 18px; font-size: 15px; }
.jg-pop-h { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; } .jg-pop-h b { font-size: 19px; } .jg-pop-h span { color: #aaa; } .jg-pop-h button { margin-left: auto; border: 0; background: transparent; color: #fff; font-size: 20px; cursor: pointer; }
.jg-pop-now { margin: 6px 0 12px; color: #ddd; } .jg-pop-now b { color: ${C.player}; }
.jg-step { border-left: 4px solid #3a3b44; padding: 6px 12px; margin-bottom: 8px; background: rgba(255,255,255,0.04); }
.jg-step.done { border-left-color: #4fa86b; opacity: 0.7; } .jg-step.next { border-left-color: ${C.player}; }
.jg-step .t { display: flex; justify-content: space-between; } .jg-step .t em { font-style: normal; color: #bbb; font-size: 14px; } .jg-step .r { font-size: 14px; color: #cfcfd6; margin-top: 3px; } .jg-step u { text-decoration: none; }
.jg-pop-n { margin-top: 8px; font-size: 13px; color: #9a9aa3; }
.jg-full { position: fixed; inset: 0; z-index: 80; color: #fff; background: radial-gradient(ellipse at 30% 10%, #1d2740 0%, #0b0d14 60%, #05060a 100%); font-family: ${DISPLAY}; padding: 14px 16px calc(16px + env(safe-area-inset-bottom)); box-sizing: border-box; overflow-y: auto; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(90px, 20vh) 1fr; gap: 6px; }
.jg-hd { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; min-width: 0; } .jg-cr { flex: 0 0 auto; padding: 5px 12px !important; font-size: 17px !important; }
.jg-ttl { margin-right: auto; display: flex; flex-direction: column; } .jg-ttl small { color: #9fb0d0; font-size: 14px; } .jg-ttl b { font-size: 20px; font-weight: 700; } .jg-ttl { min-width: 0; } .jg-ttl b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.jg-fig { display: grid; place-items: center; min-height: 0; overflow: hidden; } .jg-fig .pl { height: 100%; max-height: 360px; aspect-ratio: 3 / 4; display: grid; place-items: center; background: linear-gradient(180deg, rgba(255,255,255,0.18), rgba(255,255,255,0.03)); transform: skewX(-6deg); } .jg-fig .pl > * { transform: skewX(6deg); max-width: 70%; max-height: 70%; } .jg-fig img { max-height: 100%; max-width: 100%; object-fit: contain; }
.jg-side { display: flex; flex-direction: column; min-height: 0; width: 100%; max-width: 620px; margin: 0 auto; }
@media (min-height: 1px) { .jg-sr { padding: 7px 6px; font-size: 20px; } .jg-bottom { padding-top: 10px; } .jg-tiles { margin: 10px 0 6px; } .jg-bar.big { margin: 6px 0 12px; } }
@media (min-width: 900px) and (max-height: 820px) { .jg-sr { padding: 4px 6px; font-size: 19px; } .jg-sr b { font-size: 21px; } .jg-lvrow b { font-size: 34px; } .jg-tile { height: 98px; } .jg-bottom { padding-top: 4px; } .jg-go { padding: 12px; margin-top: 6px; } .jg-bar.big { margin: 4px 0 8px; } .jg-full { padding-top: 12px; padding-bottom: 12px; } }
@media (min-width: 900px) { .jg-full { grid-template-columns: minmax(0, 1fr) minmax(440px, 34%); grid-template-rows: auto 1fr; column-gap: 32px; padding: 18px 28px calc(20px + env(safe-area-inset-bottom)); } .jg-fig .pl { max-height: 72vh; } .jg-side { margin: 0; max-width: none; } }
.jg-cr { display: inline-flex; align-items: center; gap: 8px; border: 1px solid rgba(255,255,255,0.35); border-radius: 999px; padding: 6px 18px; font-size: 20px; } .jg-cr i, .jg-cost i { font-style: normal; display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: ${C.player}; color: #111; font-size: 14px; font-weight: 800; margin-right: 6px; }
.jg-bk { border: 0; background: transparent; color: #fff; padding: 6px; cursor: pointer; line-height: 0; } .jg-bk:hover { color: ${C.player}; }
.jg-mid { width: 100%; margin-top: 6px; }
.jg-lvrow { display: flex; justify-content: space-between; align-items: baseline; } .jg-arr { color: #9fb0d0; font-size: 26px; align-self: center; } .jg-lvrow b { font-size: 40px; } .jg-lvrow b i { font-style: normal; font-size: 24px; color: #9aa; } .jg-lvrow u { text-decoration: none; color: #7fe0b0; font-size: 28px; } .jg-to { color: #7fe0b0; }
.jg-stats { display: grid; gap: 6px; }
.jg-sr { display: grid; grid-template-columns: 1fr 90px 36px 110px; align-items: center; background: transparent; border-bottom: 1px solid rgba(255,255,255,0.08); padding: 10px 6px; font-size: 22px; } .jg-sr span { display: flex; align-items: center; } .jg-sr b { text-align: right; font-size: 24px; } .jg-sr b.up { color: #7fe0b0; } .jg-sr b.up u { text-decoration: none; font-size: 14px; margin-left: 6px; } .jg-sr em { text-align: center; color: #667; font-style: normal; }
.jg-gain { margin-top: 12px; color: #cde; font-size: 16px; } .jg-msg { margin-top: 10px; color: #ff7a7a; }
.jg-bottom { width: 100%; margin-top: auto; padding-top: 24px; }
.jg-mt { display: flex; align-items: center; gap: 14px; color: #bbb; font-size: 15px; } .jg-mt::after { content: ''; flex: 1; border-top: 1px solid rgba(255,255,255,0.2); order: 1; } .jg-mt span { order: 0; } .jg-auto { order: 2; border: 1px solid rgba(255,255,255,0.4); background: transparent; color: #fff; padding: 6px 22px; border-radius: 999px; cursor: pointer; font-size: 16px; } .jg-auto:disabled { opacity: 0.4; }
.jg-tiles { display: flex; gap: 14px; margin: 14px 0; flex-wrap: wrap; }
.jg-tile { position: relative; width: 116px; height: 120px; border: 2px solid color-mix(in srgb, var(--tc) 70%, #000); background: linear-gradient(160deg, color-mix(in srgb, var(--tc) 55%, #101018), #101018); color: #fff; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; cursor: pointer; padding: 0; font-family: inherit; }
.jg-tile b { font-size: 16px; } .jg-tile small { color: #d8e; font-size: 13px; } .jg-tile em { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.65); font-style: normal; font-size: 15px; padding: 3px 0; border-radius: 0 0 8px 8px; }
.jg-tile:disabled { opacity: 0.45; cursor: default; } .jg-tile.fix:disabled { opacity: 1; } .jg-tile.sel { outline: 3px solid #fff; outline-offset: 1px; } .jg-tile.lack em { color: #ff8a8a; }
.jg-minus { position: absolute; top: -12px; left: 50%; margin-left: -14px; width: 28px; height: 28px; border-radius: 50%; background: #fff; color: #111; font-weight: 800; display: grid; place-items: center; font-size: 20px; line-height: 1; }
.jg-row { display: flex; align-items: center; gap: 14px; margin-top: 4px; } .jg-row .jg-cost { flex: 1; margin-top: 0; }
.jg-cost { display: flex; justify-content: space-between; align-items: center; font-size: 17px; margin-top: 6px; } .jg-cost b { font-size: 20px; display: inline-flex; align-items: center; }
.jg-go { width: 100%; margin-top: 10px; padding: 16px; border-radius: 999px; border: 2px solid #fff; background: #f3f3f5; color: #111; font-size: 22px; font-weight: 800; cursor: pointer; font-family: inherit; } .jg-go:disabled { background: transparent; color: rgba(255,255,255,0.5); border-color: rgba(255,255,255,0.35); cursor: default; }
.jg-why { text-align: center; color: #9aa; font-size: 14px; margin-top: 8px; }
@media (max-width: 520px) {
  .jg-cost { font-size: 15px; gap: 6px; } .jg-cost span { white-space: nowrap; }
  .jg-tile { height: 104px !important; justify-content: flex-start !important; padding-top: 8px !important; } .jg-get { padding: 6px 14px; font-size: 14px; } .jg-cost { margin-top: 2px; } .jg-go { margin-top: 6px; } .jg-sr { padding: 5px 6px !important; } .jg-lvrow b { font-size: 26px; }
  .jg-mid { margin-top: 4px; } .jg-lvrow b { font-size: 30px; } .jg-bar.big { margin: 8px 0 14px; }
  .jg-sr { grid-template-columns: 1fr 64px 26px 80px; padding: 8px 10px; font-size: 18px; } .jg-sr b { font-size: 20px; } .jg-sr span { white-space: nowrap; }
  .jg-tiles { gap: 8px; flex-wrap: nowrap; margin: 12px 0 8px; } .jg-tile { width: calc((100% - 16px) / 3); height: 108px; } .jg-tile b { font-size: 14px; white-space: nowrap; }
  .jg-mt { white-space: nowrap; font-size: 13px; gap: 8px; } .jg-auto { padding: 5px 12px; font-size: 14px; } .jg-qk span { font-size: 12px; }
  .jg-bottom { padding-top: 12px; } .jg-go { padding: 13px; font-size: 20px; }
}
@media (prefers-reduced-motion: reduce) { .jg-bar i { transition: none !important; } }
`
