import Board3DLayer from './Board3DLayer.jsx'
import { publishCard, removeCard, useCards3D } from './cards3d.js'
import { BOARD_ART_ZOOM, artFocus } from './artCrop.js'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useId } from 'react'
import { seasonOpts } from './seasonOverride.js'
import MergeFx, { CountUpFx, HitBurstFx, AMULET_POS, MERGE_HIT_MS } from './MergeFx.jsx'
import MagicHitFx from './MagicHitFx.jsx'
import { addEvents, buildMatch, newStats } from './career.js'
import { sfx, sfxForEvents, sfxResult, isHeavyHit, HEAVY_DAMAGE } from './sfx.js'
import { bgmPlay, bgmStop } from './bgm.js'
import { seededRng, newSeed, packInit } from './battle/replay.js'
import { packReplay } from './replayPack.js'
import { EXPERIMENTAL, refStatValue, actionRate, createBattle, applyAction, addGhosts, getActiveUnit, legalActions, getUnit, gaugeOf, calcDamage, KEYWORDS, TRIGGER_LABELS, passiveLabel, bracket, isEnhance, enhanceBody, isActiveTrait, activeText, fusionFor, spellCostOf } from './battle/engine.js'
import { chooseAction, CPU_LEVELS, SPELL_LEVEL, STRONG_LEVEL } from './battle/ai.js'
import { pickCounterTeam, playOut } from './battle/counter.js'
import { synergyCandidates } from './battle/synergy.js'
import { DEFAULT_PLAYER_IDS, buildCpuTeam, buildCpuSpells, pickSupportFor, addAmulets, loadCpuCharSetting, saveCpuCharSetting, isTestChar } from './battle/teams.js'
import { isSupportChar, NEUTRAL as NEUTRAL_CLASS } from './battle/formation.js'
import { enhanceDef } from './enhance.js'
import { ALL_CHARACTERS, charById } from './battle/characters/index.js'
import { ALL_SPELLS } from './battle/spells/index.js'
import { ARTIFACT_CATALOG } from './battle/artifact/index.js'
import FormationScreen from './FormationScreen.jsx'
import { createPortal } from 'react-dom'
import { FinisherA, FinisherB } from './FinisherFx.jsx'
import { HealFx } from './HealFx.jsx'
import BuffFx from './BuffFx.jsx'
import SwapFx from './SwapFx.jsx'
import SummonFx from './SummonFx.jsx'
import SummonFxGeneric from './SummonFxGeneric.jsx'
import { SUMMON_STYLE } from './summonStyle.js'
import AmuletSummonFx from './AmuletSummonFx.jsx'
import ActFx from './ActFx.jsx'
import EvidenceBreakFx from './EvidenceBreakFx.jsx'
import RarityFrame from './RarityFrame.jsx'
import { CountdownFx } from './CountdownFx.jsx'
import EvolveReadyFx from './EvolveReadyFx.jsx'
import { BattleHud, StageIntro, ExitConfirm, ResultBanner, ResultReopen, BattleMenu, BattleStart } from './BattleHud.jsx'
import { CommentaryOverlay, collectHistory, addHistory, emptyHistory } from './BattleLog.jsx'
import { artOf, useArtStatus, useUnitLook } from './charArt.jsx'
import { useIsDesktop, C as BASE, alpha, DISPLAY, useRemembered } from './ui.js'
import { StatIcon, AccelHead } from './icons.jsx'
import { CrestMark, FaithMark, RefBox, faithBox } from './refbox.jsx'
import { TermText } from './terms.jsx'
import { withRelicPieces } from './relicInv.js'
import { withGrowth, withEnemyGrowth } from './growthStore.js'
import { ME, OPP, setMe, winnerView } from './perspective.js'
import { VanishFx, VANISH_BASE_MS } from './VanishFx.jsx'
import { useHotkey } from './keys.js'
import WikiScreen from './WikiScreen.jsx'
import { loadSettings } from './settings.js'
import { TABLE, ROW_OTHER, rowOf, groupOfRow } from './battle/abilityOrder.js'
import { applyStart } from './dpt.js'
import { BattleStartFx } from './BattleIntro.jsx'
import OdinVanish, { OdinCutin, After, ODIN_HIT_MS, ODIN_CUTIN_MS } from './OdinFx.jsx'
// 強化のエフェクトで、文字ではなくアイコンで見せるステータス
const BUFF_ICON = new Set(['hp', 'atk', 'def', 'spd', 'mag', 'critRate', 'critDmg', 'dmgResist'])
const SI = ({ k }) => <StatIcon stat={k} style={{ fontSize: '1em', verticalAlign: '-0.14em', margin: '0 2px 0 0' }} />

// 色: 自分=青、相手=赤紫、行動中=琥珀
const C = { ...BASE, hp: '#3ddc97', hpMid: '#ffd24a', hpLow: '#ff5a5a' } // 色は ui.js の共通の色 + HPバー
const FONT = '"Hiragino Sans","Noto Sans JP",system-ui,sans-serif'
// 自分のチームは自分の色、相手は相手の色(対人戦で自分が B でも、色は自分から見て決まる)
const TEAM_COLOR = { get A() { return ME === 'A' ? C.player : C.enemy }, get B() { return ME === 'A' ? C.enemy : C.player } }
const DOWN_RED = '#ff6a6a' // 現在の値が、最大値より低いときの色(体力。盤面と情報パネル)
const UP_GREEN = '#4ee08a' // 最大値が元より上がったステータスの色(盤面)
// 能力の対象になるユニットの周りの光(11/28 動画の枠の黄色い光): 枠に沿った濃い帯 + 外へにじむ光。黄緑がかった黄色
const GLOW_YELLOW = '228,216,46'
// '#rrggbb' → 'r,g,b'(光の色に使う)。自分のチームの黄色は、動画の黄緑がかった黄色にそろえる
const teamRgb = (hex) => (hex === C.player ? GLOW_YELLOW : [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)).join(','))
const DOWN_ORANGE = '#ffa23c' // 体力が、ダメージ以外の手段(最大HPの低下など)で元の最大値より低いときの色
// 体力の数字の色(11/28): 元の最大値より低い → ダメージで減っていれば赤 / ダメージ以外(HP減少効果・最大HPの低下)で最後に減ったならオレンジ(engine の hpDown)。元の最大値と同じ → 白。元より高い → 緑
const hpStyle = (hp, unit, white = false) => {
  const base = unit.baseMaxHp
  if (base == null) return undefined
  if (hp > base) return { color: UP_GREEN, fontWeight: 700 }
  if (hp < base) return { color: unit.hpDown === 'effect' ? DOWN_ORANGE : DOWN_RED, fontWeight: 700 }
  return white ? { color: '#fff' } : undefined
}
const PRE_MAX = 6 // 先行入力(待機状態)で覚えておける行動の数
const TYPE_LABEL = { physical: '物理', magic: '魔法', true: '確定' }

// これから行動する順番(アクションバー)。ラウンドの区切りも入れる
// 並ぶのは各ユニットの「次の1回」だけ。行動を終えたユニットは、行動値が初期値(baseAV)に戻って、そこで初めてバーに差し込まれる
// (先の先の順番は、速度が変わったり行動順が動いたりして決まらないので、あらかじめ並べない)
export function buildTimeline(state, count = 12) {
  const items = []
  for (const u of state.units) {
    if (!u.alive) continue
    items.push({ time: u.curAV, unit: u, k: 0, tie: u.base?.spd ?? u.spd, rate: actionRate(state, u) }) // tie: 行動値が同じときの順番(基礎速度が高いほうが先。エンジンと同じ)
    if (u.accel && !u.accelSpent) items.push({ time: u.accel.curAV, unit: u, accel: true, k: 0, tie: u.accel.speed, rate: actionRate(state, u) })
  }
  for (const team of ['A', 'B']) {
    const cr = state.comboReset?.[team]
    if (cr) items.push({ time: cr.curAV, sys: team })
    if (state.fate?.[team]) items.push({ time: state.fate[team].curAV, fate: team, kind: state.fate[team].kind }) // 死神・勝利ユニット
    // 持ち主のいないクレストのカウントダウン(次の1回だけ)
    for (const c of state.crests?.[team] || []) {
      if (c.slot && c.countdown > 0) items.push({ time: c.slot.curAV, crestTeam: team, crest: c, left: c.countdown })
    }
  }
  // ラウンドの区切りは、いちばん遠い行動のあとまで(最低でも次の1つ)
  const last = items.reduce((m, it) => Math.max(m, it.time), 0)
  const toNext = state.round * 100 - state.totalAV
  for (let k = 0; k < count; k++) { const time = toNext + 100 * k; if (k === 0 || time <= last) items.push({ time, round: state.round + 1 + k }) }
  items.sort((a, b) => a.time - b.time || (a.round ? 1 : 0) - (b.round ? 1 : 0) || (b.tie ?? -1) - (a.tie ?? -1) || (b.rate ?? 0) - (a.rate ?? 0)) // 行動値も基礎速度も同じなら、行動レートが高いほうが先(エンジンと同じ)
  // いま行動しているユニットは、必ず先頭(並べ替えで、同じ行動値の別のユニットや区切りが前に来て、左から2番目以降になるのを防ぐ)
  if (state.active) {
    const ai = items.findIndex((it) => it.unit && it.unit.uid === state.active && !!it.accel === (state.activeKind === 'accel'))
    if (ai > 0) items.unshift(items.splice(ai, 1)[0])
  }
  return items.slice(0, count)
}

// 数字がなめらかに変わる(行動値が100→0へ減っていく見せ方)
function AnimNum({ value, ms = 450 }) {
  const [shown, setShown] = useState(value)
  const cur = useRef(value)
  useEffect(() => {
    const from = cur.current
    if (from === value) return undefined
    let raf = 0
    const t0 = performance.now()
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms)
      const v = Math.round(from + (value - from) * (1 - (1 - k) * (1 - k)))
      cur.current = v
      setShown(v)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, ms])
  return <>{shown}</>
}

export function ActionBar({ state, big = false, avFx = null }) {
  const items = buildTimeline(state, big ? 18 : 12)
  const nodes = useRef({})
  const prevPos = useRef({})
  const [ghosts, setGhosts] = useState([])
  const prevItems = useRef({})
  const keyOf = (it, i) => {
    if (it.round) return `r${it.round}`
    if (it.crest) return `crest-${it.crest.name}-${i}`
    if (it.sys) return `sys${it.sys}-${i}`
    if (it.fate) return `fate${it.fate}`
    const b = `${it.unit.uid}${it.accel ? 'a' : ''}`
    return `${b}-${(it.accel ? it.unit.accelActs || 0 : it.unit.acts || 0) + (it.k || 0)}`
  }
  const keys = items.map(keyOf)
  // 並びが変わったとき、前の位置から滑るように動かす(FLIP)
  useLayoutEffect(() => {
    const next = {}
    const cur = {}
    items.forEach((it, i) => { cur[keys[i]] = it })
    const before = prevItems.current
    // 行動を終えたユニットは、元の位置から上へフェードアウトして消え、新しい位置に上からフェードインして入る(横には滑らせない)
    const gone = Object.keys(before).filter((k) => !cur[k] && prevPos.current[k] != null && before[k].unit && prevPos.current[k] < window.innerWidth)
    prevItems.current = cur
    if (gone.length) {
      const gs = gone.map((k) => ({ key: k, it: before[k], left: prevPos.current[k] }))
      setGhosts((g) => [...g, ...gs])
      setTimeout(() => setGhosts((g) => g.filter((x) => !gs.includes(x))), 450)
    }
    for (const k of keys) {
      const n = nodes.current[k]
      if (!n) continue
      const left = n.offsetLeft
      next[k] = left
      const old = prevPos.current[k]
      if (!n.animate) continue
      if (old == null) {
        if (Object.keys(prevPos.current).length) n.animate([{ opacity: 0, transform: 'translateY(-22px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 400, easing: 'ease-out' })
      } else if (Math.abs(old - left) > 1) {
        n.animate([{ transform: `translateX(${old - left}px)`, zIndex: 2 }, { transform: 'translateX(0)', zIndex: 2 }], { duration: 450, easing: 'ease-in-out' })
      }
    }
    prevPos.current = next
  })
  const W = big ? 100 : 72 // 1つ分の幅
  const H = big ? 58 : 50
  const F = big ? 13 : 11
  const unitTile = (it, i, key, ghost = null) => (
      <div
        key={key}
        ref={ghost ? undefined : (n) => { nodes.current[key] = n }}
        style={{
          ...(ghost ? { position: 'absolute', left: ghost.left, top: 6, zIndex: 1, pointerEvents: 'none', animation: 'feel-bar-out 0.4s ease-in forwards' } : null),
          flex: '0 0 auto', width: i === 0 ? W + (big ? 20 : 12) : W, height: H, boxSizing: 'border-box', padding: '4px 6px 7px',
          borderRadius: 7, fontSize: F, lineHeight: 1.25, overflow: 'hidden', position: ghost ? 'absolute' : 'relative',
          color: '#eef2f8', textShadow: '0 1px 2px rgba(0,0,0,0.7)', letterSpacing: '0.02em',
          // 盤面と同じ、暗い石のような面。チームの色は、下の光の線と、うっすらとした縁だけに使う(塗りつぶさない)
          background: it.accel ? `linear-gradient(180deg, ${alpha(TEAM_COLOR[it.unit.team], 14)}, rgba(10,14,20,0.82))` : `linear-gradient(180deg, ${alpha(TEAM_COLOR[it.unit.team], 26)} 0%, rgba(20,27,38,0.94) 62%, rgba(11,15,22,0.96) 100%)`,
          border: `1px ${it.accel ? 'dashed' : 'solid'} ${alpha(TEAM_COLOR[it.unit.team], i === 0 ? 90 : 42)}`,
          boxShadow: i === 0
            ? `0 0 0 1px ${alpha(C.active, 85)}, 0 0 14px 1px ${alpha(C.active, 38)}, inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -3px 0 ${TEAM_COLOR[it.unit.team]}`
            : `inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -3px 0 ${alpha(TEAM_COLOR[it.unit.team], it.accel ? 55 : 100)}, 0 2px 6px rgba(0,0,0,0.45)`,
          fontWeight: i === 0 ? 700 : 500, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical',
        }}
      >
        {it.accel ? '⚡' : ''}{it.unit.team === ME ? '' : '敵 '}{it.unit.name}
        <span data-testid="av-value" style={{ position: 'absolute', right: 3, bottom: 1, fontSize: big ? 11 : 9, fontWeight: 700, lineHeight: 1, padding: '1px 4px', borderRadius: 3, background: 'rgba(6,9,14,0.7)', border: `1px solid ${alpha(C.active, 45)}`, color: '#ffe3a1', textShadow: 'none' }}>{ghost ? Math.round(it.time) : <AnimNum value={Math.round(it.time)} />}</span>
        {!ghost && avFx && avFx[it.unit.uid] && !it.accel && (
          // 行動順アップ(▲ 緑)/ダウン(▼ 青): その枠が光って、矢印が動く
          <span key={`${avFx[it.unit.uid].dir}-${avFx.tick}`} aria-hidden="true" data-testid={`fx-av-${avFx[it.unit.uid].dir}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', borderRadius: 4, willChange: 'opacity', ...(avFx[it.unit.uid].dir === 'up' ? { boxShadow: 'inset 0 0 0 2px rgba(80,240,210,1)', background: 'rgba(40,200,180,0.4)' } : { boxShadow: 'inset 0 0 0 2px rgba(122,150,255,1)', background: 'rgba(60,80,200,0.45)' }), animation: `${avFx[it.unit.uid].dir === 'up' ? 'feel-av-up' : 'feel-av-down'} 1s ease-out both` }}>
            <span style={{ position: 'absolute', top: 0, bottom: 0, left: '-10%', right: '-10%', background: avFx[it.unit.uid].dir === 'up' ? 'linear-gradient(90deg, rgba(60,170,255,0) 0%, rgba(70,180,255,0.95) 35%, rgba(70,200,255,0.8) 65%, rgba(60,170,255,0) 100%)' : 'linear-gradient(90deg, rgba(90,110,255,0) 0%, rgba(90,110,255,0.95) 35%, rgba(110,130,255,0.8) 65%, rgba(90,110,255,0) 100%)', animation: 'feel-av-band 1s ease-out both' }} />
            <svg viewBox="0 0 40 40" style={{ position: 'absolute', left: '50%', top: '50%', width: big ? 40 : 34, height: big ? 40 : 34, marginLeft: big ? -20 : -17, marginTop: big ? -20 : -17, overflow: 'visible', transform: avFx[it.unit.uid].dir === 'up' ? 'none' : 'rotate(180deg)', filter: 'drop-shadow(0 0 4px rgba(150,170,255,0.95))', animation: 'feel-av-chev 1s ease-out both' }}>
              <path d="M5 22 L20 8 L35 22 L35 28 L20 14 L5 28 Z" fill="none" stroke="#e9e4ff" strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M5 33 L20 19 L35 33" fill="none" stroke="#e9e4ff" strokeWidth="2.2" strokeLinejoin="round" opacity="0.8" />
            </svg>
          </span>
        )}
      </div>
  )
  return (
    <div className="no-sb" style={{ display: 'flex', gap: big ? 6 : 4, overflowX: 'auto', overflowY: 'hidden', padding: '6px 2px', alignItems: 'stretch', position: 'relative', zIndex: 3 }}>
      {/* いまのラウンド: 左端に、ずっと残す(これから先のラウンドの区切りは、下の R○ で並ぶ) */}
      <div
        data-testid="av-round-now"
        style={{
          flex: '0 0 auto', width: big ? 36 : 30, display: 'flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch',
          fontSize: big ? 12 : 11, fontWeight: 800, color: '#ffe9b8', letterSpacing: '0.06em', background: `linear-gradient(180deg, ${alpha(C.active, 34)}, rgba(24,18,8,0.92))`, border: `1px solid ${alpha(C.active, 70)}`, boxShadow: `0 0 10px ${alpha(C.active, 28)}, inset 0 1px 0 rgba(255,255,255,0.18)`, borderRadius: 7, marginRight: 4,
        }}
      >
        R{state.round}
      </div>
      {ghosts.map((g) => unitTile(g.it, 1, g.key + '-out', { left: g.left }))}
      {items.map((it, i) =>
        it.round ? (
          <div
            key={`r${it.round}`}
            style={{
              flex: '0 0 auto', width: big ? 36 : 30, display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: big ? 11 : 10, color: alpha(C.active, 70), letterSpacing: '0.06em', fontWeight: 700, background: `linear-gradient(90deg, transparent, ${alpha(C.active, 12)} 50%, transparent)`, borderLeft: `1px solid ${alpha(C.active, 35)}`, borderRight: `1px solid ${alpha(C.active, 35)}`,
            }}
          >
            R{it.round}
          </div>
        ) : it.crest ? (
          <div
            key={`crest-${it.crest.name}-${i}`}
            title={`クレスト【${it.crest.name}】のカウントダウン(持ち主の速度で進む)`}
            style={{
              flex: '0 0 auto', width: W, height: H, boxSizing: 'border-box', padding: '4px 6px', borderRadius: 7, fontSize: big ? 11 : 9, lineHeight: 1.25,
              overflow: 'hidden', background: 'linear-gradient(180deg, rgba(60,48,120,0.55), rgba(14,12,32,0.95))', color: '#d8ccff', textShadow: '0 1px 2px rgba(0,0,0,0.7)', border: `1px dotted ${alpha(TEAM_COLOR[it.crestTeam], 70)}`, boxShadow: `inset 0 -3px 0 ${alpha(TEAM_COLOR[it.crestTeam], 70)}, 0 2px 6px rgba(0,0,0,0.45)`,
            }}
          >
            CD{it.left} {it.crest.name}
          </div>
        ) : it.fate ? (
          <div
            key={`fate${it.fate}`}
            title={it.kind === 'victory' ? '勝利ユニット: このターンを迎えるとそのプレイヤーはバトルに勝利する' : '死神ユニット: このターンを迎えるとそのプレイヤーはバトルに敗北する'}
            style={{
              flex: '0 0 auto', width: W, height: H, boxSizing: 'border-box', padding: '4px 6px', borderRadius: 7, fontSize: big ? 11 : 9, lineHeight: 1.25, fontWeight: 700,
              overflow: 'hidden', background: it.kind === 'victory' ? 'linear-gradient(180deg, rgba(120,92,20,0.6), rgba(24,18,6,0.95))' : 'linear-gradient(180deg, rgba(70,40,110,0.55), rgba(14,9,22,0.95))', color: it.kind === 'victory' ? '#ffd24a' : '#d7c2ff', textShadow: '0 1px 2px rgba(0,0,0,0.7)', border: `1px solid ${alpha(TEAM_COLOR[it.fate], 80)}`, boxShadow: `inset 0 -3px 0 ${TEAM_COLOR[it.fate]}, 0 2px 6px rgba(0,0,0,0.45)`,
            }}
          >
            {it.kind === 'victory' ? '勝利' : '死神'}
          </div>
        ) : it.sys ? (
          <div
            key={`sys${it.sys}-${i}`}
            title="コンボリセット(システムターン): 味方のコンボ数が0に戻ります"
            style={{
              flex: '0 0 auto', width: W, height: H, boxSizing: 'border-box', padding: '4px 6px', borderRadius: 7, fontSize: big ? 11 : 9, lineHeight: 1.25,
              overflow: 'hidden', background: 'linear-gradient(180deg, rgba(90,70,24,0.5), rgba(20,15,6,0.95))', color: C.active, textShadow: '0 1px 2px rgba(0,0,0,0.7)', border: `1px dotted ${alpha(TEAM_COLOR[it.sys], 70)}`, boxShadow: `inset 0 -3px 0 ${alpha(TEAM_COLOR[it.sys], 70)}, 0 2px 6px rgba(0,0,0,0.45)`,
            }}
          >
            コンボリセット
          </div>
        ) : (
          unitTile(it, i, keys[i])
        )
      )}
    </div>
  )
}

// 予想ダメージを受けたとき、体力がいくつ減るか(アーマーが先に受け持つ分と、バリアで防がれる分を考える)
function hpLossOf(unit, dmg, isTrue, isMagic = false) {
  if (dmg == null || unit.barrier > 0 || unit.isAmulet) return 0
  const mult = isTrue ? 0.5 : isMagic ? 1.15 : 1
  const covered = Math.min(dmg * unit.armorRate, unit.armor / mult)
  return Math.max(0, Math.min(unit.hp, dmg - covered))
}
// 体力バーの上で点滅して、「どこまで削れるか」を見せる部分
function LossBlink({ unit, loss, radius = 3 }) {
  if (!loss || loss <= 0) return null
  const left = Math.max(0, (unit.hp - loss) / unit.maxHp) * 100
  const width = Math.min(100 - left, (loss / unit.maxHp) * 100)
  return <div data-testid="loss-blink" style={{ position: 'absolute', top: 0, bottom: 0, left: `${left}%`, width: `${width}%`, borderRadius: radius, background: '#ff2d2d', animation: 'feel-blink 0.7s ease-in-out infinite' }} />
}

// ダメージの数字。物理=白 / 魔法=青 / 確定=虹 / 必殺=紫(レジェンドのように、色が流れる)
function DmgNum({ part, crit, big }) {
  const size = (big ? 30 : 22) + (crit ? 6 : 0)
  const base = { fontWeight: 900, fontSize: size, lineHeight: 1.1, letterSpacing: '0.02em', fontFamily: DISPLAY }
  if (part.dmgType === 'true') {
    return (
      <span style={{ ...base, backgroundImage: 'linear-gradient(90deg, #ff4d4d, #ffb02e, #ffee55, #4dff88, #4dc3ff, #b06bff, #ff4dd2, #ff4d4d)', backgroundSize: '200% 100%', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent', filter: 'drop-shadow(0 0 2px #000) drop-shadow(0 0 2px #000) drop-shadow(0 0 6px rgba(255,255,255,0.6))', animation: 'feel-rainbow 0.9s linear infinite' }}>{part.text}</span>
    )
  }
  const magic = part.dmgType === 'magic'
  const fin = part.dmgType === 'finisher'
  const heal = part.dmgType === 'heal'
  const color = heal ? '#6dffa8' : fin ? '#b86bff' : magic ? '#5cb8ff' : '#ffffff'
  const glow = heal ? 'rgba(40,220,110,0.95)' : fin ? 'rgba(150,60,255,0.95)' : magic ? 'rgba(60,150,255,0.9)' : 'rgba(255,255,255,0.7)'
  return <span style={{ ...base, color, textShadow: `0 0 2px #000, 0 0 2px #000, 0 0 3px #000, 0 2px 0 #000, 0 0 12px ${glow}` }}>{part.text}</span>
}

// ---- 破壊・消滅の演出の部品(絵文字は使わず、すべてSVGで描く) ----
// ドクロ(黒いシルエット。目・鼻・歯のすきまは、穴になって下の赤い円が透ける)
function Skull() {
  return (
    <svg viewBox="0 0 100 100" style={{ position: 'absolute', left: '17%', top: '16%', width: '66%', height: '66%', overflow: 'visible', animation: 'feel-d-skull 0.48s ease-out 0.12s both' }}>
      <path fillRule="evenodd" fill="#1a0a08" d="M50 4 C75 4 88 17 88 36 C88 48 83 56 77 61 L73 66 L73 84 Q73 92 65 92 L35 92 Q27 92 27 84 L27 66 L23 61 C17 56 12 48 12 36 C12 17 25 4 50 4 Z
        M19 37 Q19 29 27 29 L40 30 Q48 31 47 40 L45 51 Q44 57 36 57 L28 56 Q19 54 19 46 Z
        M81 37 Q81 29 73 29 L60 30 Q52 31 53 40 L55 51 Q56 57 64 57 L72 56 Q81 54 81 46 Z
        M50 59 L43 73 Q50 75 57 73 Z" />
    </svg>
  )
}
// 飛び散る紙片(破壊): 白くて透ける、三角や四角の破片。火の粉(黄色)と、暗い赤のかけら
const GOLD = Array.from({ length: 34 }, (_, n) => { const a = n * 2.4 + 0.3; const d = 22 + ((n * 7) % 9) * 9; return { dx: `${Math.round(Math.cos(a) * d)}px`, dy: `${Math.round(Math.sin(a) * d - 14)}px`, size: 3 + (n % 4) * 1.6, col: n % 3 === 0 ? '#ffffff' : n % 3 === 1 ? '#fff0a8' : '#ffd45e', delay: 0.1 + (n % 6) * 0.045, dur: 0.5 + (n % 5) * 0.1 } })
const CONFETTI = Array.from({ length: 16 }, (_, n) => { const a = n * 2.4 + 0.4; const d = 26 + ((n * 7) % 5) * 9; return { x: `${Math.round(Math.cos(a) * 10)}px`, y: `${Math.round(Math.sin(a) * 10)}px`, dx: `${Math.round(Math.cos(a) * d)}px`, dy: `${Math.round(Math.sin(a) * d)}px`, rot: `${(n % 2 ? 1 : -1) * (90 + n * 30)}deg`, size: 6 + (n % 3) * 2, tri: n % 2 === 0, delay: 0.1 + (n % 5) * 0.02 } })
const EMBERS = Array.from({ length: 10 }, (_, n) => { const a = n * 0.63 + 0.2; const d = 18 + (n % 4) * 9; return { dx: `${Math.round(Math.cos(a) * d)}px`, dy: `${Math.round(Math.sin(a) * d)}px`, dark: n % 3 === 0 } })

// 召喚物の並びが変わったとき(破壊・消滅・新しい召喚)、動いたカードを元の位置から新しい位置へ滑らせる(FLIP)。
// 毎回の描画のあとに、召喚物カードの位置(offsetLeft/Top)を前回と比べる。transform ではなく独立の translate を使うので、ほかの演出と重ならない
const slidePrev = new Map()
function useSummonSlide() {
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return
    const seen = new Set()
    document.querySelectorAll('[data-field="summon"][data-uid]').forEach((el) => {
      const uid = el.getAttribute('data-uid')
      seen.add(uid)
      const x = el.offsetLeft; const y = el.offsetTop
      const prev = slidePrev.get(uid)
      slidePrev.set(uid, { x, y })
      if (!prev || (Math.abs(prev.x - x) < 2 && Math.abs(prev.y - y) < 2)) return
      el.style.transition = 'none'
      el.style.translate = `${prev.x - x}px ${prev.y - y}px`
      void el.offsetWidth // 位置を確定させてから、動かす
      el.style.transition = 'translate 0.3s ease-out'
      el.style.translate = '0 0'
    })
    for (const k of [...slidePrev.keys()]) if (!seen.has(k)) slidePrev.delete(k)
  })
}

const EVO_IMG = (n) => `url(${import.meta.env?.BASE_URL || '/'}fx/evolve/${n}.webp)`
const EVO_L = { position: 'absolute', inset: 0, backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat', willChange: 'transform, opacity' }
const EVO_RB = [[0.03, 0.95], [0.11, 0.6]]
const EVO_TWINKLE = Array.from({ length: 26 }, (_, n) => { const a = n * 2.39996; const rr = 20 + (n % 6) * 11; const cs = ['#ffffff', '#ffe3f0', '#d6f6ff', '#fff6c8', '#e8dcff']; return { x: 50 + Math.cos(a) * rr * 1.05, y: 50 + Math.sin(a) * rr * 1.12, s: 2 + (n % 4) * 1.4, c: cs[n % 5], d: 0.12 + (n % 9) * 0.045, dur: 0.4 + (n % 4) * 0.08 } }) // 動画の丸いパステルのきらめき(白・桃・水色・黄・薄紫)
const EVO_SPARK = Array.from({ length: 24 }, (_, n) => { const a = n * 2.39996; const ring = 54 + (n % 4) * 7; return { x: 50 + Math.cos(a) * ring, y: 50 + Math.sin(a) * ring * 1.05, s: 2 + (n % 3) * 1.6, dx: Math.round(Math.cos(a) * (14 + (n % 3) * 6)), dy: -8 - (n % 4) * 7, d: 0.42 + (n % 8) * 0.03, dur: 0.38 + (n % 4) * 0.08 } }) // 鎖がほどけて砕け、青白い破片になって外へ散る(動画: 鎖が絞られ → ほどけ → 破片)
// 名前が枠に入り切らないときは、2行にせず、1行に収まるまで文字を小さくする(動かさない)。
// 小さくしすぎて読めなくならないよう、下限(元の約55%)で止め、それでも入らない分は「…」で省く
const NAME_MIN_RATIO = 0.55
function NameFit({ text, style }) {
  const box = useRef(null)
  const one = useRef(null)
  const [ratio, setRatio] = useState(1)
  useLayoutEffect(() => {
    const measure = () => {
      const b = box.current, t = one.current
      if (!b || !t) return
      t.style.fontSize = '' // 元の大きさで測る
      const natural = t.offsetWidth, room = b.clientWidth
      setRatio(natural > room && room > 0 ? Math.max(NAME_MIN_RATIO, room / natural) : 1)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [text])
  return (
    <div ref={box} style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', ...style }}>
      <span ref={one} style={{ display: 'inline-block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', verticalAlign: 'top', ...(ratio < 1 ? { fontSize: `${(ratio * 100).toFixed(1)}%` } : {}) }}>{text}</span>
    </div>
  )
}

// 盤面のカードに出す、能力のアイコン(上=ラストワード / 下=ドレイン)。複数持っているときは、その場でフェードイン・アウトを繰り返して順に見せる(動かすのは opacity だけ)
const KW_ICON_MS = 1500
// アイコンの共通の台: 暗い紫がかった円盤に、細いクリーム色の縁(参考画像のとおり)
const KwDisc = ({ id }) => (
  <>
    <defs>
      <radialGradient id={id} cx="50%" cy="50%" r="55%"><stop offset="0%" stopColor="#2a2236" /><stop offset="80%" stopColor="#1b1526" /><stop offset="100%" stopColor="#2a1424" /></radialGradient>
    </defs>
    <circle cx="50" cy="50" r="45" fill={`url(#${id})`} stroke="#d9cdb8" strokeWidth="3.2" />
    <circle cx="50" cy="50" r="42" fill="none" stroke="#0e0a14" strokeWidth="3" opacity="0.7" />
  </>
)
// ラストワード: 橙のドクロ(ふちは桃色、目は大きく、鼻は小さな三角)
function LwIcon() {
  return (
    <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', display: 'block' }}>
      <KwDisc id="kwd-lw" />
      <defs><linearGradient id="kwd-sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e8803a" /><stop offset="1" stopColor="#d9672f" /></linearGradient></defs>
      <g transform="translate(50 50) scale(0.94) translate(-50 -50)">
        <path fill="url(#kwd-sk)" stroke="#e6a98a" strokeWidth="3.2" strokeLinejoin="round" d="M50 20 C66 20 75 31 75 45 C75 55 72 60 66 63 L65 72 Q64 82 50 82 Q36 82 35 72 L34 63 C28 60 25 55 25 45 C25 31 34 20 50 20 Z" />
        <ellipse cx="38" cy="52" rx="9.6" ry="8.4" fill="#3b1c1e" stroke="#e6a98a" strokeWidth="1.6" />
        <ellipse cx="62" cy="52" rx="9.6" ry="8.4" fill="#3b1c1e" stroke="#e6a98a" strokeWidth="1.6" />
        <path fill="#3b1c1e" d="M50 63 L46.8 73 Q50 74.5 53.2 73 Z" />
      </g>
    </svg>
  )
}
// ドレイン: 赤い渦巻き(大きな丸い胴から、細い尾が左上でくるりと巻く。上の中ほどに暗い穴)
function DrainIcon() {
  return (
    <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', display: 'block' }}>
      <KwDisc id="kwd-dr" />
      <circle cx="50" cy="50" r="42" fill="none" stroke="#2c0c1c" strokeWidth="3" opacity="0.8" />
      <g transform="translate(50 50) scale(0.86) translate(-50 -50)">
        <path fill="#e5304c" stroke="#f0607a" strokeWidth="1.4" strokeLinejoin="round" d="M20 32 C21 22 30 15 42 14 C54 13 64 13 75 21 C86 29 91 43 88 57 C85 73 72 85 56 85 C40 85 28 75 29 62 C30 52 38 47 47 48.5 C55 50 60 46 60 39 C60 31 55 24.5 48 24.5 C42 24.5 40 29 36 33 C32 37 28 39 24.5 38 C21.5 37 19.5 35 20 32 Z" />
      </g>
    </svg>
  )
}
// 緑旗: 暗い青緑の円盤に細いクリーム色の縁。竿は右、旗は左へなびく(動画のとおり)
function FlagIcon() {
  return (
    <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', display: 'block' }}>
      <defs>
        <radialGradient id="kwd-fl" cx="50%" cy="45%" r="60%"><stop offset="0%" stopColor="#1a3430" /><stop offset="100%" stopColor="#0d1c1e" /></radialGradient>
        <linearGradient id="kwd-flg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#86d63f" /><stop offset="1" stopColor="#6cc22e" /></linearGradient>
      </defs>
      <circle cx="50" cy="50" r="45" fill="url(#kwd-fl)" stroke="#c9bd9a" strokeWidth="3" />
      <circle cx="50" cy="50" r="42" fill="none" stroke="#08130f" strokeWidth="2.5" opacity="0.7" />
      <g transform="translate(50 52) scale(0.84) translate(-50 -52)">
      <path fill="url(#kwd-flg)" d="M19 24 C30 27 41 17 52 19 C61 21 67 17 75 13 L68 52 C58 49 50 56 40 53 C32 51 26 56 19 53 Z" />
      <path fill="#9fe063" d="M68 12 L77 12 L65 91 L57 91 Z" />
      </g>
    </svg>
  )
}
// 必殺: 暗い紺の円盤に、細いクリーム色の縁と紫の鎌(動画のとおり。左上から右へ太くなる刃と、そこから左下へ伸びる細い柄)
function FinisherIcon() {
  return (
    <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', display: 'block' }}>
      <defs>
        <radialGradient id="kwd-fn" cx="50%" cy="45%" r="60%"><stop offset="0%" stopColor="#2b2766" /><stop offset="100%" stopColor="#171340" /></radialGradient>
      </defs>
      <circle cx="50" cy="50" r="45" fill="url(#kwd-fn)" stroke="#c9bd9a" strokeWidth="3" />
      <circle cx="50" cy="50" r="42" fill="none" stroke="#0b0824" strokeWidth="2.5" opacity="0.7" />
      <g transform="translate(50 52) scale(0.86) translate(-50 -52)">
      <path fill="#8f7be3" d="M19 24 C30 17 48 12 62 17 C74 21 84 28 90 34 L82 38 C75 32 66 28 56 26.5 C44 25 30 27.5 19 28 Z" />
      <path fill="none" stroke="#8a78d8" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" d="M80 37 C70 42 62 46 58 54 C54 62 52 70 44 78 C40 82 34 86 29 89" />
      </g>
    </svg>
  )
}
// アクト(アミュレットの【アクト】ができる印): 暗い紺の円盤に、細いクリーム色の縁。中央は金色で、斜めの4方向へ細く長く伸びる星(先ほど細い)。上下左右には、中心から離れて、短い薄いクリーム色のひし形が浮かぶ。参考画像(11/28)を9倍に拡大して寸法を測って描いた
function ActIcon() {
  const i = 5.4, L = 37
  const star = `M0 ${-L} L${i * 0.62} ${-i} L${L} 0 L${i} ${i * 0.62} L0 ${L} L${-i * 0.62} ${i} L${-L} 0 L${-i} ${-i * 0.62} Z`
  const lens = 'M0 -13 Q6 0 0 13 Q-6 0 0 -13 Z'
  return (
    <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', display: 'block' }}>
      <defs>
        <radialGradient id="kwd-act" cx="50%" cy="48%" r="62%"><stop offset="0%" stopColor="#191a3e" /><stop offset="75%" stopColor="#101028" /><stop offset="100%" stopColor="#0a0a18" /></radialGradient>
        <radialGradient id="kwa-star" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="36"><stop offset="0%" stopColor="#f2b95f" /><stop offset="22%" stopColor="#eec47c" /><stop offset="55%" stopColor="#e7d7a2" /><stop offset="100%" stopColor="#e4e0b8" /></radialGradient>
        <linearGradient id="kwa-lens" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#efeec6" /><stop offset="100%" stopColor="#b4b288" /></linearGradient>
      </defs>
      <circle cx="50" cy="50" r="45" fill="url(#kwd-act)" stroke="#c4c0ab" strokeWidth="2.1" />
      <circle cx="50" cy="50" r="42.4" fill="none" stroke="#07071a" strokeWidth="1.6" opacity="0.7" />
      <g transform="translate(50 50)">
        <g transform="translate(0 -22.5)"><path d={lens} fill="url(#kwa-lens)" /></g>
        <g transform="translate(22.5 0) rotate(90)"><path d={lens} fill="url(#kwa-lens)" /></g>
        <g transform="translate(0 22.5)"><path d={lens} fill="url(#kwa-lens)" /></g>
        <g transform="translate(-22.5 0) rotate(90)"><path d={lens} fill="url(#kwa-lens)" /></g>
        <path d={star} fill="url(#kwa-star)" transform="rotate(45)" />
        <path d="M0 -8 L8 0 L0 8 L-8 0 Z" fill="#f1b85e" />
      </g>
    </svg>
  )
}
const KW_ICONS = { flag: { Icon: FlagIcon, label: '緑旗' }, lastWord: { Icon: LwIcon, label: 'ラストワード' }, drain: { Icon: DrainIcon, label: 'ドレイン' }, finisher: { Icon: FinisherIcon, label: '必殺' }, act: { Icon: ActIcon, label: 'アクト' } }
// 持っている能力のアイコンの一覧(ラストワード → ドレインの順)
function iconKeysOf(unit) {
  const out = []
  if (unit.flag) out.push('flag')
  if ((unit.passiveObjs || []).some((p) => p.trigger === 'lastWord')) out.push('lastWord')
  if ((unit.keywords || []).includes('drain')) out.push('drain')
  if ((unit.keywords || []).includes('finisher')) out.push('finisher')
  if ((unit.traits || []).some((t) => t.id === 'act')) out.push('act') // アミュレットの【アクト】
  return out
}
const FLAG_BURST_MS = 700 // 光1回の長さ
const REPEAT_FLAG_MS = 150 // 同じ緑旗の能力が続けて働くとき、能力の表示(160ms)のあとに足す待ち。次の回まで約0.31秒(動画のマーズ: 左のログが 1.67→2.00→2.30秒で出る)
const FLAG_LOG_DELAY_MS = 100 // 旗が光りはじめてから、左のログが出るまで
const FLAG_STAGGER_MS = 130 // 続けて光るときのずらし
export function KeywordIcons({ keys, big, flagTick = 0 }) {
  const n = keys.length
  const seenTick = useRef(flagTick) // 出した時点の回数は、もう光らせない(作り直しで光り直さないように)
  const nextSlot = useRef(0) // 次の光を出せる時刻(2回続けて光るときは、前の光を消さずに重ねて、少しずらして出す。動画のギルダリアのとおり)
  const idSeq = useRef(0)
  const [bursts, setBursts] = useState([]) // 光っている最中の光(重なって出る)。複数のアイコンを持つときも、旗に切りかえない。切りかえの途中のアイコンの上に、そのまま光を重ねる(動画)
  const timers = useRef([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => {
    const add = Math.min(4, flagTick - seenTick.current)
    seenTick.current = flagTick
    if (add <= 0 || !keys.includes('flag')) return
    for (let i = 0; i < add; i++) {
      const now = Date.now()
      const at = Math.max(now, nextSlot.current)
      nextSlot.current = at + FLAG_STAGGER_MS
      const id = ++idSeq.current
      timers.current.push(setTimeout(() => setBursts((b) => [...b, id]), at - now))
      timers.current.push(setTimeout(() => setBursts((b) => b.filter((x) => x !== id)), at - now + FLAG_BURST_MS))
    }
  }, [flagTick]) // eslint-disable-line react-hooks/exhaustive-deps
  const burst = bursts.length > 0
  const size = big ? 28 : 22
  const total = KW_ICON_MS * n
  // どのカードも同じ位相で切り替わるよう、いまの時刻から開始位置をそろえる
  const [phase] = useState(() => (Date.now() % total) / 1000) // 出した時に1回だけ決める(再描画で動きが飛ばないように)
  return (
    <span aria-hidden="true" data-testid="kw-icons" style={{ position: 'absolute', left: '50%', bottom: big ? -10 : -8, width: size, height: size, marginLeft: -size / 2, zIndex: 3, pointerEvents: 'none', filter: burst ? undefined : 'drop-shadow(0 1px 2px rgba(0,0,0,0.7))' }}>
      {keys.map((k, i) => {
        const { Icon } = KW_ICONS[k]
        return (
          <span key={k} data-kw={k} style={{ position: 'absolute', inset: 0, opacity: n === 1 ? 1 : 0, willChange: n === 1 ? undefined : 'opacity', animation: n === 1 ? undefined : `feel-kw-cycle-${n} ${total}ms linear ${i * KW_ICON_MS - total - phase * 1000}ms infinite` }}><Icon /></span>
        )
      })}
      {keys.includes('flag') && bursts.map((id) => <FlagBurst key={id} size={size} />)}
    </span>
  )
}
// 緑旗が光る(動画のとおり): 旗が明るい黄緑に光る → 透けた球(ふちが明るく、中は薄い)がふくらみ、しばらく漂って消える(約0.85秒)。
// 球は最初から大きさ(旗の3.4倍)で描いて scale 1 以下でしか動かさない(拡大してぼやけるのを防ぐ)。transform と opacity だけで動かす
function FlagBurst({ size = 22 }) {
  const D = Math.round(size * 3.3)
  const at = { position: 'absolute', left: '50%', top: '50%', pointerEvents: 'none', borderRadius: '50%', transform: 'translate(-50%, -50%)' }
  const ms = FLAG_BURST_MS
  const ani = (name, ease = 'ease-out') => `${name} ${ms}ms ${ease} both`
  const fill = { position: 'absolute', inset: 0, borderRadius: '50%' }
  return (
    <>
      {/* 旗の丸が、明るい黄緑に光る(ふちは淡い黄色) */}
      <span style={{ ...at, width: size, height: size, background: 'radial-gradient(circle at 40% 35%, #f2ffb8 0%, #a6ee4a 55%, #6fd23a 100%)', boxShadow: '0 0 5px 2px rgba(225,255,120,0.85)', opacity: 0, willChange: 'opacity', animation: ani('feel-flag-pulse'), zIndex: 3 }} />
      <span style={{ ...at, width: D, height: D, zIndex: -1, opacity: 0, willChange: 'transform, opacity', animation: ani('feel-flag-bubble', 'cubic-bezier(0.2, 0.7, 0.2, 1)') }}>
        {/* 球(焼き込み画像): 最初は上が黄色いもや・下が黄緑 → あとから緑〜青みがかった緑にかわって透けていく */}
        <img src={`${import.meta.env?.BASE_URL || '/'}fx/flag/orb-warm.webp`} alt="" draggable={false} decoding="async" style={{ ...fill, width: '100%', height: '100%', willChange: 'opacity', animation: ani('feel-flag-warm', 'linear') }} />
        <img src={`${import.meta.env?.BASE_URL || '/'}fx/flag/orb-cool.webp`} alt="" draggable={false} decoding="async" style={{ ...fill, width: '100%', height: '100%', opacity: 0, willChange: 'opacity', animation: ani('feel-flag-cool', 'linear') }} />
      </span>
    </>
  )
}

// アミュレットの数字の札(参考動画の再現): 土の印 = 暗い六角形 + 金の縁 + 白い数字 / 証拠 = 銀青の丸 + 金の縁 + 数字。カードの右下の角にかかる。
// 数字が変わったときだけ、札が transform で「ぽん」と弾む(動かすのは transform / opacity だけ)
function CountBadge({ kind, value: target, big, hold = 0 }) {
  // hold > 0 のあいだ(統合の光の玉が飛んでいる間)は、前の数字のまま。着いた瞬間に新しい数字へ切り替えて、弾む
  const [value, setValue] = useState(target)
  const [pop, setPop] = useState(0)
  const [rise, setRise] = useState(0) // 証拠が増えたとき: 上へ登る光
  useEffect(() => {
    if (target === value) return undefined
    const go = () => { if (kind === 'evidence' && target > value) setRise((n) => n + 1); setValue(target); setPop((n) => n + 1) }
    if (hold > 0) { const t = setTimeout(go, hold); return () => clearTimeout(t) }
    go()
    return undefined
  }, [target, hold]) // eslint-disable-line react-hooks/exhaustive-deps
  const size = big ? 46 : 36
  const earth = kind === 'earth'
  const id = `cb-${kind}`
  return (
    <>
    <span aria-hidden="true" data-testid={`count-badge-${kind}`} style={{ position: 'absolute', right: big ? -13 : -11, bottom: big ? -4 : -3, width: size, height: size, zIndex: 6, pointerEvents: 'none', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.55))' }}>
      <span key={pop} style={{ position: 'absolute', inset: 0, animation: pop ? 'feel-cnt-pop 0.42s cubic-bezier(0.2, 0.8, 0.3, 1)' : undefined, willChange: 'transform' }}>
        <svg viewBox="0 0 100 100" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
          <defs>
            <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6dc9a" /><stop offset="0.5" stopColor="#c99a4a" /><stop offset="1" stopColor="#7a5524" /></linearGradient>
            <radialGradient id={`${id}-fill`} cx="0.38" cy="0.3" r="0.85">{earth ? <><stop offset="0" stopColor="#3b3346" /><stop offset="1" stopColor="#120e18" /></> : <><stop offset="0" stopColor="#e9eef7" /><stop offset="0.55" stopColor="#a9b8d0" /><stop offset="1" stopColor="#6f82a3" /></>}</radialGradient>
          </defs>
          {earth ? (
            <>
              <polygon points="2,50 26,5 74,5 98,50 74,95 26,95" fill={`url(#${id}-rim)`} />
              <polygon points="9,50 29,12 71,12 91,50 71,88 29,88" fill={`url(#${id}-fill)`} />
              <polygon points="9,50 29,12 71,12 91,50 71,88 29,88" fill="none" stroke="rgba(255,236,190,0.55)" strokeWidth="1.6" />
            </>
          ) : (
            <>
              <circle cx="50" cy="50" r="48" fill={`url(#${id}-rim)`} />
              <circle cx="50" cy="50" r="40" fill={`url(#${id}-fill)`} />
              <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.6" />
            </>
          )}
          <text x="50" y="50" textAnchor="middle" dominantBaseline="central" fontFamily='Georgia, "Times New Roman", serif' fontWeight="700" fontSize={String(value).length > 1 ? 48 : 62} fill={earth ? '#fffaf0' : '#f7faff'} stroke={earth ? 'rgba(20,12,30,0.75)' : 'rgba(40,56,92,0.8)'} strokeWidth="2.4" paintOrder="stroke">{value}</text>
        </svg>
      </span>
      {pop > 0 && <span key={`g${pop}`} style={{ position: 'absolute', inset: -6, borderRadius: '50%', background: earth ? 'radial-gradient(circle, rgba(255,214,140,0.9), rgba(255,170,60,0) 70%)' : 'radial-gradient(circle, rgba(190,210,255,0.95), rgba(150,170,255,0) 70%)', opacity: 0, animation: 'feel-cnt-glow 0.5s ease-out', willChange: 'transform, opacity' }} />}
    </span>
      {rise > 0 && <CountUpFx key={`up${rise}`} />}
    </>
  )
}

export function UnitCard({ unit, active, selected, checked = false, selectable, lift = true, inspected, onClick, onFocusCard, onDragStart = null, big = false, fx = null, hl = false, tick = 0, loss = 0, role = null, flagTick = 0 }) {
  // 破壊: HPの数字とバーが、同じ速さで0へ減っていく。消滅: HPは減らないので、消える直前の値のまま(0にしない)
  const lastHp = useRef(unit.hp)
  const lookMode = useUnitLook() // 開発者設定: ユニットの見た目(イラスト / 文章)
  useArtStatus()
  const framedMode = lookMode === 'art' && (unit.alive || !!(fx && fx.die)) // 倒れる演出のあいだも、枠つきのまま(3Dの板も、DOMの動きについて消える)。 最高権限の設定「イラスト」: フォロワー・アミュレットは、縦長の枠のカードで出す(アミュレットは専用の枠)(全フォロワー。イラストがないキャラは、枠の中を暗くして出す)
  const art = framedMode ? artOf(unit.defId) : null
  // フォロワーの枠: 進化前(frame_follower_pre)と進化後(frame_follower_evo)。窓・攻撃力(青)・体力(赤)の位置は、画像から測った値(%)。枠には、名前の帯と速度の丸がないので、窓の中に重ねる
  const FOLLOWER_FRAMES = {
    pre: { img: 'follower_pre', win: [14.3, 6.0, 73.6, 80.8], atk: [17.2, 82.2], hp: [84.4, 80.8] },
    evo: { img: 'follower_evo', win: [16.0, 11.6, 70.2, 76.4], atk: [18.6, 84.4], hp: [82.8, 84.4] },
  }
  const FR = unit.isAmulet ? { img: 'amulet', win: ['8.2%', '8.6%', '83.7%', '82.3%'], cir: [0, 0], ban: ['14%', '76%', '72%', '9%'], atk: [0, 0], hp: [0, 0] } : (() => { const f = FOLLOWER_FRAMES[unit.evolved ? 'evo' : 'pre']; return { ...f, win: f.win.map((v) => v + '%'), cir: [f.win[0] + 7, f.win[1] + 7], ban: [(f.win[0] + 2) + '%', (f.atk[1] - 25) + '%', (f.win[2] - 4) + '%', '7%'], follower: true } })()
  const fw = FR.win.map(parseFloat) // 枠の絵の窓(左・上・幅・高さ、カードに対する%)。盤面の演出(オーラ・潜伏)は、この窓に合わせる(元動画: 窓いっぱいに、少しはみ出す)
  const auraBox = framedMode ? { left: `${fw[0] + fw[2] / 2}%`, top: `${fw[1] + fw[3] / 2}%`, height: `${fw[3] * 1.33}%`, width: `${fw[2] * 0.97}%` } : { left: '50%', top: '50%', height: '130%' }
  if (unit.alive) lastHp.current = unit.hp
  const vanishing = !!(fx && fx.die === 'vanish')
  const vDelay = fx && fx.vfx === 'odin' ? ODIN_HIT_MS / 1000 : 0.04 // 消滅の始まりの遅れ(オーディンは、光の柱が着弾してから)
  const hpShown = vanishing && !unit.alive ? lastHp.current : unit.hp
  const ratio = Math.max(0, hpShown / unit.maxHp)
  const hpColor = ratio > 0.5 ? C.hp : ratio > 0.25 ? C.hpMid : C.hpLow
  const cards3d = useCards3D() && framedMode // 3D盤面の板が、枠・イラスト・数字を描いている(ここでは透明にする)
  const atkNow = Math.round(unit.skill?.stat === 'mag' ? refStatValue(unit, unit.skill) : unit.atk)
  const hpNow = Math.ceil(unit.alive || vanishing ? hpShown : 0)
  const hpTxtColor = (hpStyle(hpShown, unit, true) || {}).color || '#fff'
  const barColor = ratio > 0.5 ? '#37d67a' : ratio > 0.25 ? '#e0b030' : '#e04545'
  const desc3d = framedMode ? JSON.stringify({ img: FR.img, follower: !!FR.follower, amulet: !!unit.isAmulet, win: fw, cir: FR.cir, atkP: FR.atk, hpP: FR.hp, ban: FR.ban, name: unit.name, art: art ? { src: art.src, fx: art.fx, fy: art.fy, z: unit.isAmulet ? 1 : BOARD_ART_ZOOM } : null, atk: atkNow, hp: hpNow, spd: Math.round(unit.spd), atkUp: unit.atk > unit.base?.atk, hpColor: hpTxtColor, ratio, barColor }) : null
  useLayoutEffect(() => { if (desc3d) publishCard(unit.uid, desc3d); else removeCard(unit.uid) }, [desc3d, unit.uid])
  useLayoutEffect(() => () => removeCard(unit.uid), [unit.uid])
  // カウントダウンの数字は、演出の途中(球と光が最も強いころ)で新しい数に切り替わる(動画のとおり)。それまでは、進む前の数を見せる
  const [cdOld, setCdOld] = useState(false)
  const [cdFrom, setCdFrom] = useState(null)
  const cdShownRef = useRef(null) // 直前に画面に出していた数(これより小さい数へ進むときだけ、前の数から切り替える。出していた数より大きい数を出して、一瞬増えて見えるのを防ぐ)
  const cdFx = !!(fx && fx.kind === 'countdown')
  // 1回のカウントダウン(数が1つ進む)では、演出は1回だけ。同じ数のまま別のまとまりで、もう一度 countdown が来ても、再び流さない
  const cdPlay = useRef({ v: null, t: null })
  let cdShowFx = false
  if (cdFx) {
    if (cdPlay.current.v !== unit.countdown || cdPlay.current.t === tick) { cdPlay.current = { v: unit.countdown, t: tick }; cdShowFx = true }
  }
  useLayoutEffect(() => {
    if (!cdFx) { setCdOld(false); return }
    const from = cdShownRef.current
    const old = from != null && unit.countdown != null && from > unit.countdown
    setCdFrom(old ? from : null)
    setCdOld(old)
    if (!old) return
    const t = setTimeout(() => setCdOld(false), ((fx.delay || 0) + 0.2) * 1000)
    return () => clearTimeout(t)
  }, [tick, cdFx])
  const cdShown = unit.countdown != null ? (cdOld && cdFx && cdFrom != null ? cdFrom : unit.countdown) : null // 大きな数字(動画のとおり、カードの右下)に出す。小さい「CD n」の札は出さない
  useLayoutEffect(() => { cdShownRef.current = cdShown })
  // 破壊・消滅の演出中は、まだ生きているときの見た目のまま(演出のあと、暗い半透明の「戦闘不能」の札に変わって残らないように)。演出が終わったら、そっと消す
  const dying = !!(fx && fx.die)
  const gone = !unit.alive && !dying
  // ダメージの数字は、カードの外(body)に出す。カードは、倒れるとき暗く・透明になるが、数字までは暗くしないため。カードの位置と大きさに合わせて重ねる
  const rootRef = useRef(null)
  const [numBox, setNumBox] = useState(null)
  const showNums = !!(fx && fx.kind === 'damage' && fx.parts)
  useLayoutEffect(() => {
    const el = rootRef.current
    if (!showNums || !el) return
    const r = el.getBoundingClientRect()
    setNumBox({ tick, l: r.left, t: r.top, w: el.offsetWidth, h: el.offsetHeight, s: el.offsetWidth ? r.width / el.offsetWidth : 1 })
  }, [tick, showNums])
  useLayoutEffect(() => { // 統合の光の玉の出発点: アミュレットが画面にいるあいだ、位置を覚えておく
    if (unit.isAmulet && unit.alive && rootRef.current) { const r = rootRef.current.getBoundingClientRect(); AMULET_POS[unit.uid] = { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
  })
  const glowRgb = active ? teamRgb(TEAM_COLOR[unit.team]) : GLOW_YELLOW // 手番のユニット: チームの色(自分=黄色)の光 / 対象にできるユニット: 黄色の光
  return (
    <div
      ref={rootRef}
      data-uid={unit.uid}
      data-field={unit.field}
      data-alive={unit.alive ? 'true' : 'false'}
      data-selectable={selectable ? 'true' : 'false'}
      data-field-card={unit.alive ? '1' : undefined}
      data-selected={selected ? '1' : undefined}
      tabIndex={unit.alive ? 0 : undefined}
      role="button"
      data-frame3d={framedMode ? '1' : undefined}
      data-vanishing={vanishing ? '1' : undefined}
      data-summon={cards3d && fx && fx.kind === 'summon' && !fx.die && unit.alive ? String(tick) : undefined}
      aria-label={unit.name}
      onClick={onClick}
      onFocus={onFocusCard}
      onPointerDown={onDragStart || undefined}
      data-draggable={onDragStart ? '1' : undefined}
      style={{
        ...(onDragStart ? { touchAction: 'none', cursor: 'grab' } : null), // いま動くユニット: 相手へドラッグして攻撃(スマホで、ドラッグ中に画面が動かないように)
        minWidth: 0, boxSizing: 'border-box', padding: big ? 10 : 4, ...(big ? { minHeight: 112 } : { height: 106, overflow: 'visible' }), // 戦闘画面が動かないように、スマホ幅のカードは高さを固定 borderRadius: big ? 10 : 8, fontSize: big ? 13 : 10, lineHeight: 1.3,
        background: C.card,
        borderRadius: big ? 9 : 7, // 黄色い光(inset -3 / 角丸 12・10)と同じ中心の丸み。レア度の枠・破壊の光は inherit で追従
        opacity: 1,
        border: `2px solid ${unit.rarity && !gone && !selected && !checked && !selectable && !inspected ? 'transparent' : selected || checked ? C.active : selectable ? C.ink : inspected ? C.mute : C.line}`, // レア度の枠があるカードは、ふだんの縁を透明にして、レア度の枠を縁の代わりにする(二重にしない)
        boxShadow: selected ? `0 0 0 3px ${alpha(C.active, 33)}` : 'none',
        cursor: 'pointer', position: 'relative',
        transition: 'transform 0.18s ease-out', willChange: selectable && lift ? 'transform' : undefined,
        ...(selectable && lift && !gone ? { transform: 'translateY(-8px)', zIndex: 1 } : {}), // 能力の対象にできるユニットだけ、少し上がる(オレンジの光もつく。通常攻撃の対象では上がらない。動かすのは transform だけ)
        ...(hl ? { boxShadow: `0 0 0 4px ${C.active}`, transform: 'scale(1.03)', zIndex: 2 } : {}),
        ...(fx && fx.kind === 'evolve' ? { zIndex: 4 } : {}),
        ...(fx && fx.kind === 'damage' ? { animation: `${tick % 2 ? 'feel-shake' : 'feel-shake2'} 0.4s${fx.die === 'destroy' ? ', feel-d-melt 0.18s ease-in forwards, ' + (unit.field === 'main' ? 'feel-d-fadem' : 'feel-d-fade') + ' 0.27s ease-in 0.24s forwards' : fx.die === 'vanish' ? `, feel-d-frame 0.03s ease-in ${fx.vfx === 'odin' ? ODIN_HIT_MS / 1000 : 0.04}s forwards` : ''}` } : fx && fx.die === 'destroy' ? { animation: `feel-d-melt 0.18s ease-in forwards, ${unit.field === 'main' ? 'feel-d-fadem' : 'feel-d-fade'} 0.27s ease-in 0.24s forwards` } : fx && fx.die === 'vanish' ? { animation: `feel-d-frame 0.03s ease-in ${fx.vfx === 'odin' ? ODIN_HIT_MS / 1000 : 0.04}s forwards` } : {}), // 破壊: ドクロが出る前に、ユニットがぼやけて、下へ溶けるように崩れる
        // 攻撃する側: チームの色で光って、相手のほうへ少し出る / 受ける側: 赤く縁どる(揺れとダメージの数字は、いままでどおり)
        ...(fx && fx.kind === 'summon' && !fx.die && unit.alive && !cards3d ? { animation: 'feel-drop-in 0.62s cubic-bezier(0.3, 0.7, 0.4, 1) both', willChange: 'transform, opacity' } : {}), // 召喚: 3Dのように、上からポンと置かれる(落ちてきて、着地で少しつぶれ、はずむ)。動かすのは transform と opacity だけ
        ...(role === 'attacker' ? { boxShadow: `0 0 0 3px ${TEAM_COLOR[unit.team]}, 0 0 18px 2px ${alpha(TEAM_COLOR[unit.team], 60)}`, zIndex: 3, animation: `${unit.team === 'A' ? 'feel-lunge-up' : 'feel-lunge-down'} 0.5s ease-out` } : {}),
        ...(fx && fx.die ? { zIndex: 6 } : {}), // 破壊・消滅のエフェクトは、カードより大きい。となりのカードの下に隠れて途切れないよう、このカードを前に出す
        // 倒れたキャラ: 外枠と背景を消して、名前とHPバーだけを薄く残す(場所はそのまま。並びがずれない)
        ...(gone ? { opacity: 0, background: 'transparent', border: '2px solid transparent', boxShadow: 'none', pointerEvents: 'none', transition: 'background 0.35s, border-color 0.35s, box-shadow 0.35s' } : {}),
        ...(role === 'target' || role === 'guard' ? { boxShadow: `0 0 0 3px ${role === 'guard' ? C.player : C.bad}, 0 0 16px 2px ${alpha(role === 'guard' ? C.player : C.bad, 55)}`, zIndex: 2 } : {}),
        ...(framedMode ? { width: big ? '100%' : 'calc(100% + 4px)', maxWidth: big ? CARD_MAXW : 130, aspectRatio: '1 / 1.19', height: 'auto', containerType: 'inline-size', padding: 0, background: 'transparent', margin: big ? '0 auto' : '0 -2px', alignSelf: 'center', minHeight: 0 } : {}), // 枠のカード: 縦長(3:4)。高さは盤面のまま
      }}
    >
      {!gone && !framedMode && unit.rarity && (vanishing ? <span aria-hidden="true" style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none', animation: `feel-d-fade2 0.03s ease-in ${vDelay}s forwards`, willChange: 'opacity' }}><RarityFrame rarity={unit.rarity} big={big} /></span> : <RarityFrame rarity={unit.rarity} big={big} />)} {/* 消滅: カードの枠(feel-d-frame)と同じ速さで、レア度の枠も消す(枠だけ残らない) */}
      {checked && !gone && <span aria-hidden="true" data-testid="picked-check" style={{ position: 'absolute', top: -9, right: -9, width: big ? 30 : 26, height: big ? 30 : 26, borderRadius: '50%', background: C.active, color: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: big ? 18 : 16, fontWeight: 900, lineHeight: 1, boxShadow: '0 1px 6px rgba(0,0,0,0.55)', border: '2px solid #fff', pointerEvents: 'none', zIndex: 4 }}>✓</span>}
      {((selectable && lift) || active) && !gone && !vanishing && <span aria-hidden="true" data-testid={active ? 'active-glow' : 'sel-glow'} style={{ position: 'absolute', inset: -5, borderRadius: big ? 12 : 10, border: `3px solid rgba(${glowRgb},0.8)`, boxShadow: `0 0 7px 3px rgba(${glowRgb},0.55), 0 0 16px 7px rgba(${glowRgb},0.28), inset 0 0 0 1px rgba(${glowRgb},0.9)`, pointerEvents: 'none', zIndex: 3, willChange: 'opacity', animation: 'feel-sel-glow 1.1s ease-in-out infinite' }} />}
      {fx && fx.die === 'destroy' && fx.evid && <EvidenceBreakFx key={`evb-${tick}`} big={big} />}
      {fx && fx.die === 'destroy' && !fx.evid && <span key={`dg-${tick}`} aria-hidden="true" style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', background: '#fff', pointerEvents: 'none', zIndex: 4, opacity: 0, animation: 'feel-d-glow 0.27s ease-in forwards', willChange: 'opacity' }} />}
      {fx && fx.die === 'destroy' && !fx.evid && (
        // 破壊の演出: 白熱のフラッシュ → 赤い円(縁は桃色の輪、外側に暗い赤のにじみ。墓場が増えるときは、黒いドクロ入り)→ 透ける白い破片が散り、ドクロが溶け、円が赤いもやになって、火の粉と暗いかけらを散らして消える
        <span key={`des-${tick}`} aria-hidden="true" data-testid="fx-destroy" style={{ position: 'absolute', left: '50%', top: '50%', height: '120%', aspectRatio: '1', transform: 'translate(-50%, -50%)', pointerEvents: 'none', zIndex: 9 }}>
          <span style={{ position: 'absolute', inset: '8%', borderRadius: '24%', background: 'radial-gradient(circle, #fff 0%, #ffe2b0 45%, rgba(255,150,70,0.8) 75%, rgba(255,120,60,0) 100%)', boxShadow: '0 0 20px 6px rgba(255,170,90,0.8)', opacity: 0, animation: 'feel-d-flash 0.12s ease-out 0.12s forwards' }} />
          {fx.lw && (
            <>
          <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle at 50% 46%, #ff9a7e 0%, #fb6a50 55%, #ec4733 85%, #ffa58c 100%)', boxShadow: 'inset 0 0 0 2px rgba(255,205,180,0.85), 0 0 12px 3px rgba(255,80,60,0.85), 0 0 30px 12px rgba(120,10,10,0.55)', animation: 'feel-d-orb 0.48s ease-out 0.12s both' }}>
            {fx.lw && <Skull />}
          </span>
          {CONFETTI.map((c, n) => (
            <span key={n} style={{ position: 'absolute', left: '50%', top: '50%', width: c.size, height: c.size, marginLeft: -c.size / 2, marginTop: -c.size / 2, clipPath: c.tri ? 'polygon(0 100%, 50% 0, 100% 100%)' : 'polygon(10% 0, 100% 20%, 90% 100%, 0 80%)', background: 'linear-gradient(135deg, #ffffff 0%, #d6e8ff 50%, #ffe0ea 100%)', '--x': c.x, '--y': c.y, '--dx': c.dx, '--dy': c.dy, '--rot': c.rot, animation: `feel-d-conf 0.36s ease-out ${(c.delay + 0.2) * 0.6}s both` }} />
          ))}
          {EMBERS.map((m, n) => (
            <span key={`e${n}`} style={{ position: 'absolute', left: '50%', top: '50%', width: m.dark ? 4 : 5, height: m.dark ? 4 : 5, marginLeft: -2, marginTop: -2, borderRadius: m.dark ? 1 : '50%', background: m.dark ? '#5a1210' : '#ffd27a', boxShadow: m.dark ? 'none' : '0 0 6px 2px rgba(255,160,50,0.9)', '--dx': m.dx, '--dy': m.dy, animation: `feel-d-ember 0.48s ease-out 0.12s both` }} />
          ))}
            </>
          )}
          {!fx.lw && (
            // ラストワードなし: 金白の閃光 → 金色のもやと、きらめく粒が散って消える(ドクロも赤い円も出ない)
            <>
              <span style={{ position: 'absolute', inset: '-6%', borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,246,200,0.95) 0%, rgba(255,214,110,0.6) 40%, rgba(255,190,70,0) 72%)', opacity: 0, animation: 'feel-d-haze 0.8s ease-out 0.1s both', willChange: 'transform, opacity' }} />
              {GOLD.map((g, n) => (
                <span key={`g${n}`} style={{ position: 'absolute', left: '50%', top: '50%', width: g.size, height: g.size, marginLeft: -g.size / 2, marginTop: -g.size / 2, borderRadius: '50%', background: g.col, boxShadow: '0 0 6px 2px rgba(255,205,90,0.9)', opacity: 0, '--dx': g.dx, '--dy': g.dy, animation: `feel-d-gold ${g.dur}s ease-out ${g.delay}s both`, willChange: 'transform, opacity' }} />
              ))}
            </>
          )}
        </span>
      )}
      {vanishing && cards3d && <span aria-hidden="true" data-vfade="1" style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none', animation: `feel-d-fade2 0.03s ease-in ${vDelay}s forwards` }} />} {/* 3D盤面の消滅: 青い光の円が広がるころ、3Dのカードを透明にする(board3d が、この要素の opacity を読む) */}
      {fx && fx.die === 'vanish' && fx.vfx === 'odin' && <OdinVanish key={`od-${tick}`} />}
      {fx && fx.die === 'vanish' && (fx.vfx === 'odin' ? <After key={`van-${tick}`} ms={ODIN_HIT_MS}><VanishFx ms={VANISH_BASE_MS * VANISH_SLOW} /></After> : <VanishFx key={`van-${tick}`} ms={VANISH_BASE_MS * VANISH_SLOW} />)}
      {unit.alive && iconKeysOf(unit).length > 0 && <KeywordIcons key={iconKeysOf(unit).join()} keys={iconKeysOf(unit)} big={big} flagTick={flagTick} />}
      {unit.alive && (unit.keywords || []).includes('guard') && (
        // 【守護】の盤面エフェクト: 縦長の盾(カードに収まる比率)の輪郭が、内側から現れて外側へ広がりながら消える。2枚が半周期ずらして繰り返す
        <span aria-hidden="true" data-testid="fx-guard-idle" style={{ position: 'absolute', left: '50%', top: '50%', height: '94%', aspectRatio: '0.78', transform: 'translate(-50%, -50%)', pointerEvents: 'none', zIndex: 4 }}>
          {[0, 1].map((n) => (
            <svg key={n} viewBox="0 0 78 100" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible', animation: `feel-guard-wave 2.2s ease-out ${n * -1.1}s infinite both`, filter: 'drop-shadow(0 0 3px rgba(150,255,60,0.9))' }}>
              <path d="M39 2 L74 10 V44 C74 70 57 88 39 98 C21 88 4 70 4 44 V10 Z" fill="rgba(150,255,60,0.07)" stroke="#b6ff4a" strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              <path d="M39 9 L67 15 V43 C67 65 53 80 39 89 C25 80 11 65 11 43 V15 Z" fill="none" stroke="rgba(214,255,120,0.9)" strokeWidth="1.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
          ))}
        </span>
      )}
      {unit.alive && (unit.keywords || []).includes('intimidate') && (
        // 【威圧】の盤面エフェクト(元動画どおり): ユニットの上に重なる◇(ひし形)の黄緑の光の帯。中は空いていて、帯はやわらかく、炎のようにギザギザとゆらめく。カードの縁には、淡い青緑の光の線
        <span aria-hidden="true" data-testid="fx-intimidate-idle" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 3 }}>
          {/* 炎のゆらぎは、事前に作った8コマの高解像度画像(public/fx)を順に切り替えて出す。フィルターの計算は使わない(動かすのは opacity だけ) */}
          <span style={{ position: 'absolute', inset: 0, opacity: 0.95, animation: 'feel-int-pulse 2.4s ease-in-out infinite', willChange: 'opacity', isolation: 'isolate' }}>
            {(framedMode ? Array.from({ length: 16 }, (_, k) => k) : [0, 1, 2, 3, 4, 5, 6, 7]).map((k) => (
              framedMode ? ( // 枠つき: 外へ流れるエメラルド〜ミント〜金色の炎のリング(WebGL2のシェーダーから16コマのループに焼いてある。tools/aura-shader/)。リングを絵の窓の縁に合わせる
                <img key={k} src={`${import.meta.env.BASE_URL || '/'}fx/aura-${k}.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', left: `${fw[0] + fw[2] / 2}%`, top: `${fw[1] + fw[3] / 2}%`, width: `${(fw[2] * 1.04) / 0.48}%`, height: `${(fw[3] * 1.1) / 0.57}%`, transform: 'translate(-50%, -50%)', opacity: 0, mixBlendMode: 'plus-lighter', animation: `feel-int-x16 1.6s linear ${-k * 0.1}s infinite`, willChange: 'opacity' }} />
              ) : (
              <img key={k} src={`/fx/intimidate-${k}.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', left: '50%', top: '50%', height: '200%', aspectRatio: '1', transform: 'translate(-50%, -50%)', opacity: 0, animation: `feel-int-f8 0.9s steps(1, end) ${k * 0.1125}s infinite` }} />
              )
            ))}
          </span>
          {!framedMode && <span style={{ position: 'absolute', inset: 0, borderRadius: 8, border: '1.5px solid rgba(160,245,205,0.85)', boxShadow: '0 0 6px 1px rgba(150,245,190,0.7), inset 0 0 6px rgba(150,245,190,0.5)' }} />}
        </span>
      )}
      {unit.alive && (unit.keywords || []).includes('stealth') && unit.stealth && (
        // 【潜伏】の盤面エフェクト(元動画どおり): ユニットの上に、薄紫がかった灰色のもくもくした煙がかかる。縁・外側ほど濃く、中央はユニットの絵が見える。明るい筋と暗い影がまだらに混ざり、2層が逆向きにゆっくり渦を巻く。カードの枠からはみ出し、輪郭は雲のように不定形
        <span aria-hidden="true" data-testid="fx-stealth-idle" style={{ position: 'absolute', inset: framedMode ? `${fw[1] - 12}% ${100 - fw[0] - fw[2] - 12}% ${100 - fw[1] - fw[3] - 12}% ${fw[0] - 12}%` : '-24% -30%', overflow: 'hidden', pointerEvents: 'none', zIndex: 5, ...(framedMode ? {} : { WebkitMaskImage: 'radial-gradient(ellipse closest-side, #000 58%, rgba(0,0,0,0.7) 78%, transparent 100%)', maskImage: 'radial-gradient(ellipse closest-side, #000 58%, rgba(0,0,0,0.7) 78%, transparent 100%)' }), animation: 'feel-stl-in 0.6s ease-out both' }}>
          {/* 元動画: 煙は回らず、その場でゆっくり形を変える(もくもく)。事前に作った高解像度の煙の画像(public/fx)を、順にクロスフェードして形を変え、ごくゆっくり漂わせる。動かすのは transform と opacity だけなので、GPUで60fps以上で動く */}
          {framedMode ? ( // 枠つき: 元動画どおり、青みがかった灰色の煙(縁が濃く、中央は薄い)。形の違う3枚(灰→青→青紫)を、ゆっくりクロスフェードして、色と形が移る。透明度は画像に焼いてあるので、マスクは不要
            <span style={{ position: 'absolute', inset: 0, animation: 'feel-stl-breathe 3.2s ease-in-out infinite', willChange: 'opacity' }}>
              {['a', 'b', 'c'].map((id, k) => (
                <span key={id} style={{ position: 'absolute', inset: 0, animation: `feel-stl-drift${k % 2 + 1} ${8 + k}s ease-in-out ${-k * 2.5}s infinite alternate`, willChange: 'transform' }}>
                  <img src={`${import.meta.env.BASE_URL || '/'}fx/stealth2-${id}.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, animation: `feel-stl-xf 9s linear ${-k * 3}s infinite`, willChange: 'opacity' }} />
                </span>
              ))}
            </span>
          ) : null}
          {!framedMode && (
          <span style={{ position: 'absolute', inset: 0, WebkitMaskImage: 'radial-gradient(ellipse 40% 38% at 50% 50%, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.9) 100%)', maskImage: 'radial-gradient(ellipse 40% 38% at 50% 50%, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.9) 100%)', animation: 'feel-stl-breathe 3.2s ease-in-out infinite', willChange: 'opacity' }}>
            {[['d2', 0, 1, 6.8, 9], ['d1', -3.4, 2, 6.8, 9], ['l1', 0, 2, 7.2, 8], ['l2', -2.4, 1, 7.2, 8], ['l3', -4.8, 2, 7.2, 8]].map(([id, off, dr, xf, dd]) => (
              <span key={id} style={{ position: 'absolute', inset: '-20%', opacity: id[0] === 'd' ? 0.8 : 1, animation: `feel-stl-drift${dr} ${dd}s ease-in-out ${off}s infinite alternate`, willChange: 'transform' }}>
                <img src={`/fx/stealth-${id}.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', animation: `feel-stl-xf ${xf}s linear ${off}s infinite`, willChange: 'opacity' }} />
              </span>
            ))}
          </span>
          )}
        </span>
      )}
      {unit.alive && ((unit.keywords || []).includes('earthSign') || (unit.keywords || []).includes('noAbilityDestroy')) && ( // 土の印と、「能力によって破壊できない」は、同じオレンジの円
        // 【土の印】を持つユニットの盤面エフェクト: オレンジの円(縁は左側がやや太い)。縁がゆっくり脈打ち、上のほうから、オレンジのもやが内側へ湧いては引くのを繰り返す。縁に明るい筋が回る
        <span aria-hidden="true" data-testid="fx-earth-idle" style={{ position: 'absolute', left: '50%', top: '50%', height: '100%', aspectRatio: '1', borderRadius: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none', zIndex: 3, overflow: 'hidden',
          background: 'radial-gradient(circle at 56% 50%, rgba(255,140,30,0) 0%, rgba(255,140,30,0.08) 42%, rgba(255,140,20,0.62) 62%, rgba(255,148,22,1) 84%, rgba(255,172,48,0.97) 95%, rgba(255,172,48,0) 100%)',
          boxShadow: '0 0 10px 2px rgba(255,140,20,0.55)', animation: 'feel-earth-idle 2.6s ease-in-out infinite' }}>
          <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(ellipse 70% 38% at 40% 22%, rgba(255,175,60,0.75) 0%, rgba(255,160,40,0.35) 55%, rgba(255,150,30,0) 100%)', animation: 'feel-earth-haze 2.6s ease-in-out infinite' }} />
          <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(ellipse 45% 30% at 68% 30%, rgba(255,185,80,0.6) 0%, rgba(255,160,40,0) 100%)', animation: 'feel-earth-haze 2.6s ease-in-out -1.3s infinite' }} />
          <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'conic-gradient(from 0deg, rgba(255,230,140,0) 0%, rgba(255,230,140,0.40) 12%, rgba(255,230,140,0) 30%, rgba(255,230,140,0) 55%, rgba(255,230,140,0.32) 68%, rgba(255,230,140,0) 85%)', WebkitMaskImage: 'radial-gradient(circle, transparent 52%, #000 74%)', maskImage: 'radial-gradient(circle, transparent 52%, #000 74%)', animation: 'feel-earth-spin 9s linear infinite' }} />
        </span>
      )}
      {unit.alive && ((unit.keywords || []).includes('aura') || (unit.keywords || []).includes('earthSign') || (unit.keywords || []).includes('evidence')) && ( // 【土の印】【証拠】は、オーラと同じ効果(相手の能力で選ばれない)を持つので、オーラのエフェクトも出る
        // 【オーラ】の盤面エフェクト: 7枚の淡い緑のひし形(1-2-1-2-1の並び)が、上から順に、グラデーションのようにフェードイン → フェードアウトを繰り返す
        <span aria-hidden="true" data-testid="fx-aura-idle" style={{ position: 'absolute', ...auraBox, ...(framedMode ? {} : { aspectRatio: '0.5' }), transform: 'translate(-50%, -50%)', pointerEvents: 'none', zIndex: 4 }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
            {/* 元動画: すりガラスのようなひし形。内側は白っぽく光り(中央のひし形は、とくに明るい)、縁は左上が白く・右下が緑に沈む。ひし形のすき間は、暗い筋(×の線)になる */}
            <defs>
              <linearGradient id="au-fill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="rgba(200,255,228,0.66)" /><stop offset="0.5" stopColor="rgba(140,240,205,0.54)" /><stop offset="1" stopColor="rgba(120,228,186,0.54)" />
              </linearGradient>
              <radialGradient id="au-core" cx="0.5" cy="0.5" r="0.5">
                <stop offset="0" stopColor="rgba(255,255,236,0.85)" /><stop offset="0.55" stopColor="rgba(235,255,214,0.35)" /><stop offset="1" stopColor="rgba(220,255,210,0)" />
              </radialGradient>
              <linearGradient id="au-edge" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="rgba(236,255,244,0.95)" /><stop offset="1" stopColor="rgba(200,246,216,0.8)" />
              </linearGradient>
            </defs>
            {[[50, 16.67], [25, 33.33], [75, 33.33], [50, 50], [25, 66.67], [75, 66.67], [50, 83.33]].map(([cx, cy], n) => {
              // 元動画: 正方形を45度まわしたものではなく、縦長のひし形(幅:高さ = 3:4)。7つが、辺でぴったり並ぶ(上・左右・中央・左右・下)。全体は、窓の幅の約0.97倍・高さの約1.33倍。ひし形の間は、1つぶんの約14%あける
              const dia = (k) => `M${cx} ${cy - 16.67 * k} L${cx + 25 * k} ${cy} L${cx} ${cy + 16.67 * k} L${cx - 25 * k} ${cy} Z`
              return (
                <g key={n} style={{ animation: `feel-aura-idle 2.6s ease-in-out ${[0, 0.14, 0.14, 0.28, 0.42, 0.42, 0.56][n]}s infinite both` }}>
                  <path d={dia(0.93)} fill="none" stroke="rgba(10,14,40,0.72)" strokeWidth="5" strokeLinejoin="miter" vectorEffect="non-scaling-stroke" />
                  <path d={dia(0.86)} fill="url(#au-fill)" />
                  {n === 3 && <path d={dia(0.82)} fill="url(#au-core)" />}
                  <path d={dia(0.86)} fill="none" stroke="url(#au-edge)" strokeWidth="2" strokeLinejoin="miter" vectorEffect="non-scaling-stroke" />
                </g>
              )
            })}
          </svg>
        </span>
      )}
      {(role === 'target' || role === 'guard') && (
        // 共通の攻撃エフェクト: 当たった瞬間に、白い閃光・×の切り筋・広がる輪が出る(ガードのときは、黄色い輪が広がる)。カードの外にも少しはみ出して、目立たせる
        <span key={`hit-${tick}`} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8 }}>
          {role === 'target' && fx && fx.kind === 'damage' && fx.physical ? (
            <HitBurstFx heavy={!!fx.heavy} />
          ) : role === 'target' && fx && fx.kind === 'damage' && fx.magic ? (
            <MagicHitFx key={`mg-${tick}`} srcUid={fx.src} fromPlayer={fx.spell ? (fx.spellTeam === ME ? 'me' : 'opp') : null} heavy={!!fx.heavy} />
          ) : role === 'target' ? (
            <>
              <span style={{ position: 'absolute', inset: fx && fx.heavy ? -26 : -10, borderRadius: 14, background: 'radial-gradient(circle at 50% 50%, #fff 0%, rgba(255,120,110,0.85) 35%, rgba(255,60,60,0) 72%)', animation: 'feel-flash 0.55s ease-out forwards' }} />
              {fx && fx.heavy && <span style={{ position: 'absolute', left: '50%', top: '50%', width: '105%', aspectRatio: '1', borderRadius: '50%', border: '3px solid rgba(255,255,255,0.9)', boxShadow: '0 0 16px 3px rgba(255,170,150,0.85)', animation: 'feel-guard 0.62s ease-out 0.06s both' }} />}
              <span style={{ position: 'absolute', left: '-20%', top: '50%', width: '140%', height: 7, marginTop: -3, borderRadius: 4, background: '#fff', boxShadow: '0 0 10px 3px rgba(255,255,255,0.95), 0 0 18px 6px rgba(255,90,90,0.8)', transformOrigin: 'center', animation: 'feel-slash 0.5s ease-out forwards' }} />
              <span style={{ position: 'absolute', left: '-20%', top: '50%', width: '140%', height: 7, marginTop: -3, borderRadius: 4, background: '#fff', boxShadow: '0 0 10px 3px rgba(255,255,255,0.95), 0 0 18px 6px rgba(255,90,90,0.8)', transformOrigin: 'center', animation: 'feel-slash2 0.5s ease-out 0.06s both' }} />
              <span style={{ position: 'absolute', left: '50%', top: '50%', width: '70%', aspectRatio: '1', borderRadius: '50%', border: '4px solid #fff', boxShadow: '0 0 12px 2px rgba(255,110,110,0.9)', animation: 'feel-guard 0.5s ease-out forwards' }} />
            </>
          ) : (
            <span style={{ position: 'absolute', left: '50%', top: '50%', width: '70%', aspectRatio: '1', borderRadius: '50%', border: `4px solid ${C.player}`, boxShadow: `0 0 12px 2px ${C.player}`, animation: 'feel-guard 0.55s ease-out forwards' }} />
          )}
        </span>
      )}
      {fx && fx.kind === 'finisher' && <FinisherA key={`fa-${tick}`} />}
      {cdShowFx && (fx.die === 'destroy'
        // 破壊で、カードが下へ伸びて溶けるとき、中の演出まで伸びないように、同じ動きを逆に掛けて打ち消す(原点も同じ)
        ? <span aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 9, transformOrigin: '50% 0', animation: 'feel-d-unmelt 0.18s ease-in forwards', willChange: 'transform' }}><CountdownFx key={`cd-${unit.countdown}`} delay={fx.delay} /></span>
        : <CountdownFx key={`cd-${unit.countdown}`} delay={fx.delay} />)}
      {fx && fx.kind === 'damage' && fx.finisher && <FinisherB key={`fb-${tick}`} />}
      {fx && fx.kind === 'buff' && <BuffFx key={`bfx-${tick}`} big={big} />}
      {fx && fx.kind === 'summon' && (unit.isAmulet ? <AmuletSummonFx key={`smfx-${tick}`} big={big} /> : (SUMMON_STYLE === 'generic' ? <SummonFxGeneric key={`smfx-${tick}`} big={big} /> : <SummonFx key={`smfx-${tick}`} big={big} />))}
      {fx && (fx.kind === 'swap' || fx.swap) && <SwapFx key={`swfx-${tick}`} big={big} atk={fx.atk} hp={fx.hp} />}
      {fx && fx.kind === 'keyword' && (
        // 強化・能力付与のエフェクト: カードの周りに光(強化=金 / 付与=水色)が広がり、記号(▲ / ✦)が昇る
        <span key={`aura-${tick}`} aria-hidden="true" data-testid="fx-keyword" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 7 }}>
          <span style={{ position: 'absolute', inset: -8, borderRadius: 14, border: `3px solid ${fx.kind === 'buff' ? '#ffd24a' : '#66e0ff'}`, boxShadow: `0 0 18px 4px ${fx.kind === 'buff' ? 'rgba(255,210,74,0.75)' : 'rgba(102,224,255,0.75)'}, inset 0 0 18px 2px ${fx.kind === 'buff' ? 'rgba(255,210,74,0.45)' : 'rgba(102,224,255,0.45)'}`, animation: 'feel-aura 0.9s ease-out both' }} />
          {[0, 1, 2].map((n) => (
            <span key={n} style={{ position: 'absolute', left: `${22 + n * 28}%`, bottom: '14%', fontSize: big ? 22 : 16, fontWeight: 900, color: fx.kind === 'buff' ? '#ffd24a' : '#66e0ff', textShadow: '0 0 3px #000, 0 0 8px currentColor', animation: `feel-rise 0.9s ${n * 0.12}s ease-out both` }}>{fx.kind === 'buff' ? '▲' : '✦'}</span>
          ))}
        </span>
      )}
      {fx && fx.kind === 'evolve' && (
        // 進化のエフェクト(参考動画の再現。ユニットはひっくり返さない): ①虹色の波紋が広がり、細い光の筋が出る → ②白金の放射状の光が弾ける
        // → ③縁が金色に光る → ④白い光の球がユニットを包む → ⑤白い鎖状の輪が回って消える。質感は web/tools/bake-evolve.py で画像に焼き込み済み(動かすのは transform と opacity だけ)
        <span key={`evo-${tick}`} aria-hidden="true" data-testid="fx-evolve" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8 }}>
          <span style={{ position: 'absolute', left: '50%', top: '50%', height: '900%', aspectRatio: '1', borderRadius: '50%', transform: 'translate(-50%, -50%)', background: 'radial-gradient(circle, rgba(255,214,236,0.55) 0%, rgba(214,170,255,0.3) 38%, rgba(255,190,225,0.12) 62%, rgba(255,255,255,0) 100%)', opacity: 0, animation: 'feel-ev2-wash 0.7s ease-out 0s both', willChange: 'opacity' }} />
          <span style={{ position: 'absolute', left: '50%', top: '50%', height: '480%', aspectRatio: '1', transform: 'translate(-50%, -50%)' }}>
            {EVO_RB.map(([d, o], n) => <span key={`rb${n}`} style={{ ...EVO_L, backgroundImage: EVO_IMG('rainbow'), opacity: 0, animation: `feel-ev2-rb 0.42s ease-out ${d}s both`, '--o': o }} />)}
            <span style={{ ...EVO_L, backgroundImage: EVO_IMG('rays'), opacity: 0, animation: 'feel-ev2-ray 0.6s ease-out 0.1s both' }} />
            <span style={{ ...EVO_L, backgroundImage: EVO_IMG('rays'), opacity: 0, animation: 'feel-ev2-burst 0.34s ease-out 0.52s both' }} />
          </span>
          <span style={{ position: 'absolute', inset: 0, borderRadius: 8, background: '#fff', opacity: 0, animation: 'feel-ev2-flash 0.3s ease-out 0.1s both' }} />
          <span style={{ position: 'absolute', left: '-4%', bottom: '-4%', width: '30%', aspectRatio: '1', borderRadius: '50%', border: '3px solid rgba(150,236,255,0.95)', background: 'radial-gradient(circle, rgba(190,248,255,0.85) 0%, rgba(90,200,246,0.55) 60%, rgba(60,170,240,0.1) 100%)', boxShadow: '0 0 14px 4px rgba(110,222,255,0.8)', opacity: 0, animation: 'feel-ev2-coin 0.5s ease-out 0s both', willChange: 'transform, opacity' }} />
          <span style={{ position: 'absolute', inset: -2, borderRadius: 10, boxShadow: '0 0 16px 5px rgba(255,238,150,0.95), 0 0 30px 12px rgba(255,170,215,0.45), inset 0 0 14px 2px rgba(255,250,210,0.85)', opacity: 0, animation: 'feel-ev2-rim 1.1s ease-in-out 0.12s both', willChange: 'opacity' }} />
          <span style={{ position: 'absolute', left: '50%', top: '50%', height: '150%', aspectRatio: '1', transform: 'translate(-50%, -50%)' }}><span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(255,236,246,0.58) 38%, rgba(255,196,226,0.5) 66%, rgba(255,250,255,0.82) 86%, rgba(255,255,255,0) 100%)', boxShadow: 'inset 0 0 22px 4px rgba(255,150,205,0.55), 0 0 22px 6px rgba(255,170,215,0.55)', opacity: 0, animation: 'feel-ev2-orb 0.5s ease-out 0.38s both', willChange: 'transform, opacity' }} /></span>
          <span style={{ position: 'absolute', left: '50%', top: '50%', height: '210%', aspectRatio: '1', transform: 'translate(-50%, -50%)' }}>
            <span style={{ ...EVO_L, backgroundImage: EVO_IMG('chain'), opacity: 0, animation: 'feel-ev2-chain 0.55s ease-in-out 0.6s both' }} />
            <span style={{ ...EVO_L, backgroundImage: EVO_IMG('chain'), opacity: 0, animation: 'feel-ev2-chain2 0.55s ease-in-out 0.62s both' }} />
            <span style={{ ...EVO_L, backgroundImage: EVO_IMG('shards'), opacity: 0, animation: 'feel-ev2-shard 0.45s ease-out 0.72s both' }} />
            <span style={{ ...EVO_L, backgroundImage: EVO_IMG('shards'), opacity: 0, transform: 'scaleX(-1)', animation: 'feel-ev2-shard2 0.45s ease-out 0.77s both' }} />
          </span>
          <span style={{ position: 'absolute', left: '50%', top: '50%', height: '150%', aspectRatio: '1', marginLeft: 0, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.95)', boxShadow: '0 0 10px 2px rgba(255,255,255,0.7), inset 0 0 10px 1px rgba(255,255,255,0.5)', transform: 'translate(-50%, -50%)', opacity: 0, animation: 'feel-ev2-halo 0.4s ease-out 0.52s forwards', willChange: 'transform, opacity' }} />
          {EVO_TWINKLE.map((q, n) => <span key={`tw${n}`} style={{ position: 'absolute', left: `${q.x}%`, top: `${q.y}%`, width: q.s, height: q.s, marginLeft: -q.s / 2, marginTop: -q.s / 2, borderRadius: '50%', background: q.c, boxShadow: `0 0 ${q.s + 3}px ${q.s / 3}px ${q.c}`, opacity: 0, animation: `feel-ev2-tw ${q.dur}s ease-in-out ${q.d + 0.22}s both`, willChange: 'transform, opacity' }} />)}
          {EVO_SPARK.map((q, n) => <span key={`sp${n}`} style={{ position: 'absolute', left: `${q.x}%`, top: `${q.y}%`, width: q.s, height: q.s, marginLeft: -q.s / 2, marginTop: -q.s / 2, borderRadius: '50%', background: '#fff', boxShadow: '0 0 5px 1px rgba(170,238,255,0.95)', opacity: 0, '--dx': `${q.dx}px`, '--dy': `${q.dy}px`, animation: `feel-ev2-spark ${q.dur}s ease-out ${q.d + 0.22}s both`, willChange: 'transform, opacity' }} />)}
        </span>
      )}
      {unit.alive && unit.barrier > 0 && !(fx && fx.kind === 'block') && (
        // バリアの盤面エフェクト(元動画どおり): カードを包む水色の円。内側は薄い水色のもや、縁は太くやわらかい水色の輪。縁を淡い明るい筋がゆっくり回り、全体がゆっくり脈打つ
        <span aria-hidden="true" data-testid="fx-barrier" style={{ position: 'absolute', left: '50%', top: '50%', height: '118%', aspectRatio: '1', borderRadius: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none', zIndex: 3, overflow: 'hidden',
          background: 'radial-gradient(circle, rgba(170,240,253,0.1) 0%, rgba(170,240,253,0.14) 58%, rgba(140,232,252,0.62) 66%, rgba(80,200,246,0.84) 78%, rgba(62,186,240,0.9) 90%, rgba(100,214,250,0.75) 97%, rgba(120,224,252,0) 100%)',
          boxShadow: '0 0 12px 3px rgba(80,210,250,0.5)', animation: 'feel-earth-idle 2.6s ease-in-out infinite, feel-bar-appear 0.35s ease-out 0.4s backwards' }}>
          <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'conic-gradient(from 0deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.4) 8%, rgba(255,255,255,0) 20%, rgba(255,255,255,0) 50%, rgba(255,255,255,0.32) 58%, rgba(255,255,255,0) 70%)', WebkitMaskImage: 'radial-gradient(circle, transparent 62%, #000 74%, #000 96%, transparent 100%)', maskImage: 'radial-gradient(circle, transparent 62%, #000 74%, #000 96%, transparent 100%)', animation: 'feel-earth-spin 6s linear infinite' }} />
        </span>
      )}
      {fx && fx.kind === 'block' && (
        // バリアが壊れるエフェクト: 泡の中が白く発光 → 放射状の光が走る → 泡ごとサッと消散していく
        <span key={`bb-${tick}`} aria-hidden="true" data-testid="fx-barrier-break" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8 }}>
          <span style={{ position: 'absolute', left: '50%', top: '50%', height: '118%', aspectRatio: '1', transform: 'translate(-50%, -50%)' }}>
          <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle, rgba(170,240,253,0.1) 0%, rgba(170,240,253,0.14) 58%, rgba(140,232,252,0.62) 66%, rgba(80,200,246,0.84) 78%, rgba(62,186,240,0.9) 90%, rgba(100,214,250,0.75) 97%, rgba(120,224,252,0) 100%)', boxShadow: '0 0 14px 4px rgba(70,205,255,0.65)', animation: 'feel-bb-bubble 0.7s ease-out both' }} />
          <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 50%, #fff 0%, #fff 55%, rgba(220,250,255,0.9) 100%)', boxShadow: '0 0 22px 8px rgba(255,255,255,0.9)', opacity: 0, animation: 'feel-bb-flash 0.7s ease-out both' }} />
          </span>
          <span style={{ position: 'absolute', left: '50%', top: '50%', width: 220, height: 220, marginLeft: -110, marginTop: -110, borderRadius: '50%', background: 'repeating-conic-gradient(from 6deg, rgba(255,255,255,0.95) 0deg 1.6deg, rgba(255,255,255,0) 1.6deg 17deg)', WebkitMaskImage: 'radial-gradient(circle, #000 0%, #000 22%, transparent 68%)', maskImage: 'radial-gradient(circle, #000 0%, #000 22%, transparent 68%)', opacity: 0, animation: 'feel-bb-rays 0.7s ease-out both' }} />
          <span style={{ position: 'absolute', left: '50%', top: '50%', width: 220, height: 220, marginLeft: -110, marginTop: -110, borderRadius: '50%', background: 'repeating-conic-gradient(from 15deg, rgba(190,245,255,0.8) 0deg 1deg, rgba(255,255,255,0) 1deg 29deg)', WebkitMaskImage: 'radial-gradient(circle, #000 0%, #000 18%, transparent 62%)', maskImage: 'radial-gradient(circle, #000 0%, #000 18%, transparent 62%)', opacity: 0, animation: 'feel-bb-rays 0.7s ease-out 0.03s both' }} />
          {[[18, 22, 9], [78, 18, 7], [88, 62, 8], [12, 70, 6], [50, 90, 7], [60, 8, 6]].map(([x, y, r], n) => (
            <span key={n} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: r, height: r, marginLeft: -r / 2, marginTop: -r / 2, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #fff, rgba(190,240,255,0.5))', '--dx': `${(x - 50) * 0.7}px`, '--dy': `${(y - 50) * 0.7}px`, opacity: 0, animation: `feel-bb-mote 0.55s ease-out ${0.2 + n * 0.02}s both` }} />
          ))}
        </span>
      )}
      {unit.isAmulet && unit.alive && (unit.earthCount > 0 || unit.evidenceCount > 0) && <CountBadge kind={unit.earthCount > 0 ? 'earth' : 'evidence'} value={unit.earthCount > 0 ? unit.earthCount : unit.evidenceCount} big={big} hold={fx && fx.kind === 'merge' ? MERGE_HIT_MS : 0} />}
      {fx && fx.kind === 'act' && <ActFx key={`act-${tick}`} big={big} />}
      {fx && fx.kind === 'merge' && fx.mk !== 'evidence' && <MergeFx key={`mg-${tick}`} from={fx.from} big={big} />}
      {cdShown != null && unit.alive && cdShown > 0 && (
        <span key={`cdn-${cdShown}`} aria-hidden="true" data-testid="cd-num" style={{ position: 'absolute', right: big ? -8 : -6, bottom: big ? 2 : 0, zIndex: 8, pointerEvents: 'none', fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 700, lineHeight: 1, fontSize: big ? 56 : 40, color: '#9ff5d0', textShadow: '0 0 6px rgba(80,230,190,0.85), 0 0 14px rgba(60,200,170,0.6), 0 2px 3px rgba(0,30,40,0.9)', WebkitTextStroke: '1px rgba(0,60,60,0.55)', animation: cdFx && !cdOld ? 'feel-cd-num 0.3s ease-out' : undefined }}>{cdShown}</span>
      )}
      {role && (
        <span aria-hidden="true" style={{ position: 'absolute', left: 6, top: -9, zIndex: 6, padding: '0 6px', borderRadius: 999, fontSize: big ? 11 : 9, fontWeight: 800, lineHeight: '16px', color: '#121212', background: role === 'attacker' ? TEAM_COLOR[unit.team] : role === 'guard' ? C.player : C.bad, whiteSpace: 'nowrap', pointerEvents: 'none' }}>
          {role === 'attacker' ? '攻撃' : role === 'guard' ? 'ガード' : '被弾'}
        </span>
      )}
      {fx && fx.kind === 'heal' && <HealFx key={`heal-${tick}`}><DmgNum part={{ text: String(fx.text).replace(/^\+/, ''), dmgType: 'heal' }} big={big} /></HealFx>}
      {fx && fx.kind !== 'heal' && (
        fx.kind === 'damage' && fx.parts ? (
          // ダメージの数字: 物理=白 / 魔法=青 / 確定=虹 / 必殺=紫。大きく太く出す。必殺の紫の数字は、鎌が回りきって光った瞬間に、スキルのダメージと同時に出す
          numBox && numBox.tick === tick && typeof document !== 'undefined' ? createPortal(
            <div aria-hidden="true" style={{ position: 'fixed', left: numBox.l, top: numBox.t, width: numBox.w, height: numBox.h, transform: `scale(${numBox.s})`, transformOrigin: '0 0', pointerEvents: 'none', zIndex: 60 }}>
              <span key={tick} style={{ position: 'absolute', left: '50%', top: '22%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0, whiteSpace: 'nowrap', animation: `feel-float 1.3s ease-out ${fx.magic ? 0.2 : 0}s both` }}>
                {fx.parts.map((pt, n) => <DmgNum key={n} part={pt} crit={fx.crit && n === 0 && pt.dmgType !== 'finisher'} big={big} />)}
              </span>
            </div>, document.body) : null
        ) : fx.kind === 'buff' || fx.kind === 'summon' || fx.kind === 'swap' ? null : ( // 強化の文字(攻撃アイコン+200 など)は廃止(強化のエフェクトだけ出す。数字は、カードの数字が変わる)
        <span key={tick} style={{ position: 'absolute', left: '50%', top: '30%', zIndex: 5, pointerEvents: 'none', fontWeight: 800, fontSize: fx.crit ? (big ? 26 : 20) : (big ? 22 : 17), color: fx.kind === 'heal' ? '#3ddc97' : fx.kind === 'damage' ? '#ff5a5a' : fx.kind === 'buff' ? '#ffd24a' : fx.kind === 'keyword' ? '#66e0ff' : C.player, textShadow: '0 0 3px #000, 0 0 3px #000, 0 0 3px #000', whiteSpace: 'nowrap', animation: 'feel-float 1.2s ease-out forwards' }}>
          {fx.kind === 'buff' && fx.buffs ? fx.buffs.map((b, n) => (
            <span key={n} style={{ display: 'inline-flex', alignItems: 'center', gap: 2, marginRight: n < fx.buffs.length - 1 ? 8 : 0 }}>
              {BUFF_ICON.has(b.stat)
                ? <StatIcon stat={b.stat} style={{ width: '1.15em', height: '1.15em', filter: 'drop-shadow(0 0 2px #000)' }} />
                : b.label}
              {b.val}↑
            </span>
          )) : fx.text}
        </span>
        )
      )}
      {framedMode && (
        <div aria-hidden="false" data-testid="unit-framed" style={{ position: 'absolute', inset: FR.follower ? '0 0 7.7cqw 0' : '0 7.75cqw 7.7cqw 7.75cqw', pointerEvents: 'none', ...(cards3d ? { opacity: 0 } : {}), ...(vanishing ? { animation: `feel-d-fade2 0.03s ease-in ${vDelay}s forwards` } : {}) }}>
          <div style={{ position: 'absolute', inset: 0, ...(FR.follower ? { WebkitMaskImage: `url(${import.meta.env.BASE_URL || '/'}art/frame_${FR.img}_mask.webp)`, maskImage: `url(${import.meta.env.BASE_URL || '/'}art/frame_${FR.img}_mask.webp)`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' } : null) }}> {/* フォロワー: 絵は、枠の窓の形(上が丸いアーチ)でくり抜く */}
          <div style={{ position: 'absolute', left: FR.win[0], top: FR.win[1], width: FR.win[2], height: FR.win[3], overflow: 'hidden', background: art ? '#10161c' : 'linear-gradient(180deg, #1c2733, #0d1218)' }}>{art && (() => { const k = artFocus(art.fx, art.fy, unit.isAmulet ? 1 : BOARD_ART_ZOOM); return <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `url(${art.src}) ${art.fx}% ${art.fy}% / cover no-repeat`, transformOrigin: `${k.cx}% ${k.cy}%`, transform: k.z > 1 ? `translate(${50 - k.cx}%, ${50 - k.cy}%) scale(${k.z})` : undefined }} /> })()}
            {!unit.isAmulet && !FR.follower && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: big ? 5 : 4, background: '#1b3a43' }}>
              <div style={{ width: '100%', height: '100%', background: hpColor, transformOrigin: '0 50%', transform: `scaleX(${ratio})`, transition: 'transform 0.3s' }} />
              <LossBlink unit={unit} loss={loss} />
            </div>}
          </div>
          </div>
          <img src={`${import.meta.env.BASE_URL || '/'}art/frame_${FR.img}.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
          {FR.follower && <div data-testid="unit-hpbar" style={{ position: 'absolute', left: '7%', right: '7%', top: '100%', marginTop: '2.4cqw', height: '4.8cqw', background: '#1b3a43', borderRadius: '2cqw', overflow: 'hidden' }}>{/* HPバー: 枠の下(枠の中には入れない) */}
            <div style={{ width: '100%', height: '100%', background: hpColor, transformOrigin: '0 50%', transform: `scaleX(${ratio})`, transition: 'transform 0.3s' }} />
            <LossBlink unit={unit} loss={loss} />
          </div>}
          {(unit.isAmulet || !art) && <div style={{ position: 'absolute', left: FR.ban[0], top: FR.ban[1], width: FR.ban[2], height: FR.ban[3], display: 'flex', alignItems: 'center', ...(unit.isAmulet ? { background: 'rgba(8, 12, 20, 0.62)', borderRadius: 3 } : {}), ...(FR.follower ? { background: 'linear-gradient(90deg, rgba(8,12,20,0), rgba(8,12,20,0.62) 18%, rgba(8,12,20,0.62) 82%, rgba(8,12,20,0))', borderRadius: 4 } : null) }}>
            <NameFit text={unit.name} style={{ width: '100%', textAlign: 'center', fontSize: '8.7cqw', lineHeight: 1.1, fontWeight: 700, color: '#f6ecec', textShadow: '0 0 2px #000' }} />
          </div>}
          {[
            ['spd', FR.cir[0], FR.cir[1], <span key="s">{Math.round(unit.spd)}</span>],
            ['atk', FR.atk[0], FR.atk[1], <span key="a" style={unit.atk > unit.base?.atk ? { color: UP_GREEN } : undefined}><AnimNum value={Math.round(unit.skill?.stat === 'mag' ? refStatValue(unit, unit.skill) : unit.atk)} ms={300} /></span>],
            ['hp', FR.hp[0], FR.hp[1], <span key="h" style={hpStyle(hpShown, unit, true)}><AnimNum value={Math.ceil(unit.alive || vanishing ? hpShown : 0)} ms={300} /></span>],
          ].filter(([k]) => !unit.isAmulet).map(([k, x, y, node]) => (
            <div key={k} data-testid={k === 'spd' ? 'unit-spd' : `unit-${k}`} data-stat={k === 'atk' ? (unit.skill?.stat === 'mag' ? 'mag' : 'atk') : undefined} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: '24%', transform: 'translate(-50%, -50%)', textAlign: 'center', zIndex: 6, fontWeight: 800, fontSize: big ? 12 : 10.5, lineHeight: 1, color: '#fff', textShadow: '0 0 3px #000, 0 1px 1px #000', ...(k === 'spd' && FR.follower ? { width: '17%', aspectRatio: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'rgba(10,14,24,0.8)', border: '1px solid rgba(231,200,120,0.9)', fontSize: big ? 10 : 9 } : null) }}>{node}</div>
          ))}
        </div>
      )}
      {!framedMode && (<>
      <NameFit text={unit.name} style={{ height: big ? 36 : 26, fontWeight: big ? 700 : 400, ...(vanishing ? { animation: `feel-d-fade2 0.03s ease-in ${vDelay}s forwards`, willChange: 'opacity' } : {}) }} /> {/* 消滅: 名前も、青い光の円が広がりきる0.07秒までに消す */}
      {!unit.isAmulet && (
        <div style={{ background: '#1b3a43', height: big ? 9 : 6, borderRadius: 3, marginTop: 3, position: 'relative', ...(vanishing ? { animation: `feel-d-fade2 0.03s ease-in ${vDelay}s forwards`, willChange: 'opacity' } : {}) }}> {/* 消滅: 名前・数字と同じく、すぐ消す(青い光の中で体力バーだけが目立たないように) */}
          <div style={{ width: '100%', height: '100%', borderRadius: 3, background: hpColor, transformOrigin: '0 50%', transform: `scaleX(${ratio})`, transition: 'transform 0.3s' }} />
          <LossBlink unit={unit} loss={loss} />
        </div>
      )}
      {/* 左寄せ: 下の中央に出るアイコン(旗など)と重ならないように */}
      {/* カードの下: 名前 → HPバー → [攻撃アイコン]攻撃力 → [HPアイコン]HP(11/30 から攻撃力が先) */}
      <div style={{ marginTop: 2, color: C.mute, ...(dying && !unit.isAmulet ? { animation: `feel-d-fade2 ${vanishing ? `0.03s ease-in ${vDelay}s` : '0.2s ease-in 0.3s'} forwards`, willChange: 'opacity' } : {}) }}>
        {unit.isAmulet ? (unit.alive ? (unit.earthCount > 0 || unit.evidenceCount > 0 ? '' : '体力なし') : '消えた') : unit.alive || dying ? (
          <>
            <div data-testid="unit-atk" data-stat={unit.skill?.stat === 'mag' ? 'mag' : 'atk'} style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', paddingLeft: 6, gap: 2 }}>{/* 魔力で攻撃するユニットは、攻撃力ではなく魔力を出す */}{unit.skill?.stat === 'mag' ? <><SI k="mag" /><span style={refStatValue(unit, unit.skill) > refStatValue(unit.base || unit, unit.skill) ? { color: UP_GREEN, fontWeight: 700 } : undefined}><AnimNum value={Math.round(refStatValue(unit, unit.skill))} ms={300} /></span></> : <><SI k="atk" /><span style={unit.atk > unit.base?.atk ? { color: UP_GREEN, fontWeight: 700 } : undefined}><AnimNum value={Math.round(unit.atk)} ms={300} /></span></>}</div>
            <div data-testid="unit-hp" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', paddingLeft: 6, gap: 2 }}><SI k="hp" /><span style={hpStyle(hpShown, unit, true)}><AnimNum value={Math.ceil(unit.alive || vanishing ? hpShown : 0)} ms={300} /></span></div>
          </>
        ) : ''}
      </div>
      </>)}
      {unit.armor > 0 && <div style={{ color: C.player }}>アーマー {Math.ceil(unit.armor)}{unit.armorRate < 1 ? `(${Math.round(unit.armorRate * 100)}%)` : ''}</div>}
    </div>
  )
}

// 奥義ゲージの段階(10以上で奥義、15以上で解放奥義)
const tierOf = (g) => (g >= 15 ? '【解放奥義】' : g >= 10 ? '【奥義】' : '')

// チームの資源(MP・EP・信仰値・連携・奥義ゲージ)と、置かれているクレスト
function TeamStatus({ state, team, big = false, inline = false, flagFx = {}, onPick = null }) {
  const crests = state.crests[team]
  const chips = [
    ['MP', `${state.mp[team]}/${state.mpMax[team]}`, true],
    ['EP', state.ep[team], true],
    ['SEP', state.sep?.[team] ?? 0, EXPERIMENTAL.superEvolve],
    ['コンボ', state.comboCount?.[team] ?? 0, true],
    ['信仰', state.faith[team], state.faith[team] > 0],
    ['スペルブースト', state.boost?.[team] ?? 0, (state.boost?.[team] ?? 0) > 0],
    ['土の印', state.earth?.[team] ?? 0, (state.earth?.[team] ?? 0) > 0],
    ['墓場', state.graveyard[team], state.graveyard[team] > 0],
    ['連携', state.link[team], state.link[team] > 0],
    ['奥義', `${gaugeOf(state, team)}${tierOf(gaugeOf(state, team))}`, true],
  ]
  const col = TEAM_COLOR[team]
  return (
    <div style={{ fontSize: big ? 13 : 11, marginTop: inline ? 0 : 4, lineHeight: 1.4, display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center', fontWeight: 400 }}>
      {!inline && <b style={{ color: col, marginRight: 2 }}>{team === ME ? '自分' : '相手'}</b>}
      {chips.filter((c) => c[2]).map(([k, v]) => (
        <span key={k} style={{ padding: big ? '2px 8px' : '1px 6px', borderRadius: 999, border: `1px solid ${col}`, color: C.ink, background: alpha(col, 14), whiteSpace: 'nowrap' }}>
          <span style={{ color: col, fontWeight: 700 }}>{k}</span> {v}
        </span>
      ))}
      {crests.map((c) => (
        <span key={c.name} title={c.desc} data-testid="crest-chip" data-crest={`crest:${team}:${c.name}`} role="button" onClick={onPick ? (e) => { e.stopPropagation(); onPick(`crest:${team}:${c.name}`) } : undefined} style={{ position: 'relative', cursor: 'pointer', padding: big ? '2px 8px' : '1px 6px', borderRadius: 999, background: C.softWarn, color: C.active, whiteSpace: 'nowrap' }}>
          クレスト {c.name}{c.countdown != null ? `(${c.countdown})` : ''}
          <CrestGlow tick={flagFx[`crest:${team}:${c.name}`] || 0} id={`crest:${team}:${c.name}`} />
        </span>
      ))}
    </div>
  )
}

// ---------- PC盤面の、まわりの部品(スケッチのレイアウト) ----------
// クラス能力の欄(そのクラスのキャラがチームにいるときだけ出る): エルフ=コンボ / ナイトメア=墓場 / ウィッチ=ブースト数の表示ボタン(自分だけ)。ほかのクラスは、欄なし
const CLASS_RES = {
  'エルフ': { label: 'コンボ', of: (st, t) => st.comboCount?.[t] ?? 0 },
  'ナイトメア': { label: '墓場', of: (st, t) => st.graveyard?.[t] ?? 0 },
}
const classesOf = (state, team) => new Set(state.units.filter((u) => u.team === team && u.field === 'main').map((u) => u.class))
const classResOf = (state, team) => {
  const classes = classesOf(state, team)
  return Object.entries(CLASS_RES).filter(([c]) => classes.has(c)).map(([c, r]) => ({ key: r.label, label: r.label, value: r.of(state, team) }))
}
const sideBox = () => ({ padding: '3px 12px', borderRadius: 999, border: `1px solid ${C.line}`, background: C.card, color: C.ink, fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', lineHeight: 1.5, boxSizing: 'border-box' }) // 盤面の横の枠は、陣営の色を使わず、シンプルな色

// クレストのエリア: 丸5つ(クレストは最大5つ)。自分は上2・下3、相手は上3・下2。置かれたクレストは丸に頭文字(カウントダウンは右上の数字)。ポイントすると名前と説明
const SIDE_W = 200 // 丸のかたまりと、クラス能力の長い枠の幅
function CrestSlots({ state, team, inline = false, flagFx = {}, inspectId = null, onPick = null }) {
  const look = useUnitLook() // 最高権限の設定「イラスト」: 置かれたクレストは、専用の枠に、置いたユニットの絵を切り取って入れる
  const crests = state.crests[team] || []
  const rows = team === ME ? [2, 3] : [3, 2]
  let n = 0
  return (
    <div data-testid={`crest-slots-${team === ME ? 'me' : 'opp'}`} style={{ width: inline ? 'auto' : SIDE_W, flex: 'none', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
      {rows.map((cnt, r) => (
        <div key={r} style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          {Array.from({ length: cnt }, () => {
            const i = n++
            const c = crests[i]
            const framedC = !!c && look === 'art'
            const cart = framedC ? artOf(c.originDef?.id ?? state.units.find((u) => u.uid === c.sourceUid)?.defId) : null
            return (
              <span key={i} data-testid="crest-slot" data-crest={c ? `crest:${team}:${c.name}` : undefined} role={c ? 'button' : undefined} onClick={c && onPick ? (e) => { e.stopPropagation(); onPick(`crest:${team}:${c.name}`) } : undefined} title={c ? `${c.name}${c.countdown != null ? `(カウントダウン ${c.countdown})` : ''}\n${c.desc ?? ''}` : '空きのクレスト枠'}
                style={{ position: 'relative', width: framedC ? 40 : 38, height: framedC ? 49 : 38, borderRadius: '50%', boxSizing: 'border-box', display: 'grid', placeItems: 'center', fontSize: 16, fontWeight: 600, color: C.ink, background: c ? C.card : 'transparent', border: `2px solid ${c ? C.ink : C.mute}`, ...(framedC ? { background: 'transparent', border: 'none', borderRadius: 0 } : {}) }}> {/* クレストがなくても、丸ははっきり見える */}
                {framedC ? (
                  <>
                    <span aria-hidden="true" style={{ position: 'absolute', left: '5.6%', top: '11.9%', width: '88.5%', height: '76%', borderRadius: '50%', overflow: 'hidden', background: cart ? `#10161c url(${cart.src}) ${cart.fx}% ${cart.fy}% / 230% auto no-repeat` : 'linear-gradient(180deg, #2a3646, #10161c)', display: 'grid', placeItems: 'center', color: '#fff', fontSize: 15, fontWeight: 700 }}>{cart ? '' : c.name.slice(0, 1)}</span>
                    <img src={`${import.meta.env.BASE_URL || '/'}art/frame_crest.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
                  </>
                ) : (c ? c.name.slice(0, 1) : '')}
                {c && <CrestGlow tick={flagFx[`crest:${team}:${c.name}`] || 0} id={`crest:${team}:${c.name}`} />}
                {c && c.countdown != null && c.countdown > 0 && <span aria-hidden="true" data-testid="crest-cd-num" style={{ position: 'absolute', right: -6, bottom: -4, zIndex: 3, pointerEvents: 'none', fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: 700, lineHeight: 1, fontSize: 26, color: '#9ff5d0', textShadow: '0 0 6px rgba(80,230,190,0.85), 0 0 14px rgba(60,200,170,0.6), 0 2px 3px rgba(0,30,40,0.9)', WebkitTextStroke: '0.8px rgba(0,60,60,0.55)' }}>{c.countdown}</span>}
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}

// スペルを使った札を、画面の中央まで飛ばして止め、細かい破片にして消散させる(transform と opacity だけ・Web Animations で動かす)
function spellVanishFx(card) {
  if (!card || typeof document === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const r = card.getBoundingClientRect()
  const cx = window.innerWidth / 2, cy = window.innerHeight * 0.45
  const box = document.createElement('div')
  box.setAttribute('aria-hidden', 'true')
  box.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:9999;pointer-events:none;will-change:transform,opacity;`
  const mk = () => { const c = card.cloneNode(true); c.removeAttribute('data-testid'); c.removeAttribute('data-spell-card'); c.removeAttribute('tabindex'); c.style.cssText += ';position:absolute;inset:0;width:100%;height:100%;transform:none;transition:none;opacity:1;pointer-events:none;border-bottom:2px solid #ffe9a8;border-radius:10px;'; return c }
  box.appendChild(mk())
  document.body.appendChild(box)
  const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2), S = 1.35
  const fly = box.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx}px, ${dy}px) scale(${S})` }], { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' })
  fly.onfinish = () => { // 中央で止まったら、破壊の演出の青い版: 札が溶けて伸び → 青白い閃光 → 青い円 → 青い破片と光の粒が、四方に散り散りになる
    box.style.transform = `translate(${dx}px, ${dy}px)`; box.getAnimations().forEach((x) => x.cancel())
    const card0 = box.firstChild; card0.style.transformOrigin = '50% 0'
    card0.style.transform = `scale(${S})`; card0.style.transformOrigin = '50% 0'
    card0.style.animation = 'feel-d-melt 0.18s ease-in forwards, feel-d-fade 0.27s ease-in 0.24s forwards' // 破壊と同じ: 下へ伸びて溶け、透けて消える
    const fxBox = document.createElement('span') // 演出の枠: 札の高さの1.2倍の正方形(破壊の演出と同じ)
    const sz = r.height * S * 1.2
    fxBox.style.cssText = `position:absolute;left:50%;top:50%;width:${sz}px;height:${sz}px;margin:${-sz / 2}px 0 0 ${-sz / 2}px;pointer-events:none;`
    box.appendChild(fxBox)
    const K = 2.4 // 散る距離(札の中で起きる破壊の演出より、ずっと遠くまで散る)
    const px = (v) => `${Math.round(parseFloat(v) * K)}px`
    const add = (css, vars = {}) => { const e = document.createElement('span'); e.style.cssText = `position:absolute;${css}`; for (const k in vars) e.style.setProperty(k, vars[k]); fxBox.appendChild(e); return e }
    add('inset:8%;border-radius:24%;background:radial-gradient(circle,#fff 0%,#d8ecff 45%,rgba(90,160,255,0.8) 75%,rgba(60,120,255,0) 100%);box-shadow:0 0 20px 6px rgba(110,170,255,0.8);opacity:0;animation:feel-d-flash 0.12s ease-out 0.12s forwards;will-change:transform,opacity;')
    add('inset:0;border-radius:50%;background:radial-gradient(circle at 50% 46%,#9ad0ff 0%,#5aa2ff 55%,#2f6fe0 85%,#a8d4ff 100%);box-shadow:inset 0 0 0 2px rgba(205,230,255,0.85),0 0 12px 3px rgba(70,130,255,0.85),0 0 30px 12px rgba(10,40,120,0.55);animation:feel-d-orb 0.6s ease-out 0.12s both;will-change:transform,opacity;')
    add('inset:-6%;border-radius:50%;background:radial-gradient(circle,rgba(220,240,255,0.95) 0%,rgba(130,190,255,0.6) 40%,rgba(90,160,255,0) 72%);opacity:0;animation:feel-d-haze 0.9s ease-out 0.1s both;will-change:transform,opacity;')
    for (const c of CONFETTI) add(`left:50%;top:50%;width:${c.size * 1.5}px;height:${c.size * 1.5}px;margin:${-c.size * 0.75}px 0 0 ${-c.size * 0.75}px;clip-path:${c.tri ? 'polygon(0 100%, 50% 0, 100% 100%)' : 'polygon(10% 0, 100% 20%, 90% 100%, 0 80%)'};background:linear-gradient(135deg,#ffffff 0%,#bfe0ff 50%,#7fb6ff 100%);animation:feel-d-conf 0.7s ease-out ${(c.delay + 0.2) * 0.6}s both;will-change:transform,opacity;`, { '--x': px(c.x), '--y': px(c.y), '--dx': px(c.dx), '--dy': px(c.dy), '--rot': c.rot })
    for (const m of EMBERS) add(`left:50%;top:50%;width:${m.dark ? 4 : 5}px;height:${m.dark ? 4 : 5}px;margin:-2px 0 0 -2px;border-radius:${m.dark ? '1px' : '50%'};background:${m.dark ? '#10264f' : '#bfe6ff'};box-shadow:${m.dark ? 'none' : '0 0 6px 2px rgba(110,180,255,0.9)'};animation:feel-d-ember 0.7s ease-out 0.12s both;will-change:transform,opacity;`, { '--dx': px(m.dx), '--dy': px(m.dy) })
    for (const g of GOLD) add(`left:50%;top:50%;width:${g.size}px;height:${g.size}px;margin:${-g.size / 2}px 0 0 ${-g.size / 2}px;border-radius:50%;background:#e6f3ff;box-shadow:0 0 6px 2px rgba(110,180,255,0.9);opacity:0;animation:feel-d-gold ${g.dur * 1.3}s ease-out ${g.delay}s both;will-change:transform,opacity;`, { '--dx': px(g.dx), '--dy': px(g.dy) })
    setTimeout(() => box.remove(), 1600)
  }
}

// スペルの札: 画面の下から縦長のカードが生えている。カーソルを合わせる(スマホは押す)と上に出てきて、そのカードを上へスライドして離すと使える
const SPELL_CARD_W = 84, SPELL_CARD_H = 124, SPELL_PEEK = 46, SPELL_OPEN = 124, SPELL_PULL = 70 // 閉じているときに見える高さ / 開いたときに見える高さ / 使うのに引き上げる距離
function SpellDock({ spells, costOf, usableOf, enhanceUsableOf, onUse, onEnhance, onWiki }) {
  const framed = useUnitLook() === 'art' // 最高権限の設定「イラスト」: スペルは専用の枠で出す
  const [open, setOpen] = useState(null) // 開いている札の slot(カーソルを合わせた / 押した)
  const [drag, setDrag] = useState(null) // { slot, dy }
  const [gone, setGone] = useState([]) // 使った札(消散して、なくなる)
  const pin = useRef(null) // 押して開いたもの(カーソルが外れても閉じない)
  const start = useRef(null)
  useEffect(() => {
    const away = (e) => { if (!e.target.closest?.('[data-spell-card]')) { pin.current = null; setOpen(null) } }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [])
  const useIt = (sp, el, enhance) => { // 使う: 札を中央まで飛ばして消散させ、元の札はなくす
    // 札を、いまの見た目のまま(引き上げた位置のまま)で複製してから、なくす
    spellVanishFx(el)
    setGone((g) => [...g, sp.slot]); pin.current = null; setOpen(null); setDrag(null)
    if (enhance) onEnhance(sp); else onUse(sp)
  }
  return (
    <div data-keep="1" data-testid="spell-dock" style={{ position: 'relative', height: SPELL_PEEK, display: 'flex', justifyContent: 'center', gap: 8, padding: '0 8px', clipPath: 'inset(-400px 0 0 0)', pointerEvents: 'none' }}>
      {spells.filter((sp) => !sp.used && !gone.includes(sp.slot)).map((sp) => {
        const usable = usableOf(sp), enh = sp.enhance && enhanceUsableOf(sp)
        const isOpen = open === sp.slot || drag?.slot === sp.slot
        const dy = drag?.slot === sp.slot ? drag.dy : 0
        const ready = dy <= -SPELL_PULL && usable
        const y = (isOpen ? SPELL_CARD_H - SPELL_OPEN : SPELL_CARD_H - SPELL_PEEK) + dy
        return (
          <div
            key={sp.slot} data-spell-card={sp.slot} data-testid="spell-card" role="button" tabIndex={0}
            aria-label={`スペル ${sp.name}(MP${costOf(sp)})を使う。上にスライドしても使えます`} aria-disabled={!usable}
            onKeyDown={(e) => { if (e.key === 'Enter' && usable) { e.preventDefault(); useIt(sp, e.currentTarget, false) } }}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !drag) setOpen(sp.slot) }}
            onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !drag && pin.current !== sp.slot) setOpen((v) => (v === sp.slot ? null : v)) }}
            onPointerDown={(e) => { if (e.target.closest('button')) return; start.current = { slot: sp.slot, y: e.clientY, id: e.pointerId, moved: false }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* 無視 */ } }}
            onPointerMove={(e) => { const st = start.current; if (!st || st.slot !== sp.slot) return; const d = Math.min(0, e.clientY - st.y); if (d < -4) st.moved = true; if (st.moved) setDrag({ slot: sp.slot, dy: Math.max(-SPELL_PULL * 2, d) }) }}
            onPointerUp={(e) => {
              const st = start.current; start.current = null; if (!st || st.slot !== sp.slot) return
              const d = Math.min(0, e.clientY - st.y); setDrag(null)
              if (st.moved && d <= -SPELL_PULL && usable) { pin.current = null; setOpen(null); useIt(sp, e.currentTarget, false) } // 上にスライドして離した: 使う
              else if (!st.moved) { pin.current = pin.current === sp.slot ? null : sp.slot; setOpen(pin.current) } // 押しただけ: 開く / 閉じる(スマホ)
            }}
            onPointerCancel={() => { start.current = null; setDrag(null) }}
            style={{
              position: 'relative', flex: `0 1 ${framed ? 100 : SPELL_CARD_W}px`, minWidth: 60, height: SPELL_CARD_H, alignSelf: 'flex-end', pointerEvents: 'auto', touchAction: 'none', userSelect: 'none', cursor: usable ? 'grab' : 'default',
              transform: `translateY(${y}px)`, transition: drag ? 'none' : 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)', willChange: 'transform', zIndex: isOpen ? 30 : 1,
              borderRadius: '10px 10px 0 0', overflow: framed ? 'visible' : 'hidden', display: 'flex', flexDirection: 'column',
              background: framed ? 'transparent' : 'linear-gradient(180deg, #1f3358, #14213b)', color: '#e8edf7',
              border: framed ? 'none' : `2px solid ${ready ? '#ffe9a8' : usable ? '#c9a24a' : 'rgba(150, 160, 185, 0.55)'}`, borderBottom: 'none',
              boxShadow: framed ? (ready ? '0 0 16px 2px rgba(255, 220, 130, 0.75)' : 'none') : ready ? '0 0 16px 2px rgba(255, 220, 130, 0.75)' : '0 -2px 10px rgba(0, 0, 0, 0.35)', opacity: usable || isOpen ? 1 : 0.62,
            }}
          >
            {framed ? (
              <>
                <div aria-hidden="true" style={{ position: 'absolute', left: '14%', top: '16.4%', width: '81.3%', height: '77.9%', background: 'linear-gradient(180deg, #1c2733, #0d1218)', pointerEvents: 'none' }} />
                <img src={`${import.meta.env.BASE_URL || '/'}art/frame_spell.webp`} alt="" draggable={false} decoding="async" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
                <div style={{ position: 'absolute', left: '12.6%', top: '9.8%', width: '24%', transform: 'translate(-50%, -50%)', textAlign: 'center', fontWeight: 800, fontSize: 12, lineHeight: 1, color: '#fff', textShadow: '0 0 3px #000, 0 1px 1px #000', pointerEvents: 'none' }}>{costOf(sp)}</div>
                <div style={{ position: 'absolute', left: '25%', top: '6.3%', width: '71%', height: '8.1%', display: 'flex', alignItems: 'center', pointerEvents: 'none' }}>
                  <NameFit text={sp.name} style={{ width: '100%', textAlign: 'center', fontSize: 8, lineHeight: 1.1, fontWeight: 700, color: '#f4eeff', textShadow: '0 0 2px #000' }} />
                </div>
                <div style={{ height: '19%', flex: 'none' }} />
              </>
            ) : (<>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 5px 3px', borderBottom: '1px solid rgba(205, 214, 234, 0.3)' }}>
              <span style={{ flex: 'none', minWidth: 20, height: 20, borderRadius: 999, background: '#0d1830', border: '1px solid #c9a24a', color: '#ffe9a8', fontSize: 11, fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{costOf(sp)}</span>
              <span style={{ fontSize: 10, color: '#aeb9d0', fontWeight: 700 }}>スペル</span>
            </div>
            <div style={{ padding: '6px 6px 2px', fontSize: 12, fontWeight: 800, lineHeight: 1.3, color: '#fff6dc', overflowWrap: 'anywhere' }}>{sp.name}</div>
            </>)}
            <div style={{ marginTop: 'auto', padding: framed ? '0 15% 11%' : '0 5px 6px', position: 'relative', display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'stretch' }}>
              <div style={{ fontSize: 10, textAlign: 'center', color: ready ? '#ffe9a8' : '#aeb9d0', fontWeight: 700 }}>{sp.used ? '使用済み' : !usable ? 'MP不足' : ready ? '離すと使う' : '↑ 上にスライド'}</div>
              {sp.enhance && <button type="button" disabled={!enh} onClick={(e) => useIt(sp, e.currentTarget.closest('[data-spell-card]'), true)} style={{ padding: '3px 0', fontSize: 10, fontWeight: 700, borderRadius: 6, border: '1px solid #c9a24a', background: enh ? '#2b4170' : 'transparent', color: enh ? '#ffe9a8' : '#7d879f', cursor: enh ? 'pointer' : 'default' }}>エンハンス(MP{sp.enhance.cost})</button>}
              <button type="button" aria-label="Wikiで見る" onClick={() => onWiki(sp)} style={{ padding: '2px 0', fontSize: 11, borderRadius: 6, border: '1px solid rgba(205, 214, 234, 0.4)', background: 'transparent', color: '#cdd6ea', cursor: 'pointer' }}>?</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// クレストの能力が働いたとき、その丸が光る(緑旗と同じ光: 旗の丸ではなく、クレストの丸の上に出す)
function CrestGlow({ tick, id }) {
  const [bursts, setBursts] = useState([])
  const [placed, setPlaced] = useState(0) // クレストが置かれたとき(feel-crest-placed)の演出。増えるたびに1回流れる
  useEffect(() => {
    const on = (e) => { if (e.detail === id) { setPlaced((k) => k + 1); setTimeout(() => setPlaced(0), 700) } }
    window.addEventListener('feel-crest-placed', on)
    return () => window.removeEventListener('feel-crest-placed', on)
  }, [id])
  const seen = useRef(tick)
  useEffect(() => {
    if (tick <= seen.current) return
    const add = Math.min(4, tick - seen.current)
    seen.current = tick
    for (let k = 0; k < add; k++) {
      const id = `${tick}-${k}-${Math.random()}`
      setBursts((b) => [...b, id])
      setTimeout(() => setBursts((b) => b.filter((x) => x !== id)), k * 250 + FLAG_BURST_MS)
    }
  }, [tick])
  return (
    <span aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {bursts.map((bid) => <CrestRipple key={bid} />)}
      {placed > 0 && <CrestPlaceFx key={placed} />}
    </span>
  )
}

// クレストの能力が働いたとき: そのクレストの丸のまわりに、白い光の円が広がる「波紋」(参考動画「クレスト発動」: 丸のすぐ外が白く光り、円の縁がはっきり見えたまま約2倍に広がって、約0.35秒で消える。カードを引く動きは関係ない)。transform と opacity だけ
const CREST_FX_IMGS = ['ripple', 'flash', 'streak'].map((n) => `/fx/crest/${n}.webp`)
if (typeof Image !== 'undefined') for (const u of CREST_FX_IMGS) { const im = new Image(); im.src = u } // 先に読み込んでおく(出るときに、ぱっと出る)
function CrestRipple() {
  return (
    <span data-testid="crest-ripple" style={{ position: 'absolute', inset: 0, zIndex: 4 }}>
      <img alt="" src={CREST_FX_IMGS[0]} draggable={false} style={{ position: 'absolute', left: '50%', top: '50%', width: 84, height: 84, margin: -42, animation: 'feel-crest-ripple 0.4s cubic-bezier(0.15, 0.7, 0.25, 1) both', willChange: 'transform, opacity' }} />
      <img alt="" src={CREST_FX_IMGS[0]} draggable={false} style={{ position: 'absolute', left: '50%', top: '50%', width: 84, height: 84, margin: -42, animation: 'feel-crest-ripple2 0.5s 0.08s cubic-bezier(0.15, 0.7, 0.25, 1) both', willChange: 'transform, opacity' }} />
    </span>
  )
}

// クレストが置かれたとき: 水色がかった白い光がぱっと広がり、横へ光の筋が走り、光の粒が舞って消える(約0.45秒。参考動画「クレスト設置」: 0.05〜0.2秒で最大、0.35秒でほぼ消え、粒が0.45秒まで残る)。transform と opacity だけ
const CREST_SPARKS = [[-26, -18, 0.0], [-10, -30, 0.04], [14, -26, 0.08], [30, -10, 0.02], [24, 16, 0.06], [4, 28, 0.1], [-22, 18, 0.05], [-34, 2, 0.09]]
function CrestPlaceFx() {
  return (
    <span data-testid="crest-place-fx" style={{ position: 'absolute', inset: 0, zIndex: 5 }}>
      <img alt="" src={CREST_FX_IMGS[1]} draggable={false} style={{ position: 'absolute', left: '50%', top: '50%', width: 120, height: 120, margin: -60, animation: 'feel-crest-flash 0.46s cubic-bezier(0.1, 0.7, 0.2, 1) both', willChange: 'transform, opacity' }} />
      <img alt="" src={CREST_FX_IMGS[2]} draggable={false} style={{ position: 'absolute', left: '50%', top: '50%', width: 300, height: 28, margin: '-14px -150px', animation: 'feel-crest-ray 0.42s cubic-bezier(0.1, 0.7, 0.2, 1) both', willChange: 'transform, opacity' }} />
      {CREST_SPARKS.map(([x, y, d], i) => (
        <i key={i} style={{ position: 'absolute', left: '50%', top: '50%', width: 3 + (i % 3), height: 3 + (i % 3), margin: -2, borderRadius: '50%', background: '#f4ffff', boxShadow: '0 0 6px 2px rgba(150,235,255,0.85)', '--x': `${x}px`, '--y': `${y}px`, animation: `feel-crest-spark 0.5s ${d}s ease-out both`, willChange: 'transform, opacity' }} />
      ))}
    </span>
  )
}

// クレストの情報(キャラの情報パネルと同じ見た目): 名前と、能力の文
function CrestInfo({ crest, big = false }) {
  if (crest.faith) return <div data-testid="crest-info" style={{ marginTop: 8 }}><RefBox box={faithBox(crest)} big={big} /></div>
  const lines = []
  if (crest.countdown != null && !(crest.desc ?? '').includes('カウントダウン')) lines.push(`【カウントダウン_${crest.countdown}】`)
  lines.push(crest.desc ?? '')
  return <div data-testid="crest-info" style={{ marginTop: 8 }}><RefBox box={{ icon: 'crest', title: 'クレスト', sub: `『${crest.name}』`, parts: [lines] }} big={big} /></div>
}

// 支援フィールド(【支援】のキャラが、場に出る前に控えている所)。MPの下に、小さな札1枚。相手のは名前を伏せる。タップで情報
const supportOf = (state, team) => state.support?.[team]?.[0] || null
const supportPassive = (def) => (def?.passives || []).find((p) => p && typeof p === 'object' && p.trigger === 'support')
function SupportCard({ state, team, onPick = null, inspected = false }) {
  const def = supportOf(state, team)
  if (!def) return null
  const need = supportPassive(def)?.condition?.evolveTotal
  const mine = team === ME
  const col = TEAM_COLOR[team]
  return (
    <div data-testid={`support-${mine ? 'me' : 'opp'}`} data-support={`support:${team}`} role={mine ? 'button' : undefined} tabIndex={mine ? 0 : undefined}
      onClick={mine && onPick ? (e) => { e.stopPropagation(); onPick(`support:${team}`) } : undefined}
      onKeyDown={mine && onPick ? (e) => { if (e.key === 'Enter') { e.preventDefault(); onPick(`support:${team}`) } } : undefined}
      style={{ boxSizing: 'border-box', width: 'min(170px, 100%)', padding: '5px 10px', borderRadius: 10, border: `1px ${mine ? 'solid' : 'dashed'} ${inspected ? C.ink : col}`, background: alpha(col, 12), color: C.ink, fontSize: 12, fontWeight: 600, lineHeight: 1.35, cursor: mine ? 'pointer' : 'default', userSelect: 'none' }}>
      <div style={{ color: col, fontWeight: 800, fontSize: 11, letterSpacing: 1 }}>支援</div>
      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{mine ? def.name : '???'}</div>
      {mine && need != null && <div style={{ fontWeight: 500, fontSize: 11, color: C.mute }}>進化 {Math.min(state.evolveCount?.[team] || 0, need)}/{need}</div>}
    </div>
  )
}
function SupportInfo({ def, big = false }) {
  const p = supportPassive(def)
  const lines = [p?.desc ?? '支援フィールドで働く。']
  return <div data-testid="support-info" style={{ marginTop: 8 }}><RefBox box={{ icon: 'crest', title: '支援', sub: `『${def.name}』`, parts: [lines] }} big={big} /></div>
}

// クラス能力の長い枠の記号(墓場=ドクロ。コンボは文字)
const SkullGlyph = () => <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5c-4.6 0-8 3.2-8 7.5 0 2.4 1.1 4.2 2.8 5.3V19a1 1 0 0 0 1 1h1.7v-2h1.5v2h2v-2h1.5v2h1.7a1 1 0 0 0 1-1v-3.7c1.7-1.1 2.8-2.9 2.8-5.3 0-4.3-3.4-7.5-8-7.5zM8.6 12.4a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zm6.8 0a1.9 1.9 0 1 1 0-3.8 1.9 1.9 0 0 1 0 3.8zM12 13l1.3 2.2h-2.6z" /></svg>
const CLASS_GLYPH = { '墓場': SkullGlyph } // コンボは記号がないので、文字(「コンボ 4」)で出す

// 盤面の横(PC): クレストの丸・クラス能力の長い枠(記号 + 数字)。自分は左下、相手は右上(180°回した並び)
function SideInfo({ state, team, flagFx = {}, onPick = null }) {
  const mine = team === ME
  const [showBoost, setShowBoost] = useRemembered('bt-boost-show', false) // ウィッチのブースト数表示(初期は非表示。押すたびに切り替わる)
  const cls = classResOf(state, team)
  const clsKeys = new Set(cls.map((c) => c.key))
  const witchBtn = mine && classesOf(state, team).has('ウィッチ')
  const longBox = { ...sideBox(), width: SIDE_W, maxWidth: '100%', borderRadius: 8, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 12, fontSize: 20 }
  const resBoxes = [
    ...cls.map((c) => {
      const G = CLASS_GLYPH[c.key]
      return (
        <div key={c.key} data-testid={`class-res-${c.key}`} aria-label={`${c.label} ${c.value}`} title={c.label} style={longBox}>
          {G ? <><span style={{ fontSize: 15 }}>{c.label}</span><span style={{ display: 'grid' }}><G /></span><span>×{c.value}</span></> : <><span style={{ fontSize: 15 }}>{c.label}</span><span>{c.value}</span></>}
        </div>
      )
    }),
  ]
  const nightmare = classesOf(state, team).has('ナイトメア')
  const skullBox = nightmare ? null : ( // ナイトメア以外は、クラス能力欄の下に「ドクロ N」
    <div key="skull" data-testid="skull-box" aria-label={`墓場 ${state.graveyard?.[team] ?? 0}`} title="墓場" style={{ ...sideBox(), padding: '1px 10px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, alignSelf: 'center' }}><span style={{ display: 'grid', transform: 'scale(0.7)', margin: '-4px' }}><SkullGlyph /></span><span>{state.graveyard?.[team] ?? 0}</span></div>
  )
  const witchBoxes = [
    ...(witchBtn ? [(
      <button key="boost" type="button" data-testid="boost-toggle" aria-pressed={showBoost} onClick={() => setShowBoost(!showBoost)}
        style={{ ...longBox, justifyContent: 'center', background: showBoost ? '#1d4f91' : '#6ec1ff', borderColor: showBoost ? '#1d4f91' : '#6ec1ff', color: showBoost ? '#fff' : '#0b2540', cursor: 'pointer', font: 'inherit', fontSize: 14, fontWeight: 700 }}>
        {showBoost ? `ブースト数非表示 ×${state.boost?.[team] ?? 0}` : 'ブースト数表示'}
      </button>
    )] : []),
  ]
  return (
    <div data-testid={`side-${mine ? 'me' : 'opp'}`} style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', minWidth: 0, width: '100%' }}>
      {/* 自分: 上から クレスト → ブースト数ボタン → ドクロなどの枠(いちばん下)。相手: クレストの丸(上3・下2)の右に、クラス能力の枠 */}
      {mine ? <><CrestSlots state={state} team={team} flagFx={flagFx} onPick={onPick} />{witchBoxes}{resBoxes}{skullBox}</> : <>{skullBox}<div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap', maxWidth: '100%' }}><CrestSlots state={state} team={team} inline flagFx={flagFx} onPick={onPick} /><div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: '100%' }}>{resBoxes}</div></div></>}
    </div>
  )
}

// 覚醒(MP最大値が7以上になった瞬間): 橙の光が輪になって広がり、「覚醒」の文字が出る。自分は左下、相手は左上。transform と opacity だけ(EFFECTS.md)
function AwakenFx({ state }) {
  const [fx, setFx] = useState({ A: 0, B: 0 })
  const prev = useRef(null)
  useEffect(() => {
    const cur = { A: state.mpMax?.A ?? 0, B: state.mpMax?.B ?? 0 }
    const p = prev.current; prev.current = cur
    if (!p) return
    for (const t of ['A', 'B']) if (p[t] < 7 && cur[t] >= 7) { setFx((f) => ({ ...f, [t]: f[t] + 1 })); sfx('awaken') }
  }, [state.mpMax?.A, state.mpMax?.B]) // eslint-disable-line react-hooks/exhaustive-deps
  return ['A', 'B'].map((t) => fx[t] > 0 && (
    <span key={`${t}${fx[t]}`} aria-hidden="true" data-testid="awaken-fx" style={{ position: 'fixed', left: '20%', top: t === ME ? '68%' : '24%', width: 0, height: 0, zIndex: 20, pointerEvents: 'none' }}>
      <i style={{ position: 'absolute', width: 180, height: 180, margin: -90, borderRadius: '50%', border: '5px solid #ffb02e', background: 'radial-gradient(circle, rgba(255,226,140,0.7) 0%, rgba(255,150,30,0.3) 50%, rgba(255,120,20,0) 70%)', animation: 'feel-awk-ring 1.1s cubic-bezier(0.15, 0.7, 0.2, 1) both', willChange: 'transform, opacity' }} />
      <i style={{ position: 'absolute', width: 130, height: 130, margin: -65, borderRadius: '50%', border: '2px solid #fff1c2', animation: 'feel-awk-ring 1.3s 0.1s cubic-bezier(0.15, 0.7, 0.2, 1) both', willChange: 'transform, opacity' }} />
      <b style={{ position: 'absolute', width: 160, margin: '-18px -80px', textAlign: 'center', fontSize: 26, letterSpacing: 6, color: '#fff3d0', textShadow: '0 0 10px #ff9a1f, 0 0 22px #ff7a00', animation: 'feel-awk-text 1.3s ease-out both', willChange: 'transform, opacity' }}>覚醒</b>
    </span>
  ))
}

// 攻撃できない相手に合わせたときのヒント(画面の真ん中。opacity だけで出し入れする)
function AimHint({ hint }) {
  if (!hint) return null
  return (
    <div key={hint.k} role="status" data-testid="aim-hint" style={{ position: 'fixed', left: '50%', top: '46%', transform: 'translate(-50%, -50%)', zIndex: 30, pointerEvents: 'none', padding: '12px 22px', borderRadius: 12, background: 'rgba(10,12,20,0.88)', border: '2px solid #ffd23a', color: '#fff6d8', fontSize: 18, fontWeight: 700, letterSpacing: 1, textAlign: 'center', maxWidth: '86vw', boxShadow: '0 4px 24px rgba(0,0,0,0.6)', animation: 'feel-hint-in 0.16s ease-out both', willChange: 'opacity' }}>{hint.text}</div>
  )
}
// エクストラMPのボタン(PCは、MPの下 / スマホは、自分のステータスの横)。もう一度押すと取り消せる
function ExtraMpButton({ state, team, onExtra, canExtra, canceling }) {
  const [fx, setFx] = useState(0) // 押すたびに増える。増えると、輪と光が1回流れる
  if (!EXPERIMENTAL.extraMp || !state.xmp) return null
  const used = state.xmp[team]?.used
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <button data-testid={`extra-mp-${team === ME ? 'me' : 'opp'}`} onClick={(e) => { e.stopPropagation(); if (!canceling) { setFx((k) => k + 1); sfx('extraMp') } onExtra?.() }} disabled={!onExtra || !canExtra} style={{ ...goldBtn(!onExtra || !canExtra), width: 'auto', padding: '4px 12px', fontSize: 12 }}>
        {canceling ? 'エクストラMP 取り消し' : `エクストラMP(+1)${used ? ' 使用済み' : ''}`}
      </button>
      {fx > 0 && ( // 参考動画: 金色の輪が広がり、光がぱっと広がる。transform と opacity だけで動かす(EFFECTS.md)
        <span key={fx} aria-hidden="true" data-testid="extra-mp-fx" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          <i style={{ position: 'absolute', left: '50%', top: '50%', width: 150, height: 150, margin: -75, borderRadius: '50%', border: '4px solid #ffcf5a', background: 'radial-gradient(circle, rgba(255,214,110,0.55) 0%, rgba(255,160,40,0.18) 55%, rgba(255,160,40,0) 70%)', animation: 'feel-xmp-ring 0.62s cubic-bezier(0.15, 0.7, 0.2, 1) both', willChange: 'transform, opacity' }} />
          <i style={{ position: 'absolute', left: '50%', top: '50%', width: 110, height: 110, margin: -55, borderRadius: '50%', border: '2px solid #fff4c8', animation: 'feel-xmp-ring 0.8s 0.08s cubic-bezier(0.15, 0.7, 0.2, 1) both', willChange: 'transform, opacity' }} />
          <i style={{ position: 'absolute', left: '50%', top: '50%', width: 260, height: 60, margin: '-30px -130px', borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(190,255,170,0.9) 0%, rgba(120,255,120,0.35) 45%, rgba(120,255,120,0) 70%)', animation: 'feel-xmp-glow 0.7s ease-out both', willChange: 'transform, opacity' }} />
        </span>
      )}
    </span>
  )
}
// MPの楕円(召喚物の段の横)
function MpOval({ state, team, onExtra, canExtra, canceling }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
      <div data-testid={`mp-oval-${team === ME ? 'me' : 'opp'}`} style={{ ...sideBox(), padding: '8px 18px', fontSize: 18, borderRadius: 999 }}><span style={{ color: C.mute }}>MP</span> {state.mp[team]}/{state.mpMax[team]}</div>
      <ExtraMpButton state={state} team={team} onExtra={onExtra} canExtra={canExtra} canceling={canceling} />
    </div>
  )
}

// 盤面の左のボタン: ポーズ(バトルメニュー)・バトルログ
function RailButton({ label, testid, onClick, children }) {
  return (
    <button type="button" data-testid={testid} aria-label={label} title={label} onClick={onClick}
      style={{ width: 48, height: 48, borderRadius: 10, border: `1px solid ${C.line}`, background: C.card, color: C.ink, cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0 }}>
      {children}
    </button>
  )
}
const LogGlyph = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm3 4v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z" fillRule="evenodd" /></svg>

const CARD_MAXW = 'clamp(100px, calc((100vh - 220px) / 4.8), 200px)' // パソコン表示の枠つきカードの最大幅(高さ4段が画面に収まる大きさ)
// align: 画面で見て左・中央・右(相手側の段は呼び出しが逆にして渡す)。n: 並んでいるユニットの数。5枠の幅のなかで、数に応じて寄せる(中央は 2体=中央線が境目、3体=真ん中が中央。0.5枠ぶんずらすことがある)
function Row({ title, color, children, big = false, extra = null, tight = false, align = 'left', n = 0 }) {
  const packed = useUnitLook() === 'art'
  const gapPx = packed ? (big ? 2 : 0) : big ? 10 : 4
  const shift = n > 0 && n < 5 ? (align === 'right' ? 5 - n : align === 'center' ? (5 - n) / 2 : 0) : 0 // 枠の数(0.5きざみ) // イラストの枠のカードは、すき間なく詰めて、そのぶん大きく出す(フォロワーとアミュレットは同じ高さ)
  return (
    <div style={{ marginTop: big ? 0 : tight ? 4 : 10 }}>
      {(title || extra) && <div style={{ fontSize: big ? 13 : 11, color, fontWeight: 700, marginBottom: 4, display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>{title}{extra}</div>}
      {packed ? <div style={{ containerType: 'inline-size' }}><div data-row-grid="packed" data-shift={shift || undefined} className={shift ? 'feel-row-shift' : undefined} style={{ '--shift': shift, '--rgap': `${gapPx}px`, display: 'grid', ...(packed ? { minHeight: big ? `calc(${CARD_MAXW} * 1.19)` : 'calc(23.8cqw + 5px)', '--ph': 'auto', '--phm': '0px' } : null), gridTemplateColumns: packed && big ? `repeat(5, minmax(0, ${CARD_MAXW}))` : 'repeat(5, minmax(0, 1fr))', justifyContent: 'start', gap: packed ? (big ? 2 : 0) : big ? 10 : 4 }}>{children}</div></div> : <div data-row-grid="flat" data-shift={shift || undefined} className={shift ? 'feel-row-shift' : undefined} style={{ '--shift': shift, '--rgap': `${gapPx}px`, display: 'grid', ...(packed ? { minHeight: big ? `calc(${CARD_MAXW} * 1.19)` : 'calc(23.8cqw + 5px)', '--ph': 'auto', '--phm': '0px' } : null), gridTemplateColumns: packed && big ? `repeat(5, minmax(0, ${CARD_MAXW}))` : 'repeat(5, minmax(0, 1fr))', justifyContent: 'start', gap: packed ? (big ? 2 : 0) : big ? 10 : 4 }}>{children}</div>}
    </div>
  )
}

// いま起きたことの履歴(新しいものが下・いちばん新しいものが目立つ)。ログを開かなくても、流れが分かるように
function RecentFeed({ feed, big }) {
  const rows = feed.slice(-5)
  return (
    <div data-testid="feed" style={{ height: big ? 170 : 150, boxSizing: 'border-box', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: big ? '8px 12px' : '6px 8px', borderRadius: 10, background: C.card, border: `1px solid ${C.line}`, fontSize: big ? 14 : 12, lineHeight: 1.5 }}>
      {rows.length === 0 && <div style={{ color: C.mute }}>ここに、いま起きたことが出ます</div>}
      {rows.map((r, i) => {
        const latest = i === rows.length - 1
        return (
          <div key={r.k} style={{ display: 'flex', gap: 6, opacity: latest ? 1 : 0.45 + i * 0.1, fontWeight: latest ? 800 : 400, color: C.ink }}>
            <span style={{ flex: '0 0 auto', width: 6, borderRadius: 3, background: r.team ? TEAM_COLOR[r.team] : C.line }} />
            <span style={{ minWidth: 0 }}>{r.text}</span>
          </div>
        )
      })}
    </div>
  )
}

// 選んで働く能力の情報パネル(画面の左・小さめ)。ユニット名と、その能力の文。タップの邪魔にならない
export function AbilityNote({ unit, title, text, big = false }) {
  const col = TEAM_COLOR[unit.team]
  return (
    <div data-testid="ability-note" aria-live="polite" style={{ position: 'fixed', zIndex: 12, pointerEvents: 'none', left: big ? 16 : 6, bottom: big ? 200 : 'calc(190px + env(safe-area-inset-bottom, 0px))', width: big ? 340 : 'min(260px, 62vw)', maxHeight: big ? '42vh' : '34vh', overflow: 'hidden', borderRadius: 8, background: `color-mix(in srgb, color-mix(in srgb, ${col} 9%, ${C.card}) 68%, transparent)`, border: `2px solid ${col}`, boxShadow: `0 0 0 1px ${alpha(col, 35)}, 0 6px 18px ${alpha('#000000', 40)}`, fontSize: big ? 14 : 12, lineHeight: 1.6, animation: 'feel-note-in 0.22s ease-out backwards' }}>
      <div style={{ padding: big ? '6px 12px' : '5px 10px', fontWeight: 800, background: `linear-gradient(90deg, ${alpha(col, 34)}, ${alpha(col, 8)})`, overflowWrap: 'anywhere' }}>{title || unit.name}</div>
      <div style={{ padding: big ? '8px 12px 10px' : '6px 10px 8px', overflowWrap: 'anywhere' }}>{text}</div>
    </div>
  )
}

// 選択したユニットの性能メモを、画面の左上か右上に出す。選んだユニットが左半分にいれば右上、右半分にいれば左上(邪魔にならない側)
function SelInfoPanel({ uid, big = false, children }) {
  const [side, setSide] = useState('right')
  const [top, setTop] = useState(big ? 132 : 160)
  const [pw, setPw] = useState(360)
  const [bottom, setBottom] = useState(null) // PCは、相手のMPの枠(ターン終了ボタンの上)にかからない所まで
  useLayoutEffect(() => {
    const measure = () => {
      const el = document.querySelector(`[data-uid="${uid}"], [data-crest="${uid}"]`)
      if (!el) return
      const r = el.getBoundingClientRect()
      const sd = r.left + r.width / 2 < window.innerWidth / 2 ? 'right' : 'left'
      setSide(sd)
      if (big) { // 画面の横が狭いときは、カードに重ならないよう幅を縮める(240まで)
        const rs = [...document.querySelectorAll('[data-uid]')].map((n) => n.getBoundingClientRect()).filter((q) => q.width > 0)
        const cr = document.querySelector('[data-testid="crest-slots-opp"]')?.getBoundingClientRect() // 相手のクレスト(右上)にも重ならないように
        const rightEdge = Math.max(...rs.map((q) => q.right), cr ? cr.right : 0)
        const avail = sd === 'right' ? window.innerWidth - rightEdge - 28 : Math.min(...rs.map((q) => q.left)) - 28
        const w = Math.max(220, Math.min(360, Math.floor(avail)))
        setPw(w)
        const mp = document.querySelector('[data-testid="mp-oval-opp"]')?.getBoundingClientRect() // 右側のとき、MPの枠と横に重なるなら、その上まで(ただし、狭すぎるなら重ねる)
        setBottom(sd === 'right' && mp && mp.right > window.innerWidth - 16 - w - 4 && mp.top - 10 - 132 >= 260 ? Math.floor(mp.top) - 10 : null)
      }
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [uid])
  return (
    <div data-testid="sel-info" data-side={side} style={{ position: 'fixed', top, [side]: big ? 16 : 6, zIndex: 10, width: big ? pw : 'min(300px, 64vw)', maxHeight: big ? (bottom ? Math.max(200, bottom - top) : `calc(100vh - ${top + 20}px)`) : '48vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }} className="no-sb">
      {children}
    </div>
  )
}

// 左側のログ(動画のとおり)。最大 SIDE_LOG_MAX 個。表示: 「名前(青い見出し=味方 / 赤い見出し=相手) / 内容」
//   出るとき: 画面の左から、すっと滑り込む(約0.16秒)。常に一番新しいものが一番下で、出るたびに古いものが上へ押される(約0.18秒)
//   消えるとき: 最大数を超えたいちばん古いものは、上へ押されながら、すっと透明になる(約0.2秒)。出てから SIDE_LOG_LIFE_MS 経ったものも、同じように消える
const SIDE_LOG_MAX = 3
const SIDE_LOG_LIFE_MS = 4000
const SIDE_LOG_FADE_MS = 200
const SIDE_LOG_SLIDE_MS = 180
const SERIF = "'Noto Serif JP', 'Hiragino Mincho ProN', 'Yu Mincho', 'Times New Roman', serif"
const LOG_HEAD = { ally: 'linear-gradient(90deg, #3585d6 0%, #1f5399 38%, #15264a 100%)', foe: 'linear-gradient(90deg, #d24f43 0%, #96302f 38%, #3a1722 100%)', none: 'linear-gradient(90deg, #6a7384 0%, #3d4558 38%, #1d2230 100%)' }
function SideLogItem({ it, big, leaving, onGone, setRef }) {
  const [fading, setFading] = useState(false)
  useEffect(() => {
    const t1 = setTimeout(() => setFading(true), SIDE_LOG_LIFE_MS)
    const t2 = setTimeout(() => onGone(it.k), SIDE_LOG_LIFE_MS + SIDE_LOG_FADE_MS)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [it.k]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // 最大数を超えたら、すぐに消えはじめる
    if (!leaving) return undefined
    const t = setTimeout(() => onGone(it.k), SIDE_LOG_FADE_MS)
    return () => clearTimeout(t)
  }, [leaving]) // eslint-disable-line react-hooks/exhaustive-deps
  const head = it.team === 'A' ? LOG_HEAD.ally : it.team === 'B' ? LOG_HEAD.foe : LOG_HEAD.none
  const out = fading || leaving
  return (
    <div ref={(el) => setRef(it.k, el)} style={{ willChange: 'transform, opacity' }}>
      <div style={{ animation: out ? `feel-log-out ${SIDE_LOG_FADE_MS}ms ease-in forwards` : `feel-log-in ${SIDE_LOG_SLIDE_MS - 20}ms cubic-bezier(0.2, 0.8, 0.2, 1) both`, overflow: 'hidden', boxShadow: '0 3px 10px rgba(0,0,0,0.4)', fontFamily: SERIF, fontSize: big ? 14 : 12, lineHeight: 1.5 }}>
        <div data-team={it.team || ''} style={{ padding: big ? '5px 12px' : '4px 10px', color: '#fff', background: head, borderBottom: '1px solid rgba(255,255,255,0.28)', overflowWrap: 'anywhere', letterSpacing: '0.02em' }}>{it.name}</div>
        <div style={{ padding: big ? '6px 12px 8px' : '5px 10px 7px', color: '#f4f6fb', background: 'rgba(14, 22, 40, 0.88)', overflowWrap: 'anywhere' }}>{it.text}</div>
      </div>
    </div>
  )
}
// 常に一番新しいログが一番下。新しいログが出ると、古いログは下から上へ滑って移動する(位置は下端を基準に固定。transform だけで動かす)
export function SideLog({ items, big = false, onGone }) {
  const els = useRef(new Map())
  const tops = useRef(new Map())
  const [fit, setFit] = useState(SIDE_LOG_MAX) // PC: 盤面の下の空きに収まる数(盤面に重ならない)
  const [wid, setWid] = useState(320)
  const [bot, setBot] = useState(12)
  const boxRef = useRef(null)
  useLayoutEffect(() => {
    if (!big) return undefined
    const measure = () => { // 左の列(盤面の左の空き)に収める。クレスト枠(5つの丸)と記録ボタンには重ならない: その上、タイムラインの下まで
      const cards = [...document.querySelectorAll('[data-uid]')].map((n) => n.getBoundingClientRect()).filter((q) => q.width > 0 && q.left < 360)
      const slots = document.querySelector('[data-testid="crest-slots-me"]')?.getBoundingClientRect()
      const boardLeft = cards.length ? Math.min(...cards.map((q) => q.left)) : 360
      const one = (boxRef.current?.firstElementChild?.getBoundingClientRect().height || 66) + 6
      const anchor = slots && slots.width > 0 ? Math.round(slots.top - 108) : window.innerHeight - 12 // 記録ボタン(約48px)の上
      setBot(Math.max(12, window.innerHeight - anchor))
      setFit(Math.max(1, Math.min(SIDE_LOG_MAX, Math.floor((anchor - 135) / one))))
      setWid(Math.max(150, Math.min(320, Math.floor(boardLeft - 18 - 10))))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [big, items.length])
  const setRef = (k, el) => { if (el) els.current.set(k, el); else els.current.delete(k) }
  useLayoutEffect(() => {
    const next = new Map()
    for (const [k, el] of els.current) {
      const top = el.getBoundingClientRect().top
      next.set(k, top)
      const prev = tops.current.get(k)
      if (prev != null && Math.abs(prev - top) > 0.5) {
        el.style.transition = 'none'
        el.style.transform = `translateY(${prev - top}px)`
        el.getBoundingClientRect() // 反映してから、元の位置へ滑らせる
        el.style.transition = `transform ${SIDE_LOG_SLIDE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`
        el.style.transform = 'translateY(0)'
      }
    }
    tops.current = next
  }, [items])
  if (!items.length) return null
  const over = Math.max(0, items.length - (big ? fit : SIDE_LOG_MAX)) // 最大数を超えた、古いもの(消えている最中)
  return (
    <div ref={boxRef} data-testid="side-log" aria-live="polite" style={{ position: 'fixed', left: big ? 18 : 6, bottom: big ? bot : 'calc(min(168px, 30vh) + 8px + env(safe-area-inset-bottom))', zIndex: 8, width: big ? wid : 'min(230px, 56vw)', display: 'flex', flexDirection: 'column', gap: 6, pointerEvents: 'none' }}>
      {items.map((it, i) => <SideLogItem key={it.k} it={it} big={big} leaving={i < over} onGone={onGone} setRef={setRef} />)}
    </div>
  )
}

// 奥義・解放奥義の条件がついた能力には、頭に【奥義】【解放奥義】を付ける
const tierPrefix = (cond) => (cond?.liberation ? '【解放奥義】' : cond?.ultimate ? '【奥義】' : '')

function passiveLine(p) {
  if (p.plain) return p.desc ?? '' // 題名の【】をつけず、説明だけ出す(「これが進化したとき、…」のように、説明の頭に条件が入っているもの)
  const label = passiveLabel(p) + (p.min != null && p.trigger !== 'combo' ? `_${p.min}` : '')
  if (p.name && /^.+?【.+】$/.test(p.name)) return `${tierPrefix(p.condition)}${bracket(p.name)}${p.desc ?? ''}` // 『ファンファーレ【コンボ_3】』は、【ファンファーレ】【コンボ_3】と分けて出す
  const name = p.name && p.name !== label ? `${p.name}: ` : ''
  return `${tierPrefix(p.condition)}【${label}】${name}${p.desc ?? ''}`
}

// 選択・確認したキャラの情報カード(共通)
// 1行目: 速度アイコン 速度/名前   2行目: クラス/タイプ HP 攻撃力 防御力   以降: 【スキル】【ファンファーレ】…、クレスト
const STAT_NAME = { atk: '攻撃力', mag: '魔力', def: '防御力' }
function skillText(sk) {
  if (sk.desc) return sk.desc
  const pct = Math.round((sk.mult ?? 1) * 100)
  const add = sk.add ? `+${sk.add}` : ''
  return `相手単体に${STAT_NAME[sk.stat] ?? '攻撃力'}${pct}%${add}分の${TYPE_LABEL[sk.type] ?? '物理'}ダメージを与える。`
}
// 能力が持たせるクレスト(あれば)。「」の区画として、最後にまとめて見せる
function crestsOf(unit) {
  const out = []
  const walk = (effects) => { for (const e of effects || []) if (e?.type === 'crest' && e.crest) out.push(e.crest) }
  for (const p of unit.passiveObjs || []) walk(p.effects)
  for (const t of unit.traits || []) walk(t.effects)
  return out
}

const hasFaith = (p) => p.condition?.faith != null || JSON.stringify(p.effects || []).includes('"type":"faith"')

// 能力を、表の順に並べたグループ(g)と、「」の区画(boxes)にする
function abilityTable(unit, { full }) {
  const items = [] // { row, g, head, body, order }
  const add = (row, head, body, kw) => items.push({ row: row < 0 ? ROW_OTHER : row, g: groupOfRow(row), head, body, kw, order: items.length })
  const boxes = []
  const faithLines = []
  const amulet = unit.isAmulet
  const crystal = { lines: [], act: [] }
  if (!amulet && unit.skill) add(rowOf('スキル'), `【スキル】${skillText(unit.skill)}`)
  for (const k of unit.keywords) {
    if (!full && k === 'stealth' && !unit.stealth) continue
    if (!full && k === 'barrier' && unit.barrier <= 0) continue
    const label = KEYWORDS[k]?.label ?? k
    add(rowOf(label), `【${label}】`, KEYWORDS[k]?.desc ?? '', label)
  }
  for (const p of unit.passiveObjs) {
    const text = passiveLine(p)
    if (hasFaith(p)) { faithLines.push(text); continue }
    if (amulet) { crystal.lines.push(text); continue }
    const tier = p.condition?.liberation ? '解放奥義' : p.condition?.ultimate ? '奥義' : null
    const label = passiveLabel(p)
    add(tier ? rowOf(tier) : rowOf(`${p.name ?? ''}${label}`), text)
  }
  for (const t of unit.traits) {
    const text = isEnhance(t) ? `【${t.name}】${enhanceBody(t)}` : isActiveTrait(t) ? `${tierPrefix(t.condition)}${activeText(t)}` : `${tierPrefix(t.condition)}【特性 MP${t.cost}${t.repeatable ? ' 連続使用可' : ''}】${t.name}: ${t.desc ?? ''}`
    if (amulet) { crystal.act.push(text); continue }
    const tier = t.condition?.liberation ? '解放奥義' : t.condition?.ultimate ? '奥義' : isEnhance(t) ? 'エンハンス' : 'アクティブ'
    add(rowOf(tier), text)
  }
  items.sort((x, y) => x.row - y.row || x.order - y.order)
  const groups = [[], [], [], []]
  for (const it of items) groups[it.g].push(it)
  for (const c of crestsOf(unit)) {
    const lines = []
    if (c.countdown != null && !(c.desc ?? '').includes('カウントダウン')) lines.push(`【カウントダウン_${c.countdown}】`)
    lines.push(c.desc ?? '')
    boxes.push({ icon: 'crest', title: 'クレスト', sub: `『${c.name}』`, parts: [lines] })
  }
  if (unit.charDef?.faith) boxes.push(faithBox(unit.charDef.faith))
  if (faithLines.length) boxes.push({ icon: 'faith', title: '信仰', parts: [['信仰値は0から始まる。'], faithLines] })
  if (amulet) {
    const parts = []
    const cd = unit.countdown != null && full ? [`【カウントダウン】あと${unit.countdown}回自分のターンが始まると破壊される`] : []
    if (cd.length || crystal.lines.length) parts.push([...cd, ...crystal.lines])
    if (crystal.act.length) parts.push(crystal.act)
    boxes.push({ icon: 'spd', title: '結晶', parts })
  } else if (full && unit.countdown != null) {
    groups[2].push({ head: `【カウントダウン】あと${unit.countdown}回自分のターンが始まると破壊される` })
  }
  if (unit.accel) boxes.push({ icon: 'spd', lead: unit.accel.speed, title: String(unit.accel.name || 'アクセラレート').replace(/^アクセラレート_\d+/, 'アクセラレート'), parts: [[unit.accel.desc ?? '']] })
  return { groups, boxes }
}

const Rule = ({ roomy = false }) => <div aria-hidden="true" style={{ height: 0, borderTop: `1px solid ${alpha(C.mute, roomy ? 70 : 55)}`, margin: roomy ? '12px 0' : '2px 0' }} />
// 表の順に、グループごとに ── を引いて並べる。「」の区画は、前のグループから続けて(── なしで)書く
// キーワードの説明は出さない。キーワードをタップすると「能力詳細」が開き、そこに説明が出る
export function Abilities({ unit, full, themed = false }) {
  const [open, setOpen] = useState(null) // 開いたとき、タップしたキーワードの名前
  const { groups, boxes } = abilityTable(unit, { full })
  const filled = groups.filter((g) => g.length)
  const kws = groups.flat().filter((it) => it.kw)
  const out = []
  filled.forEach((g, gi) => {
    if (gi) out.push(<Rule key={`r${gi}`} roomy={themed} />)
    out.push(
      <div key={`g${gi}`} style={{ display: 'flex', flexDirection: 'column', gap: themed ? 8 : 3, lineHeight: themed ? 1.7 : undefined }}>
        {g.map((it, i) => (it.kw
          ? <div key={i}><button type="button" data-testid="kw-open" onClick={(e) => { e.stopPropagation(); setOpen(it.kw) }} style={{ all: 'unset', cursor: 'pointer', textDecoration: 'underline dotted', textUnderlineOffset: 3 }}>{it.head}</button></div>
          : <div key={i}><TermText text={it.head} tone={themed ? 'auto' : 'dark'} /></div>))}
      </div>,
    )
  })
  if (!out.length && !boxes.length) return <div style={{ color: C.mute }}>能力なし</div>
  for (const [bi, b] of boxes.entries()) {
    out.push(<div key={`b${bi}`} style={{ marginTop: bi || out.length ? (themed ? 12 : 4) : 0 }}><RefBox box={b} themed={themed} /></div>)
  }
  const ordered = open ? [...kws.filter((k) => k.kw === open), ...kws.filter((k) => k.kw !== open)] : []
  return (
    <>
      {out}
      {open && (
        <div role="dialog" aria-label="能力詳細" data-testid="kw-modal" onClick={(e) => { e.stopPropagation(); setOpen(null) }} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: alpha('#000000', 60), display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(520px, 100%)', maxHeight: '80vh', display: 'flex', flexDirection: 'column', borderRadius: 12, overflow: 'hidden', background: C.card, border: `2px solid ${C.active}`, boxShadow: `0 8px 30px ${alpha('#000000', 50)}`, color: C.ink, fontSize: 14, lineHeight: 1.6 }}>
            <div style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 800, fontSize: 16, background: `linear-gradient(90deg, ${alpha(C.active, 28)}, ${alpha(C.active, 8)})` }}>能力詳細</div>
            <div style={{ overflowY: 'auto', padding: '10px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {ordered.map((k) => (
                <div key={k.kw}>
                  <div style={{ color: C.active, fontWeight: 700 }}>{k.kw}</div>
                  <div>{k.body}</div>
                </div>
              ))}
            </div>
            <div style={{ padding: 10, display: 'flex', justifyContent: 'center' }}>
              <button type="button" data-testid="kw-close" onClick={() => setOpen(null)} style={buttonStyle(true, false)}>閉じる</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// 不透明な背景: カード色に、チーム色などをうっすら混ぜる(alpha と違い、透けない)
const tint = (color, pct) => `color-mix(in srgb, ${color} ${pct}%, ${C.card})`
function InfoCard({ testid, unit, accent, children, big = false, style, footer = null, rate = null }) {
  const edge = accent ?? C.active
  const hp = Math.ceil(unit.hp) === unit.maxHp ? `${unit.maxHp}` : `${Math.ceil(unit.hp)}/${unit.maxHp}`
  const kind = [unit.class, ...String(unit.type || '').split('/')].filter(Boolean).join('/')
  const mag = unit.skill?.stat === 'mag' || unit.mag > 0
  const NAVY = '#14213b' // 参考画像(アクトの説明パネル)の色味: 濃い紺の地に、青みの見出し、銀青の縁
  return (
    <div data-testid={testid} style={{ borderRadius: 10, overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0, flex: '0 1 auto', background: 'rgba(16, 26, 46, 0.95)', border: `2px solid color-mix(in srgb, ${edge} 16%, #c4cfe6)`, boxShadow: `0 0 0 1px ${alpha('#06101f', 80)}, 0 4px 14px ${alpha('#000000', 45)}`, fontSize: big ? 13 : 12, lineHeight: 1.55, color: '#eef1f8', ...style }}>
      <div style={{ flex: 'none', padding: big ? '8px 12px 6px' : '6px 10px 5px', background: `linear-gradient(90deg, color-mix(in srgb, ${edge} 34%, ${NAVY}), ${NAVY} 90%)`, borderBottom: '1px solid rgba(205, 214, 234, 0.35)' }}>
        <div style={{ fontWeight: 800, fontSize: big ? 16 : 14, overflowWrap: 'anywhere', color: '#fff6dc' }}><SI k="spd" /><span style={unit.spd > unit.base?.spd ? { color: UP_GREEN } : undefined}>{Math.round(unit.spd)}</span>/{unit.name}{unit.evolved ? '(進化済)' : ''}{unit.field === 'summon' ? '(召喚物)' : ''}</div>
        {!unit.isAmulet && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 12px', alignItems: 'baseline', color: '#aeb9d0', fontSize: big ? 12 : 11, fontWeight: 600 }}>
            {import.meta.env.DEV && unit.unitType && <span title="ユニットタイプ(開発用。本番では出さない)" style={{ opacity: 0.6 }}>[{unit.unitType}{unit.token ? '・トークン' : ''}]</span>}
            {kind && <span>{kind}</span>}
            <span><SI k="hp" /><span style={hpStyle(unit.hp, unit)}>{hp}</span></span>
            <span><SI k="atk" /><span style={unit.atk > unit.base?.atk ? { color: UP_GREEN, fontWeight: 700 } : undefined}>{Math.round(unit.atk)}</span></span>
            <span><SI k="def" /><span style={unit.def > unit.base?.def ? { color: UP_GREEN, fontWeight: 700 } : undefined}>{Math.round(unit.def)}</span></span>
            {mag && <span><SI k="mag" />{Math.round(unit.mag)}</span>}
            {rate != null && <span data-testid="action-rate" title="行動レート: 行動値も基礎速度も同じユニットのうち、どちらが先に動くかの値(大きいほうが先)">レート{rate}%</span>}
          </div>
        )}
      </div>
      <div className="no-sb" style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: big ? 10 : 8, overflowY: 'auto', minHeight: 72, flex: '1 1 auto' }}>{children}</div>
      {footer && <div style={{ flex: 'none', padding: big ? '6px 10px 8px' : '6px 8px 8px', borderTop: '1px solid rgba(205, 214, 234, 0.3)', background: 'rgba(8, 14, 28, 0.55)', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>{footer}</div>}
    </div>
  )
}

// Wiki(図鑑)のキャラ詳細の「能力」: バトル中の性能表と同じ書き方・順番・── で出す
export function WikiAbilities({ def }) {
  const unit = {
    name: def.name, skill: def.skill, isAmulet: !!def.amulet, countdown: def.countdown ?? null, accel: def.accelerate || null,
    keywords: (def.passives || []).filter((p) => typeof p === 'string').map((k) => (/^stealth_\d+$/.test(k) ? 'stealth' : k)),
    passiveObjs: (def.passives || []).filter((p) => typeof p === 'object'), traits: def.traits || [], stealth: true, barrier: 1,
  }
  return <Abilities unit={unit} full themed />
}

// キャラの詳細(能力の説明)
function InspectBox({ unit, big = false, footer = null, rate = null }) {
  return (
    <InfoCard testid="inspect" big={big} style={{ marginTop: 8 }} accent={TEAM_COLOR[unit.team]} unit={unit} footer={footer} rate={rate}>
      <Abilities unit={unit} full />
    </InfoCard>
  )
}

// 選択中の相手(攻撃・特性の対象)の情報。予想ダメージつき
function TargetInfo({ unit, expected, loss = 0, big = false, footer = null, rate = null }) {
  const ratio = Math.max(0, unit.hp / unit.maxHp)
  return (
    <InfoCard testid="target-info" big={big} style={{ marginBottom: 8 }} unit={unit} footer={footer} rate={rate}>
      {!unit.isAmulet && (
        <div>
          <div style={{ background: '#1b3a43', height: 10, borderRadius: 4, marginBottom: 3, position: 'relative' }}>
            <div style={{ width: `${ratio * 100}%`, height: '100%', borderRadius: 4, background: ratio > 0.5 ? C.hp : ratio > 0.25 ? C.hpMid : C.hpLow }} />
            <LossBlink unit={unit} loss={loss} radius={4} />
          </div>
          {(unit.armor > 0 || unit.barrier > 0) && <div style={{ color: C.mute }}>{unit.armor > 0 ? `アーマー ${Math.ceil(unit.armor)}` : ''}{unit.armor > 0 && unit.barrier > 0 ? ' ・ ' : ''}{unit.barrier > 0 ? 'バリア' : ''}</div>}
        </div>
      )}
      {expected != null && (
        <div style={{ fontWeight: 700, color: C.player }}>
          予想ダメージ 約{Math.round(expected)}{expected >= unit.hp + unit.armor ? '(倒せる!)' : ''}
          {unit.barrier > 0 ? '(バリアで防がれる)' : !unit.isAmulet && <span style={{ color: C.mute, fontWeight: 400 }}> → HP {Math.ceil(unit.hp - loss)}/{unit.maxHp}</span>}
        </div>
      )}
      <Abilities unit={unit} full={false} />
    </InfoCard>
  )
}

// 情報パネルの中のボタン(アクト・進化・攻撃など): 金色の帯に、細いクリーム色の縁。参考画像(アクトのボタン)の色味
const goldBtn = (disabled) => ({
  width: '100%', maxWidth: 260, padding: '4px 12px', borderRadius: 7, fontSize: 14, fontWeight: 700, letterSpacing: '0.12em', fontFamily: SERIF, cursor: disabled ? 'default' : 'pointer',
  border: `2px solid ${disabled ? '#6b6a62' : '#f1e3b4'}`,
  background: disabled ? 'linear-gradient(#58564e, #3d3c37)' : 'linear-gradient(#f6d765 0%, #e2ad1c 52%, #c98f0c 100%)',
  color: disabled ? '#a8a69b' : '#fff8dc', textShadow: disabled ? 'none' : '0 1px 2px rgba(80,50,0,0.7)',
  boxShadow: disabled ? 'none' : '0 2px 6px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.45)',
})
const buttonStyle = (primary, disabled) => ({
  padding: '10px 14px', borderRadius: 8, fontSize: 14, fontFamily: FONT, cursor: disabled ? 'default' : 'pointer',
  border: `1px solid ${primary ? C.ink : C.line}`,
  background: disabled ? C.disabledBg : primary ? C.player : C.card,
  color: disabled ? C.disabledInk : primary ? C.onAccent : C.ink,
})

// rewardApi: ログイン中だけ渡される。{ start(level) → { ticketId }, finish(ticketId, 'win'|'lose') → { reward, reason } }
// ---- 再生(起きたことを、1つずつ順番に見せる。速さは、設定の「CPUの行動の待ち時間」に合わせる) ----
// 連続する同じ種類の出来事(複数の召喚・複数への攻撃・複数のヒール)は、1つにまとめて一気に見せる。
// 返す値は、まとめの最後の番号(まとまらなければ i のまま)。攻撃は、同じ攻撃元・同じ手段のものだけ。同じ相手が2回出たら、そこで区切る
const GROUP_TYPES = ['damage', 'block', 'heal', 'summon', 'swap', 'buff', 'keyword', 'destroy', 'vanish', 'merge', 'av', 'finisher', 'countdown']
let MIX_LIGHT = true // 軽い演出(回復・強化・能力付与・カウントダウン)は、種類がちがっても、続いていれば1つのまとまりにして、いっせいに流す(設定で切り替え)
function groupEnd(events, i) {
  const e = events[i]
  if (!e || !GROUP_TYPES.includes(e.type)) return i
  const seen = new Set([e.target])
  let j = i
  while (j + 1 < events.length) {
    const n = events[j + 1]
    const dying = (t) => t === 'destroy' || t === 'vanish'
    if (dying(n.type) && (e.type === 'damage' || dying(e.type) || seen.has(n.target))) { seen.add(n.target); j += 1; continue } // HPが0になった瞬間に、破壊・消滅の演出を、ダメージと一緒に出す
    const swapBuff = (e.type === 'swap' && n.type === 'buff') || (e.type === 'buff' && n.type === 'swap') // 入れ替え + 強化は、1つのまとまりにして、同時に流す(強化が下・入れ替えが上)
    const hitPair = (e.type === 'damage' || e.type === 'block') && (n.type === 'damage' || n.type === 'block') // 全体攻撃で、バリアが防いだ相手がいても、ダメージと同じまとまりで流す(テンポを切らない)
    // 新しい【証拠】アミュレットが出て、古いものが消えるとき: 古いものの消滅(全ユニット共通の消滅の演出)と、証拠の数が増える演出は、動画のとおり同時に始める(消滅の途中の約0.56秒で数が増える)
    if (n.type === 'merge' && n.kind === 'evidence' && (dying(e.type) || (e.type === 'merge' && e.kind === 'evidence'))) { seen.add(n.target); j += 1; continue }
    if (n.type !== e.type && !swapBuff && !hitPair && !(MIX_LIGHT && LIGHT_FX.has(e.type) && LIGHT_FX.has(n.type))) break
    const finisher = false // 【必殺】は、スキルのダメージの演出を1回見せたあとに、別のまとまりとして再生する(insertFinisher で、スキルのダメージの後ろへ並べ替えている)
    const boostT = n.type === 'buff' || n.type === 'keyword' || n.type === 'av' || swapBuff // 強化・能力付与は、同じ相手に重なってもひとまとめ
    if (!finisher && !boostT && seen.has(n.target)) break
    if ((e.type === 'damage' || e.type === 'block') && !finisher && (n.src !== e.src || n.means !== e.means)) break
    if (e.seq || n.seq) break // ランダム1体への連続攻撃は、1回ずつ区切る(同じ相手に当たらなくても、まとめない)
    seen.add(n.target)
    j += 1
  }
  return j
}
// 召喚のあとに、1体ずつ「能力の表示 → 強化 → 能力付与」が交互に起きる(例: 3体召喚 → 1体ごとに強化と付与)場合は、見せる順を
// 「(能力の表示)→ 全員に強化 → (能力の表示)→ 全員に能力付与」に並べ替える。同じ能力の表示は、1回にまとめる
// 【必殺】の追加ダメージがあるとき、スキルのダメージを再生したあと、必殺のダメージの直前に、必殺の演出の前半(黒紫の球 → 鎌 → 白い雲)を挟む。後半(閃光・破片・光の筋)は、そのあとのダメージの再生と一緒に出る
// 倒れた相手の破壊・消滅の演出は、その相手に最後にダメージが入った直後に出す。間に別のダメージ・能力の表示がはさまると、
// 「HPが0のまま、しばらく待ってから破壊の演出が出る」「破壊が別のタイミングで出直す」ように見えるため(盤面の状態は、ダメージの時点のものを使う)
// 同じ出来事(証拠アミュレットのアクトなど)に反応して、複数のユニットが入れ替わるとき: 「能力の表示 → 入れ替え → 強化」が1体ずつ続くのを、
// 「能力の表示すべて → 入れ替え・強化(まとめて一気に)」に並べ替える。移した能力の表示は、入れ替わる前の盤面で見せる
function gatherSwaps(evs) {
  const out = []
  for (let i = 0; i < evs.length; i++) {
    const segs = []
    let j = i
    while (j < evs.length && evs[j].type === 'ability' && evs[j + 1] && evs[j + 1].type === 'swap') {
      let k = j + 2
      while (evs[k] && evs[k].type === 'buff' && evs[k].target === evs[j + 1].target) k++
      segs.push([j, k]) // [能力の表示, 入れ替え, (強化)...] = evs[j .. k-1]
      j = k
    }
    if (segs.length < 2) { out.push(evs[i]); continue }
    const first = evs[segs[0][0]]
    out.push(first)
    for (const [a] of segs.slice(1)) out.push({ ...evs[a], units: first.units, logLen: first.logLen, mp: first.mp, ep: first.ep })
    for (const [a, b] of segs) for (let m = a + 1; m < b; m++) out.push(evs[m])
    i = j - 1
  }
  return out
}
function pullDestroy(evs) {
  const out = evs.slice()
  const moves = []
  for (let k = 0; k < evs.length; k++) {
    const e = evs[k]
    if (e.type !== 'destroy' && e.type !== 'vanish') continue
    let j = k - 1
    while (j >= 0 && evs[j].type !== 'turn' && evs[j].target !== e.target) j--
    if (j < 0 || evs[j].type !== 'damage' || evs[j].target !== e.target || k - j <= 1) continue
    if (evs.slice(j + 1, k).some((x) => x.type === 'turn')) continue // 間に召喚がはさまっても寄せる(ファンファーレの「倒す → 召喚」で、倒れた相手が暗いまま待ってから破壊の演出が出るのを防ぐ)
    moves.push([j, k])
  }
  if (!moves.length) return evs
  const drop = new Set(moves.map(([, k]) => k))
  const after = new Map()
  for (const [j, k] of moves) { const d = evs[j], v = evs[k]; if (!after.has(j)) after.set(j, []); after.get(j).push({ ...v, units: d.units, logLen: d.logLen, mp: d.mp, ep: d.ep }) }
  const res = []
  evs.forEach((e, i) => { if (drop.has(i)) return; res.push(e); if (after.has(i)) res.push(...after.get(i)) })
  return res
}
function insertFinisher(evs) {
  // 【必殺】は、スキルの攻撃(ダメージ)の演出を1回見せたあとに再生する: スキルのダメージ → 必殺の前半(黒紫の球・鎌・白い雲) → 必殺の後半と数字。
  // 出来事の並びでは、必殺のダメージがスキルのダメージより先にあるので、同じ攻撃元の連続したダメージの中で、必殺を後ろへ回す。
  // 盤面(HP)は、まとまりの最後の状態を、並べ替えた全部に使う(必殺ぶんのHPが、スキルのダメージの時点で先に減る。必殺の数字・演出は、あとから出る)
  const out = []
  let i = 0
  while (i < evs.length) {
    const e = evs[i]
    if (e.type !== 'damage') { out.push(e); i++; continue }
    let t = i
    while (t < evs.length && evs[t].type === 'damage' && evs[t].src === e.src) t++
    const run = evs.slice(i, t)
    const fins = run.filter((x) => x.means === '必殺')
    if (!fins.length) { out.push(...run); i = t; continue }
    const last = run[run.length - 1]
    const mains = run.filter((x) => x.means !== '必殺')
    const snap = (x, units = last.units) => ({ ...x, units, logLen: last.logLen, mp: last.mp, ep: last.ep })
    // スキルのダメージを見せている間は、必殺はまだ働いていない: 必殺を受ける相手のHPは「スキルのダメージだけ」を受けた状態にする。
    // (必殺の前のHP = 必殺の直後のHP + 必殺のダメージ。そこからスキルのダメージを引く。必殺のあとは、まとまりの最後の状態に進む)
    const sumTo = (arr, tg) => arr.filter((x) => x.target === tg).reduce((a, x) => a + (x.amount || 0), 0)
    let unitsS = last.units
    for (const tg of new Set(fins.map((x) => x.target))) {
      const f0 = fins.find((x) => x.target === tg)
      const uF = f0.units && f0.units[tg]; const uL = last.units && last.units[tg]
      if (!uF || !uL) continue
      const hpS = Math.max(0, Math.min(uL.maxHp ?? Infinity, uF.hp + sumTo(fins, tg) - sumTo(mains, tg)))
      unitsS = { ...unitsS, [tg]: { ...uL, hp: hpS, alive: hpS > 0 ? true : uL.alive } }
    }
    out.push(...mains.map((x) => snap(x, unitsS)))
    const base = { ...last, units: unitsS } // 必殺の前半(球・鎌・雲)のあいだも、まだHPは減らさない(減るのは、後半の閃光とともに)
    const tgts = [...new Set(fins.map((x) => x.target))]
    out.push(...tgts.map((target) => ({ ...base, type: 'finisher', target, amount: fins.filter((x) => x.target === target).reduce((a, x) => a + x.amount, 0), hasMain: mains.some((x) => x.target === target) })))
    out.push(...fins.map((x) => snap(x)))
    i = t
  }
  return out
}
// 召喚された直後のユニットが得る能力(マーズの【常時】の【突進】)は、エフェクトなしで、召喚した瞬間から付いている。
// 召喚の出来事から、能力付与の出来事の手前までの盤面に、その能力を足し、能力付与の出来事は取り除く(同じターンの中のものだけ)
function foldEnterKeywords(evs) {
  const out = evs.slice()
  for (let k = 0; k < out.length; k++) {
    const e = out[k]
    if (!e || e.type !== 'keyword') continue
    let s0 = -1
    for (let m = k - 1; m >= 0; m--) { if (out[m].type === 'turn') break; if (out[m].type === 'summon' && out[m].target === e.target) { s0 = m; break } }
    if (s0 < 0) continue
    for (let m = s0; m < k; m++) {
      const u = out[m].units && out[m].units[e.target]
      if (u && !u.keywords.includes(e.keyword)) out[m] = { ...out[m], units: { ...out[m].units, [e.target]: { ...u, keywords: [...u.keywords, e.keyword] } } }
    }
    out.splice(k, 1); k -= 1
  }
  return out
}

function reorderBoost(evs) {
  const isB = (e) => e.type === 'buff' || e.type === 'keyword'
  const out = []
  for (let i = 0; i < evs.length;) {
    if (!isB(evs[i]) && !(evs[i].type === 'ability' && evs.slice(i + 1).findIndex((e) => e.type !== 'ability') >= 0 && isB(evs[i + 1 + evs.slice(i + 1).findIndex((e) => e.type !== 'ability')]))) { out.push(evs[i++]); continue }
    let j = i
    while (j < evs.length && (isB(evs[j]) || evs[j].type === 'ability')) { if (evs[j].type === 'ability' && j > i && evs.slice(i, j).some((x) => x.type === 'buff' || x.type === 'keyword')) break; j++ } // 能力が別の回に働いたもの(マーズの【常時】×3)は、1回ずつ別のまとまりにする。性能に「3体を強化」と書いてあるのではなく、「それは+200 / これは+100」が3回働くため
    const run = evs.slice(i, j)
    const buckets = { buff: { abs: [], evs: [] }, keyword: { abs: [], evs: [] } }
    let pending = []; const tail = []
    for (const e of run) {
      if (e.type === 'ability') { pending.push(e); continue }
      const bk = buckets[e.type]
      for (const a of pending) if (a.uid || !bk.abs.some((x) => x.owner === a.owner && x.name === a.name)) bk.abs.push(a) // キャラの能力(uid あり)は、働いた回数ぶん出す(動画のマーズ: 【常時】が3体ぶん3回)。スペルなどの重複だけ1回にまとめる
      pending = []; bk.evs.push(e)
    }
    tail.push(...pending)
    const last = (arr, d) => arr.length ? arr[arr.length - 1] : d
    const snapOf = (e) => ({ units: e.units, logLen: e.logLen, mp: e.mp, ep: e.ep })
    // 能力付与の前の盤面を見せるとき(強化の再生中・強化の能力表示)は、あとで付く能力を、まだ付いていないことにする
    const before = i > 0 ? evs[i - 1].units : null
    const noKw = (sn) => {
      if (!before) return sn
      const units = {}
      for (const [uid, u] of Object.entries(sn.units)) units[uid] = before[uid] ? { ...u, keywords: before[uid].keywords, barrier: before[uid].barrier, stealth: before[uid].stealth } : u
      return { ...sn, units }
    }
    const bs = noKw(snapOf(last(buckets.buff.evs, run[run.length - 1]))); const ks = snapOf(run[run.length - 1])
    out.push(...buckets.buff.abs.map((e) => ({ ...e, ...noKw(snapOf(e)) })), ...buckets.buff.evs.map((e) => ({ ...e, ...bs })), ...buckets.keyword.abs.map((e) => ({ ...e, ...bs })), ...buckets.keyword.evs.map((e) => ({ ...e, ...ks })), ...tail)
    i = j
  }
  return out
}
export const VANISH_SLOW = 1 // 消滅エフェクトの長さの倍率。1 = 0.9秒(ルール画面と同じ基準・56コマで約62fps)。EFFECTS.mdの基準値。
// 対戦の最初の盤面にも、「起きたこと」(最初のターンのファンファーレ・召喚など)がある。戦闘開始の画面が終わってから、ここから再生する(最初から展開済みで始まらないように)
const initialPlay = (st) => {
  const evs = insertFinisher(reorderBoost(gatherSwaps(pullDestroy(foldEnterKeywords((st && st.events) || [])))))
  return evs.length ? { events: evs, i: 0, prevActive: null, prevAbility: null, prevUnits: null } : null
}
const SWAP_APPLY_MS = 300 // 攻撃力・体力の入れ替え(SwapFx): 青と赤の光が入れ替わり、閃光が出る時に、数字が切り替わる
const BUFF_APPLY_MS = 50 // 強化の演出(BuffFx)で、カード全体が白く光る時(動画: 光ると同時に数字が変わる)。グループの始まりから数える
// 次の演出へ進んだあとも、その演出が最後(音量0・透明)まで終わるまで、画面に残す長さ(ms。再生の速さには関係なく、演出そのものの長さ)。
// これがないと、まとまりの時間(早送りや、すぐ次へ進む場合は特に短い)で、演出や数字が途中でいきなり消える。
const LINGER_MS = { damage: 1700, heal: 1500, buff: 1300, keyword: 1300, summon: 1200, act: 700, countdown: 900, block: 900 }
const SUMMON_ONCE_MS = 1500 // 召喚の演出が流れる長さ(これを過ぎたら、同じユニットの召喚の演出は流さない)
const LIGHT_FX = new Set(['heal', 'buff', 'keyword', 'countdown']) // 重ねて流してよい軽い演出
const LIGHT_RATIO = 0.4
const SEQ_HIT_MS = 300 // ランダムN回攻撃の1回ごとの間隔(ms)。数字・演出は、次の回に進んでも続く
const HIT_RATIO = 0.5 // 攻撃・被弾(ダメージだけのまとまり)は、数字が出きる前に次へ進む。演出は最後まで続く
const ABILITY_LIGHT_RATIO = 0.3 // 能力の表示のすぐあとの強化(動画のルミナスナイト → ギルダリアの間 約0.42秒)
const ABILITY_DMG_RATIO = 0.55 // 能力の表示のすぐあとのダメージ(動画: 旗の光 → 次の周まで約0.65秒)
// 演出の長さが決まっている(参考動画の再現で、動きの長さが固定の)ものは、待ち時間で短く・長くしない。短くすると、演出が途中で切れる
// アミュレットの召喚は、動画では0.4秒で終わり、約0.47秒から古い証拠の消滅(集まる)が始まり、約1.0秒に証拠の数が増える。普通の召喚(0.8秒)のままだと、約0.33秒遅れる
const AMULET_SUMMON_MS = 470
const CUTIN_MS = { odin: ODIN_CUTIN_MS } // ファンファーレの登場演出の長さ(ms)
const FIXED_MS = new Set(['cutin', 'act', 'swap', 'merge', 'vanish', 'evolve', 'finisher', 'countdown', 'evolveReady'])
const EVENT_MS = { act: 520, turn: 700, ability: 160, attack: 200, damage: 900, heal: 1350, summon: 800, swap: 1000, merge: 1000, block: 800, buff: 900, keyword: 900, evolve: 1250, finisher: 440, countdown: 780, evolveReady: 1350, destroy: 800, vanish: Math.round(950 * VANISH_SLOW), av: 800, sync: 300, evidence: 450 }

// 案内所 → CPU戦 → チーム を通って来たとき(flow)は、levelInit / teamInit / spellsInit が渡され、すぐ対戦が始まる。onBackLevel: レベルを選ぶ画面へ / onBackTeam: チームを選ぶ画面へ
// DPTテスト場(自分で操作して測る): いまの計測値。合計ダメージ ÷ 自分のターン数
function DptLive({ stats, round, onReset }) {
  const [open, setOpen] = useState(false) // 小さい画面でも邪魔にならないよう、ふだんは1行だけ。タップで内訳を開く
  const dmg = Object.values(stats.rounds).reduce((a, r) => a + r.A, 0)
  const turns = stats.turns.A
  const units = Object.values(stats.units).filter((u) => u.team === 'A' && u.dealt > 0).sort((a, b) => b.dealt - a.dealt)
  const nf = (n) => Math.round(n).toLocaleString('ja-JP')
  return (
    <div data-testid="dpt-live" style={{ position: 'fixed', left: 6, top: 40, zIndex: 9400, maxWidth: 210, padding: '3px 8px', background: 'rgba(0,0,0,0.72)', border: '1px solid rgba(255,255,255,0.2)', borderRadius: 6, color: '#f2f2f3', fontSize: 11, lineHeight: 1.5, fontVariantNumeric: 'tabular-nums' }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }}>
        <span style={{ fontSize: 10, letterSpacing: '0.1em', color: '#a9a9b2' }}>DPT ・ R{round} {open ? '▲' : '▼'}</span>
        <span style={{ display: 'block', fontSize: 18, fontWeight: 700, color: '#ffe600', lineHeight: 1.15 }}>{turns ? nf(dmg / turns) : '-'}<span style={{ fontSize: 10, fontWeight: 400, color: '#a9a9b2' }}> / ターン</span></span>
      </button>
      {open && (
        <>
          <div>合計 {nf(dmg)} ・ {turns}ターン</div>
          {units.slice(0, 5).map((u) => <div key={u.name} style={{ color: '#cfcfd5', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.name} {nf(u.dealt)}</div>)}
          <button type="button" onClick={onReset} style={{ margin: '4px 0 2px', height: 24, padding: '0 10px', border: '1px solid #f2f2f3', background: 'transparent', color: '#f2f2f3', fontSize: 11, cursor: 'pointer', minHeight: 0 }}>計測をリセット</button>
        </>
      )}
    </div>
  )
}

export default function BattleScreen({ format = 'rotation', settingsView = null, onExit, cpuDelay = 700, rewardApi: rewardApiProp = null, partyApi = null, levelInit = null, teamInit = null, spellsInit = null, onBackLevel = null, onBackTeam = null, online = null, testInit = null, dptMode = null, onResult = null }) {
  useEffect(() => { bgmPlay('battle'); return () => bgmStop('battle') }, []) // 対戦のBGM: 入ると流れ、出ると止まる
  // online(対人戦): { client, side, opp, init(サーバーが決めた最初の状態), left, turnMs }。サーバーが審判で、行動はサーバーに送り、返ってきた状態を再生する
  if (online) setMe(online.side); else setMe('A')
  const rewardApi = testInit ? null : rewardApiProp // テスト戦(検証用): 報酬も戦績も、記録しない
  const [probe, setProbe] = useState('')
  // テスト戦: ゴースト無限湧き(なし / 自分 / 相手 / 両方)。最後に選んだものを覚えておく
  const [ghostMode, setGhostMode] = useRemembered('test.ghosts', 'none')
  const ghostRef = useRef('none')
  ghostRef.current = testInit ? ghostMode : 'none'
  const GHOST_NEXT = { none: 'A', A: 'B', B: 'both', both: 'none' }
  const GHOST_LABEL = { none: 'なし', A: '自分', B: '相手', both: '両方' }
  const replayRef = useRef(null) // リプレイ用の記録(CPU戦): { seed, eng(種つきの乱数), init(最初の盤面), actions }。テスト戦・DPTは残さない
  const step = (st, a) => {
    const r = replayRef.current
    const next = addGhosts(applyAction(st, a, r ? { rng: r.eng } : {}), ghostRef.current === 'A' ? ME : ghostRef.current === 'B' ? OPP() : ghostRef.current)
    if (r) r.actions.push(JSON.parse(JSON.stringify(a))) // 行動が通ってから記録する
    return next
  }
  useEffect(() => { if (!testInit) return undefined; const h = (e) => setProbe(e.detail); window.addEventListener('feel-fxprobe', h); return () => window.removeEventListener('feel-fxprobe', h) }, [testInit])
  const flow = !!teamInit || !!online
  const [spellSet, setSpellSet] = useState(spellsInit || []) // 編成画面で決めたスペルセット(スペル定義の配列。同じスペルを複数入れてよい)
  const [team, setTeam] = useState(teamInit || (online ? [] : null)) // 編成画面で決めた自分のチーム(キャラ定義の配列)。nullなら編成画面を出す
  const [level, setLevel] = useState(levelInit || 2)
  const [intro, setIntro] = useState(false) // ステージ説明を出している(出している間は、CPUは動かない)
  const [startFx, setStartFx] = useState(() => !!online && !online.init?.winner) // 対人戦は、最初の盤面から出す(再生より前に止めるため、最初から true)
 // 戦闘開始の画面(最初のシステムターンのあいだ)。出している間は、CPUは動かない
  const startShownRef = useRef(!!online && !online.init?.winner)
  const [rtt, setRtt] = useState(null) // 対人戦: 通信の往復時間(ms)
  const [introFirst, setIntroFirst] = useState(false) // 対戦の始まりの、最初のステージ説明
  const [leaveAsk, setLeaveAsk] = useState(false) // 退出の確認を出している
  const [menuOpen, setMenuOpen] = useState(false) // バトルメニュー(Esc・ポーズ)を出している
  const [settingsOpen, setSettingsOpen] = useState(false) // バトルメニューから開いた設定
  const [resultShown, setResultShown] = useState(true) // 勝敗の表示を出してよいか(「盤面を見る」で、一度しまえる)
  const [cpuCharsSetting, setCpuChars] = useState(() => loadCpuCharSetting()) // 開発者設定: CPUが使うキャラ(test / real)
  const cpuChars = flow ? 'real' : cpuCharsSetting // 通常戦(案内所 → CPU戦 から来たとき)は、いつも本実装キャラ。開発者設定は、単体のテスト画面だけ
  const [state, setState] = useState(online ? online.init : null)
  const endStartFx = useCallback(() => setStartFx(false), [])
  useEffect(() => { if (online && state && !state.winner && !startShownRef.current) { startShownRef.current = true; setStartFx(true) } }, [online, state]) // 対人戦: 最初の盤面が来たら、戦闘開始の画面を出す
  const [waitingSend, setWaitingSend] = useState(false) // 対人戦: 行動を送って、サーバーの返事を待っている
  const [inbox, setInbox] = useState([]) // 対人戦: 届いたが、再生中でまだ反映していない知らせ
  const [oppOffline, setOppOffline] = useState(false)
  const [rankInfo, setRankInfo] = useState(null) // ランクマッチ: 結果のBPの増減 { bp, delta, label }
  const [netMsg, setNetMsg] = useState('') // 対人戦: 通信の状態の表示(切断中など)
  const [endInfo, setEndInfo] = useState(null) // 対人戦: { winner, reason }
  const [deadlineAt, setDeadlineAt] = useState(() => (online && online.left != null ? Date.now() + online.left : null)) // 手番の期限(この端末の時計)
  const [, setTick] = useState(0)
  const [selected, setSelected] = useState(null)
  const [mode, setMode] = useState(null) // 選択中の特性のid(nullならスキル攻撃)
  const [inspect, setInspect] = useState(null)
  const pickCrest = (id) => { setSelected(null); setInspect((v) => (v === id ? null : id)) } // クレストをタップ: 情報を出す(もう一度で閉じる)
  const [cpuError, setCpuError] = useState('') // CPUの思考でエラーが起きたときの表示
  const [ticketId, setTicketId] = useState(null) // 対戦の報酬用の「対戦券」(サーバーが発行)
  const [rewardMsg, setRewardMsg] = useState('') // 報酬の結果の表示
  const [careerMsg, setCareerMsg] = useState('') // 戦績の記録の結果の表示
  const mult = cpuDelay / 700 // 再生の速さ(固定 700 = 1。速さの設定は廃止)
  const [pre, setPre] = useState([]) // 先行入力(待機状態の行動): 演出中に、次に動く自分のユニット・スペルを操作すると、ここに入る。演出が終わると、順に実行する。{ id, action, actorUid, endsTurn, label }
  const preSeq = useRef(0)
  const preCtx = useRef(null) // いまの画面の状態(実行するときに、最新の値を読む)
  const [auto, setAuto] = useState(false) // オート(∞): 自分の番も、CPUと同じ考え方で自動で進める
  const [play, setPlay] = useState(() => (online ? initialPlay(online.init) : null)) // 再生中の記録 { events, i, prevActive, prevAbility }。null なら再生していない
  const playing = !!play
  const [, setDptReset] = useState(0) // DPTテスト場: 計測をリセットしたとき、表示を更新する
  const statsRef = useRef(newStats()) // キャリア用: この対戦のダメージの集計
  const namesRef = useRef({ A: [], B: [] })
  const savedRef = useRef(null) // 記録ずみの対戦(二重に記録しない)
  const desktop = useIsDesktop() // 画面の幅が広い(PC)ときは、画面全体を使うレイアウトにする
  // 相手と自分の場の境界線(3D盤面の中央)が、いつも画面の縦の真ん中に来るよう、盤面の上の余白を調整する
  const deskRef = useRef(null)
  const [deskTop, setDeskTop] = useState(8)
  const deskRefs = useRef({ n: 0 })
  useLayoutEffect(() => {
    if (!desktop) return undefined
    const fit = () => {
      const board = deskRef.current
      if (!board) return
      const a = board.querySelector('[data-row3d="1"]'), b = board.querySelector('[data-row3d="2"]')
      if (!a || !b) return
      const mid = board.getBoundingClientRect().top + (a.offsetTop + a.offsetHeight + b.offsetTop) / 2 + (Number.isFinite(window.__boardMidOff) ? window.__boardMidOff : 0) // 段の枠の境目 + 3D盤面の境界線とのずれ
      const d = window.innerHeight / 2 - mid
      if (Math.abs(d) <= 1) return
      if (++deskRefs.current.n > 14) return // 行き来し続けないよう、1回の見直しで調整する回数に上限を付ける
      setDeskTop((h) => Math.max(-60, Math.round((h + d) * 2) / 2)) // 余白が足りないときは、上に少し食い込ませる(行動順バーの下に隠れる分)
    }
    fit()
    const ro = new ResizeObserver(fit)
    if (deskRef.current) ro.observe(deskRef.current)
    const onResize = () => { deskRefs.current.n = 0; fit() }
    window.addEventListener('resize', onResize); window.addEventListener('feel-boardmid', fit)
    return () => { ro.disconnect(); window.removeEventListener('resize', onResize); window.removeEventListener('feel-boardmid', fit) }
  })

  const actor = state ? getActiveUnit(state) : null
  const cpuTurn = !online && !!actor && actor.team === 'B' && !state.winner
  const ownReady = !!actor && actor.team === ME && !state.winner && !(online && waitingSend) && !online?.replay // リプレイの再生中は、操作できない
  const standbyEnd = pre.some((it) => it.endsTurn) // 待機状態に、番を終える行動(スキル・ターン終了)が入っている
  const preMode = ownReady && playing && !state.pending && !standbyEnd // 先行入力: 演出中でも、次に動く自分のユニットとスペルを操作できる
  const playerTurn = ownReady && !standbyEnd && (!playing || preMode)
  const preLabelOf = (a) => {
    const nm = (uid) => state.units.find((u) => u.uid === uid)?.name || '?'
    if (a.type === 'endTurn') return `${actor.name}: ターン終了`
    if (a.type === 'skill') return `${actor.name}の攻撃 → ${nm(a.target)}`
    if (a.type === 'spell') return `スペル: ${state.spells[ME].find((x) => x.slot === a.spell)?.name ?? ''}${a.enhance ? '(エンハンス)' : ''}`
    if (a.type === 'evolve') return `${actor.name}: 進化`
    if (a.type === 'trait') return `${actor.name}: ${actor.traits.find((t) => t.id === a.trait)?.name ?? '特性'}${a.target ? ` → ${nm(a.target)}` : ''}`
    return a.type
  }
  const legal = playerTurn ? legalActions(state) : []
  const selectedGone = !!(selected && state && !state.units.some((u) => u.uid === selected && u.alive))
  useEffect(() => { // 選んでいた対象が倒れて(いなくなって)いたときだけ、選択を消す。スキルを使えない番(入場直後など)を挟んでも、選択は残す
    if (selectedGone) setSelected(null)
  }, [selectedGone])
  const skillTargets = legal.filter((a) => a.type === 'skill').map((a) => a.target)
  const traitActions = (id) => legal.filter((a) => a.type === 'trait' && a.trait === id)
  const spellActs = legal.filter((a) => a.type === 'spell')
  const artifactActs = legal.filter((a) => a.type === 'playArtifact' || a.type === 'fuse')
  const [fuseArt, setFuseArt] = useState(null) // 融合するアーティファクト(slot)。選ぶと、素材を選べる
  const [fuseMats, setFuseMats] = useState([]) // 選んだ素材(slot)
  const canEnd = legal.some((a) => a.type === 'endTurn')
  const canEvolve = legal.some((a) => a.type === 'evolve')
  const canSuper = legal.some((a) => a.type === 'superEvolve')
  const isAccel = !!state && state.activeKind === 'accel'
  const accelActs = legal.filter((a) => a.type === 'accelerate')
  const chooseActs = legal.filter((a) => a.type === 'choose') // 効果の対象を選ぶ場面(ファンファーレなど)
  const choosing = chooseActs.length > 0
  // 「相手2体を選ぶ」のように、同じ効果で続けて選ぶとき: 選んだユニット(picks)をためておき、最後まで選べたら、まとめて効果を働かせる。選んだユニットをもう一度タップすると、選び直せる
  const [picks, setPicks] = useState([])
  const basePend = state && state.pending && !state.pending.modes && !state.pending.confirm ? state.pending : null
  const chainAfter = (list) => { // list を順に選んだあとの、次に選ぶ場面(同じ効果の続き)。選び終わっていれば null
    let st = state
    try { for (const t of list) st = applyAction(st, { type: 'choose', target: t }) } catch { return undefined }
    const p = st.pending
    return p && !p.modes && !p.confirm && basePend && p.uid === basePend.uid && p.trigger === basePend.trigger && !!p.spell === !!basePend.spell && p.effects.length < basePend.effects.length && JSON.stringify(basePend.effects.slice(basePend.effects.length - p.effects.length)) === JSON.stringify(p.effects) ? p : null // 同じ効果の続き(残りの効果が、いまの効果の後ろの部分と同じ)だけ。別の能力の選択は、まとめない
  }
  const picksValid = choosing && basePend && picks.length > 0 ? chainAfter(picks) : null
  const pickList = choosing && picksValid ? picks : []
  const stepCands = choosing ? (pickList.length ? picksValid.candidates : chooseActs.map((a) => a.target)) : []
  const modePicking = !!(state && state.pending && state.pending.modes) // 【モード】を選ぶ場面
  const confirming = !!(state && state.pending && state.pending.confirm) // 「使う/使わない」を選ぶ場面
  const selectableSet = choosing
    ? [...stepCands, ...pickList]
    : isAccel
    ? accelActs.map((a) => a.target).filter(Boolean)
    : mode ? traitActions(mode).map((a) => a.target).filter(Boolean) : skillTargets

  const [wikiSpell, setWikiSpell] = useState(null) // スペルの「?」: そのスペルのWikiを、戦闘画面の上に重ねて出す(戦闘はそのまま残る)
  const [feed, setFeed] = useState([]) // 「いま起きたこと」の履歴(再生に合わせて増える)
  const [flagFx, setFlagFx] = useState({}) // 緑旗が光った回数 { uid: 回数 }。増えるたびに、そのキャラの緑旗が光る
  const [sideLog, setSideLog] = useState([]) // 左側のログ({ k, name, text, team })。最大 SIDE_LOG_MAX 個
  const pendingLog = useRef([])
  const pendingFlash = useRef([]) // 同じく保留している、緑旗を光らせるキャラ
  const sideSeq = useRef(0)
  const dropSideLog = (k) => setSideLog((l) => l.filter((x) => x.k !== k))
  useSummonSlide() // 召喚物が消えたとき、隣のカードが一瞬で詰まらず、すっと滑って詰まる
  const [hist, setHist] = useState(emptyHistory) // バトルログの「発動」「破壊」の履歴
  const [logOpen, setLogOpen] = useState(false) // 戦闘実況のオーバーレイを開いている
  // キーボード: バトルログ(Tab)・ターン終了(Space)・攻撃(A)。ボタンが出ていて押せるときだけ働く(キーは、設定の「コンフィグ」で変えられる)
  const pressBtn = (testid) => { const b = document.querySelector(`[data-testid="${testid}"]`); if (!b || b.disabled) return false; b.click(); return true }
  // 操作パネルで盤面が隠れるときは、フィールドのユニット(カード)だけを小さくして、画面内に収める(スマホ・小さいPC。設定でオン・オフ。小さくするのは、最大で約半分まで)
  // 盤面ぜんたいを拡大縮小するのではなく、カードの大きさ(--fit)を変えるので、見出しや文字はそのまま。カードが小さくなったぶん、盤面の高さが縮む
  const [boardAlign, setBoardAlign] = useState(() => loadSettings().boardAlign) // 盤面のユニットの揃え(設定で変えると、すぐ反映)
  useEffect(() => { const f = () => setBoardAlign(loadSettings().boardAlign); window.addEventListener('feel-settings', f); window.addEventListener('storage', f); return () => { window.removeEventListener('feel-settings', f); window.removeEventListener('storage', f) } }, [])
  const alignMe = boardAlign // 向かって(画面で見て)の揃え。相手の段は左右が逆(中央はそのまま)
  const alignOpp = boardAlign === 'left' ? 'right' : boardAlign === 'right' ? 'left' : 'center'
  const fitOn = useRef(loadSettings().fitField !== false).current
  const overlapOn = useRef(loadSettings().overlap !== false).current
  MIX_LIGHT = overlapOn // 軽い演出は、終わるのを待たずに次を流す(試験)
  const sessRef = useRef({}) // uid → { ev, fx, tick, role, start, evs }: 出来事ごとの演出の1回分
  const summonSeenRef = useRef({}) // uid → { tick, start }: 召喚の演出を流し始めた時刻(1体につき1回だけ流すため。新しい対戦で空にする)
  const lingerRef = useRef({}) // 次の演出へ進んだあとも、少しのあいだ続ける軽い演出: uid → { fx, tick, until }
  const FIT_MIN = 0.5
  const headRef = useRef(null), panelRef = useRef(null), boardRef = useRef(null)
  useEffect(() => {
    if (!fitOn) return undefined
    const calc = () => {
      const p = panelRef.current, b = boardRef.current
      if (!b) return
      const heightAt = (v) => { b.style.setProperty('--fit', String(v)); return b.getBoundingClientRect().height }
      const top = b.getBoundingClientRect().top + window.scrollY
      const wrapBottom = desktop ? 28 : 12
      const avail = window.innerHeight - top - (p ? p.offsetHeight : 0) - wrapBottom - 8
      const full = heightAt(1)
      let s = 1
      if (full > avail) {
        const small = heightAt(FIT_MIN)
        s = full - small > 1 ? FIT_MIN + (1 - FIT_MIN) * ((avail - small) / (full - small)) : FIT_MIN // 高さは、カードの大きさにほぼ比例する
        s = Math.max(FIT_MIN, Math.min(1, s))
      }
      b.style.setProperty('--fit', String(Math.floor(s * 100) / 100))
    }
    calc()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(calc) : null
    ;[headRef.current, panelRef.current].forEach((el) => el && ro && ro.observe(el))
    window.addEventListener('resize', calc)
    return () => { ro && ro.disconnect(); window.removeEventListener('resize', calc) }
  }, [fitOn, desktop, state])
  useHotkey('battle.menu', () => { if (!state || leaveAsk) return false; setMenuOpen(true); return true }) // Esc: バトルメニュー(開いている間の Esc は「バトルへ戻る」が受ける)
  useHotkey('battle.log', () => { if (!state) return false; setLogOpen((v) => !v) })
  useHotkey('battle.endTurn', () => pressBtn('end-turn'))
  useHotkey('battle.attack', () => pressBtn('attack-go'))
  useHotkey('battle.auto', () => pressBtn('hud-auto'))
  useHotkey('battle.field', () => { // カーソルをフィールドに移す(選んでいるカードがあればそこ、なければ相手の先頭)
    const cards = [...document.querySelectorAll('[data-field-card]')]
    const el = cards.find((c) => c.dataset.selected === '1') || cards[0]
    if (!el) return false
    el.focus(); el.scrollIntoView({ block: 'nearest' })
  })
  ;[1, 2, 3, 4].forEach((n) => useHotkey(`battle.trait${n}`, () => { // 特性を、上から順に使う
    const b = [...document.querySelectorAll('[data-trait-btn]')][n - 1]
    if (!b || b.disabled) return false
    b.click()
  }))

  // CPUの番になったら少し待ってから行動する(特性を使ったあとも番が続くので、何度か動く)
  useEffect(() => {
    if (online) return
    if (!state || state.winner || play || intro || startFx || leaveAsk || logOpen || menuOpen) return // バトルメニューを開いている間も止める。戦闘実況を開いている間も止める。再生が終わってから・ステージ説明などを閉じてから動く
    const current = getActiveUnit(state)
    if (!current || (current.team !== 'B' && !auto)) return // オート(∞)のときは、自分の番も進める
    const timer = setTimeout(() => {
      let action
      try {
        action = chooseAction(state, level)
      } catch (e) {
        // CPUの思考でエラーが起きても、ゲームが止まらないようにする(かんたんな行動に切り替え、原因を画面に出す)
        console.error(e)
        setCpuError(`CPUの思考でエラー: ${e.message}`)
        const acts = legalActions(state)
        action = acts.find((a) => a.type === 'skill') || acts.find((a) => a.type === 'endTurn') || acts[0]
      }
      try {
        commit(step(state, action))
      } catch (e) {
        console.error(e)
        setCpuError(`CPUの行動でエラー: ${e.message}`)
        commit(step(state, { type: 'endTurn' }))
      }
    }, cpuDelay)
    return () => clearTimeout(timer)
  }, [state, level, cpuDelay, play, intro, startFx, leaveAsk, logOpen, menuOpen, auto])

  // 再生に合わせて、「いま起きたこと」の履歴に1行ずつ足す
  useEffect(() => {
    if (!play || !state || intro || startFx || play.i >= play.events.length) return // 戦闘開始の画面が終わるまで、ログも出さない
    const nm = (uid) => state.units.find((u) => u.uid === uid)?.name ?? ''
    const tm = (uid) => state.units.find((u) => u.uid === uid)?.team ?? null
    const lineOf = (e) => {
    let line = null
    if (e.type === 'turn') line = { team: e.team, text: `▶ ${e.team !== ME ? '相手の' : ''}${e.name}の番` }
    else if (e.type === 'damage') line = { team: tm(e.src), text: `${nm(e.src)}の${e.means || '攻撃'} → ${nm(e.target)}に ${e.amount} ダメージ${e.crit ? '(クリティカル!)' : ''}` }
    else if (e.type === 'block') line = { team: tm(e.src), text: `${nm(e.src)}の${e.means || '攻撃'} → ${nm(e.target)}のバリアが防いだ` }
    else if (e.type === 'heal' && e.amount > 0) line = { team: tm(e.target), text: `${nm(e.target)}が ${e.amount} 回復` }
    else if (e.type === 'summon') line = { team: e.team, text: `${e.name}が登場` }
    else if (e.type === 'buff') line = { team: tm(e.target), text: `${nm(e.target)}の${e.text}` }
    else if (e.type === 'swap') line = { team: tm(e.target), text: `${nm(e.target)}の攻撃力と体力が入れ替わった` }
    else if (e.type === 'keyword') line = { team: tm(e.target), text: `${nm(e.target)}は【${e.label}】を得た` }
    else if (e.type === 'ability') line = { team: e.team, text: `${/^.+?【.+】$/.test(e.name || '') ? bracket(e.name) : `【${e.kind}】`}${e.owner}${e.name && !/^.+?【.+】$/.test(e.name) ? ` ― ${e.name}` : ''}${e.desc ? `：${e.desc}` : ''}` }
    return line
    }
    const lines = []
    for (let k = play.i; k <= groupEnd(play.events, play.i); k++) { const l = lineOf(play.events[k]); if (l) lines.push(l) }
    // 左のログは、その能力が盤面に実際に働くタイミング(能力のあとの、ダメージ・召喚・強化などが映るとき)に出す。
    // 能力の表示の瞬間には出さず、保留しておき、次の「働き」の出来事と一緒に出す。後ろに働きがなければ、そのまま出す
    const gEnd = groupEnd(play.events, play.i)
    let hasEffect = false
    const flashNow = []
    for (let k = play.i; k <= gEnd; k++) {
      const e = play.events[k]
      if (e.type === 'ability') {
        if (e.uid && e.flag) flashNow.push(e.uid) // (保留せず、能力の表示の瞬間に光らせる。マーズの【常時】3回は、ナイトが出たすぐあとに1回ずつ光る) // 緑旗が光るのは、【常時】【攻撃時】【交戦時】の能力が働いたときだけ(ファンファーレなどでは光らない)。ログが出ない能力でも光る
        if (e.kind !== '進化' && !e.nolog) pendingLog.current.push({ k: `sl${sideSeq.current++}`, name: e.kind === 'スペル' ? e.name : /^クレスト/.test(e.kind || '') && !String(e.owner).startsWith('クレスト：') ? `クレスト：${e.owner}` : e.owner, text: e.log || e.desc || `【${e.kind}】${e.name ?? ''}`, team: e.team, uid: e.uid || null })
      } else if (e.type !== 'sync') hasEffect = true // sync(盤面の同期だけ)は効果ではない。選択待ちのとき、選ぶ前にログが出てしまうため
    }
    if (flashNow.length) setFlagFx((m) => { const n = { ...m }; for (const id of flashNow) n[id] = (n[id] || 0) + 1; return n })
    const release = hasEffect || (gEnd >= play.events.length - 1 && !(state && state.pending))
    const logs = release ? pendingLog.current.splice(0) : [] // 対象を選ぶ能力(選択式)は、選んで効果が働くまで、ログを保留したままにする
    if (logs.length) {
      const put = () => setSideLog((l) => [...l, ...logs].slice(-(SIDE_LOG_MAX + 4))) // 最大数を超えたものは、SideLog が消えるところまで見せてから外す
      // 動画: 緑旗が光りはじめて約0.1秒あと(球がふくらんでいる途中)に、左のログが出る
      if (flashNow.length) setTimeout(put, FLAG_LOG_DELAY_MS); else put()
    }
    {
      const ids = release ? pendingFlash.current.splice(0) : []
      if (ids.length) setFlagFx((m) => { const n = { ...m }; for (const id of ids) n[id] = (n[id] || 0) + 1; return n }) // 能力が働いたキャラの緑旗を光らせる(ログが出るのと同時)
    }
    if (lines.length) setFeed((f) => [...f, ...lines.map((line, n) => ({ k: `${Date.now()}-${f.length}-${play.i}-${n}`, ...line }))].slice(-8))
  }, [play && play.events, play && play.i, intro, startFx]) // eslint-disable-line react-hooks/exhaustive-deps

  // 強化(バフ)の数字は、演出の山(光が最も強くなる約0.25秒後)で変える。演出の最初から数字だけ先に変わらないように
  const [buffReady, setBuffReady] = useState(null) // { events, i }: その再生のまとまりで、数字を変えてよい時が来た
  useEffect(() => {
    if (!play) return
    const g = groupEnd(play.events, play.i)
    const grpEv = play.events.slice(play.i, g + 1)
    if (!grpEv.some((x) => x.type === 'buff' || x.type === 'swap')) return
    const { events, i } = play
    const t = setTimeout(() => setBuffReady({ events, i }), grpEv.some((x) => x.type === 'swap') ? SWAP_APPLY_MS : BUFF_APPLY_MS)
    return () => clearTimeout(t)
  }, [play && play.events, play && play.i]) // eslint-disable-line react-hooks/exhaustive-deps
  // 画面の揺れ(参考動画の「500ダメージ以上」。動画を1コマずつ測った値): 当たった瞬間に縦へ強く(幅の約2.3%)動き、減衰しながら約0.45秒で止まる。縦が主、横は約半分。
  // 個別の `translate` 変更で動かすので、盤面を縮める処理(zoom)や transform と混ざらない。動きを減らす設定の人には動かさない
  const shakeBoard = () => {
    const el = boardRef.current
    if (!el || !el.animate || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return
    const A = el.clientWidth * 0.0017 // 動画の1単位(縮小画像のpx)ぶん
    const P = [[0, 0, 0], [0.03, 0, 13.8], [0.05, 7.3, 6.3], [0.08, 1.9, -11.9], [0.1, -4.4, -4.2], [0.11, -6.6, 7.4], [0.13, -4.1, 9.9], [0.15, 0.8, 3.6], [0.16, 4.5, -5.3], [0.18, 5, -8.1], [0.2, 2.4, -4.4], [0.21, -1, 1.8], [0.23, -3.2, 5.5], [0.26, -2.9, 3.1], [0.3, 1, -3.5], [0.33, 2.4, -3.5], [0.36, 1.8, -0.3], [0.4, -0.2, 2.1], [0.45, 0, 0]]
    try { el.animate(P.map(([t, x, y]) => ({ offset: t / 0.45, translate: `${(x * A).toFixed(2)}px ${(y * A).toFixed(2)}px` })), { duration: 450, easing: 'linear' }) } catch { /* 古いブラウザでは揺らさない */ }
  }
  // 効果音: 再生のまとまりが始まるたびに1回だけ鳴らす(演出と同じ区切り)。設定でオフにできる
  const sfxRef = useRef(null)
  const [crestRev, setCrestRev] = useState(null)
  useEffect(() => {
    if (!play || logOpen || intro || startFx || play.i >= play.events.length) return
    if (sfxRef.current && sfxRef.current.events === play.events && sfxRef.current.i === play.i) return // 設定画面や実況の開閉で、同じまとまりを2度鳴らさない
    sfxRef.current = { events: play.events, i: play.i }
    const grp = play.events.slice(play.i, groupEnd(play.events, play.i) + 1)
    sfxForEvents(grp)
    const crestEvs = grp.filter((x) => x.type === 'crest')
    if (crestEvs.length) setCrestRev((r) => ({ events: play.events, keys: new Set([...(r && r.events === play.events ? r.keys : []), ...crestEvs.map((x) => `${x.team}:${x.name}`)]) })) // この瞬間に、クレストの丸が出る
    for (const ev of grp) if (ev.type === 'crest') setTimeout(() => window.dispatchEvent(new CustomEvent('feel-crest-placed', { detail: `crest:${ev.team}:${ev.name}` })), 30) // 置かれたクレストの丸に、設置の演出
    if (grp.some(isHeavyHit)) shakeBoard() // 500以上の物理ダメージ: 画面が揺れる(参考動画)
  }, [play, logOpen, intro, startFx]) // eslint-disable-line react-hooks/exhaustive-deps
  const resultSfx = useRef(false)
  useEffect(() => {
    if (!state || !state.winner) { resultSfx.current = false; return }
    if (play || resultSfx.current) return // 最後の演出が終わってから鳴らす
    resultSfx.current = true
    const w = winnerView(state.winner)
    if (w === 'A') sfxResult(true); else if (w === 'B') sfxResult(false)
  }, [state && state.winner, !!play]) // eslint-disable-line react-hooks/exhaustive-deps
  // 再生を1つずつ進める
  useEffect(() => {
    if (!play || logOpen || intro || startFx) return // 戦闘実況を開いている間と、ステージ説明・戦闘開始の画面を出している間は、再生を止める
    if (play.i >= play.events.length) { setPlay(null); return }
    const grp = play.events.slice(play.i, groupEnd(play.events, play.i) + 1)
    const full = Math.max(...grp.map((x) => (x.type === 'summon' && x.amulet ? AMULET_SUMMON_MS : FIXED_MS.has(x.type) ? (x.type === 'cutin' ? CUTIN_MS[x.name] || 1500 : x.type === 'vanish' && x.fx === 'odin' ? ODIN_HIT_MS + EVENT_MS.vanish : EVENT_MS[x.type]) : (EVENT_MS[x.type] ?? 500) * mult)))
    const light = overlapOn && grp.every((x) => LIGHT_FX.has(x.type)) // 軽い演出だけのまとまりは、全部が終わるのを待たず、4割ほど進んだら次へ(演出は、そのまま最後まで続く)
    // 能力(常時・攻撃時など)の表示のすぐあとに続く強化・ダメージは、動画のテンポに合わせて早めに次へ進む(旗の光 → 約0.42秒後に次の旗 / 約0.65秒後に次の周)
    const dmgOnly = grp.every((x) => x.type === 'damage') // ダメージだけのまとまり(破壊・消滅・必殺をふくむものは、全部の長さを見せる)
    const skillHit = play.i > 0 && ['attack', 'finisher'].includes(play.events[play.i - 1].type) // スキル攻撃(攻撃の宣言のあと)のダメージだけ。能力のダメージは、下の afterAbility
    const seqHit = overlapOn && grp[0].seq && grp.every((x) => x.type === 'damage') // ランダム1体への連続攻撃: 1回ずつ、トン・トン・トンのテンポで次へ(倒れる相手がいる回は、破壊を見せるため全部の長さ)
    const afterAbility = play.i > 0 && play.events[play.i - 1].type === 'ability'
    const ratio = afterAbility ? (light ? ABILITY_LIGHT_RATIO : grp.every((x) => x.type === 'damage') ? ABILITY_DMG_RATIO : LIGHT_RATIO) : LIGHT_RATIO
    const gE = groupEnd(play.events, play.i); const nx = play.events[gE + 1]; const pv = play.events[play.i - 1]
    const repeatFlag = afterAbility && pv.flag && pv.uid && nx && nx.type === 'ability' && nx.flag && nx.uid === pv.uid // 同じ能力が続けて働くとき(マーズの【常時】3回)は、強化の終わりを待たず、次の回を約0.16秒後に重ねる(動画)
    const toSwap = grp[0].type === 'ability' && nx && nx.type === 'swap' // 能力の表示(緑旗が光る)のすぐあとの入れ替えは、待たずにすぐ流す(11/30)
    const t = setTimeout(() => setPlay((p) => (p ? { ...p, i: groupEnd(p.events, p.i) + 1 } : p)), toSwap ? 0 : repeatFlag ? Math.round(REPEAT_FLAG_MS * mult) : light ? Math.round(full * ratio) : afterAbility && ratio !== LIGHT_RATIO ? Math.round(full * ratio) : seqHit ? Math.round(SEQ_HIT_MS * mult) : dmgOnly && skillHit && overlapOn && !(nx && nx.type === 'finisher') ? Math.round(full * HIT_RATIO) : full)
    return () => clearTimeout(t)
  }, [play, mult, logOpen, intro, startFx])

  // CPU戦のリプレイを、アカウントに残す(失敗しても対戦には影響しない)
  const saveCpuReplay = async (st) => {
    const r = replayRef.current
    if (!r || !rewardApi || typeof rewardApi.saveReplay !== 'function' || !r.actions.length) return
    try {
      const { data, enc } = await packReplay({ init: r.init, seed: r.seed, actions: r.actions, winner: st.winner, reason: 'battle' })
      const meta = { t: Date.now(), kind: 'cpu', side: 'A', result: st.winner === 'A' ? 'win' : st.winner === 'B' ? 'lose' : 'draw', level, rounds: st.round, names: namesRef.current }
      await rewardApi.saveReplay(meta, data, enc)
    } catch (e) { console.error('リプレイの保存に失敗', e) }
  }
  // 対戦が終わって再生も終わったら、キャリア(アカウントの対戦記録)に残す
  useEffect(() => {
    if (online) return
    if (!state || !state.winner || play || savedRef.current === state) return
    savedRef.current = state
    // ログイン中なら、アカウントに記録する(失敗しても対戦には影響しない)
    try {
      if (rewardApi && typeof rewardApi.record === 'function') {
        setCareerMsg('戦績を記録しています…')
        Promise.resolve(rewardApi.record(buildMatch(state, level, statsRef.current, namesRef.current)))
          .then(() => setCareerMsg('戦績を記録しました(キャリアで見られます)'))
          .then(() => saveCpuReplay(state))
          .catch((e) => { console.error('キャリアの記録に失敗', e); setCareerMsg(`戦績を記録できませんでした: ${e.message}`) })
      } else {
        setCareerMsg(testInit ? 'テスト戦なので、戦績は記録されません' : 'ログインしていないので、戦績は記録されません')
      }
    } catch (e) {
      console.error('キャリアの記録に失敗', e)
    }
  }, [state, play, level, rewardApi])

  // 対戦が終わったら、呼び出し元へ結果を1回だけ知らせる(グランプリの勝ち抜きなど)
  const resultSent = useRef(false)
  useEffect(() => {
    if (!state || !state.winner || !onResult || resultSent.current || testInit) return
    resultSent.current = true
    onResult(state.winner === ME)
  }, [state, onResult, testInit])

  // 対戦が終わったら、サーバーに結果を送って報酬をもらう(1つの対戦券につき1回だけ)
  useEffect(() => {
    if (!state || !state.winner || !rewardApi || !ticketId) return
    const id = ticketId
    setTicketId(null)
    setRewardMsg('報酬を確認しています…')
    rewardApi
      .finish(id, state.winner === ME ? 'win' : 'lose')
      .then((r) => setRewardMsg(r.reward > 0 ? `報酬 +${r.reward} 交易石` : r.msg || r.reason || '報酬はありません'))
      .catch((e) => setRewardMsg(`報酬を受け取れませんでした: ${e.message}`))
  }, [state, rewardApi, ticketId])

  // 新しい状態にする。起きたことの記録があれば、1つずつ再生する
  const commit = (next) => {
    try { const d = collectHistory(state, next); setHist((h) => addHistory(h, d)) } catch (e) { console.error('バトルログの集計に失敗', e) } // 失敗しても、対戦は止めない
    try { addEvents(statsRef.current, next.events || [], (uid) => next.units.find((u) => u.uid === uid)) } catch (e) { console.error('キャリアの集計に失敗', e) } // 記録が失敗しても、対戦は止めない
    if (dptMode && dptMode.start && dptMode.start.hold) applyStart(next, dptMode.start, ME, { hold: true }) // DPTテスト場: 開始時の状態を、毎回の行動のあとに保つ
    if (dptMode && dptMode.refill !== false) for (const u of next.units) if (u.team === OPP() && !next.winner) { if (!u.alive) { u.alive = true; u.vanished = false } u.hp = u.maxHp } // DPTテスト場: 的は、行動のたびに満タンへ戻す(再生は、イベントの記録のとおり)
    const evs = insertFinisher(reorderBoost(gatherSwaps(pullDestroy(foldEnterKeywords(next.events || [])))))
    setPlay(evs.length ? { events: evs, i: 0, prevActive: state?.active ?? null, prevAbility: state?.lastAbility ?? null, prevUnits: state?.units ?? null } : null)
    setState(next)
  }
  const reset = () => {
    setSelected(null)
    setMode(null)
  }
  // 行動のあとは、選んでいた対象(相手など)をそのまま残す。ターンをまたいでも保持し、自分の番で選べなくなっていたら消す(下の useEffect)
  // 所持キャラクター(「所持キャラから召喚する」能力の候補)。いまはガチャの所持データとはつないでいないので、実装済みの本実装キャラ全員を所持とみなす
  const ownedPool = (cpuMode) => {
    const real = ALL_CHARACTERS.filter((c) => !isTestChar(c))
    return { A: real, B: cpuMode === 'real' ? real : ALL_CHARACTERS.filter(isTestChar) }
  }
  const startBattle = () => {
    reset()
    setAuto(false)
    setInspect(null)
    setCpuError('')
    setRewardMsg('')
    setCareerMsg('')
    setTicketId(null)
    setResultShown(true)
    setLeaveAsk(false)
    setIntro(true) // 対戦の始まりに、ステージ説明を出す
    setIntroFirst(true)
    summonSeenRef.current = {}; sessRef.current = {}; lingerRef.current = {}
    startShownRef.current = false // 新しい対戦: 戦闘開始の画面を、もう一度出せるように
    if (rewardApi) {
      rewardApi
        .start(level)
        .then((r) => setTicketId(r.ticketId))
        .catch((e) => setRewardMsg(`この対戦では報酬がもらえません: ${e.message}`))
    }
    setPlay(null)
    setFeed([])
    setSideLog([])
    setFlagFx({})
    // Lv.6(高難易度): 相手(自分)の編成を見てから、候補の編成と自動対戦して、いちばんよく戦えるものを選ぶ(見つからなければ、ふつうのシナジー編成)
    let counter = null
    if (!testInit && level >= STRONG_LEVEL) {
      try {
        const real = ALL_CHARACTERS.filter((c) => !c.id.startsWith('test_') && c.token !== true)
        const base = cpuChars === 'real' && real.length ? real : ALL_CHARACTERS.filter((c) => c.id.startsWith('test_') && c.token !== true)
        const pool = base.filter((c) => !isSupportChar(c) && !c.amulet) // 戦うキャラ5体を組む。アミュレット・【支援】のキャラは、別に足す
        const amus = base.filter((c) => c.amulet)
        const sups = base.filter(isSupportChar)
        const mine = team.map((d) => enhanceDef(withGrowth(withRelicPieces(d, format))))
        const opts = (a, b) => ({ catalog: ALL_CHARACTERS, artifactCatalog: ARTIFACT_CATALOG, pool: ownedPool(cpuChars), spells: { A: a, B: b }, season: seasonOpts() })
        const cands = synergyCandidates(pool, ALL_SPELLS, Math.random, 24).map((c) => { const sup = pickSupportFor(sups.filter((x) => x.class === NEUTRAL_CLASS || c.team.some((m) => m.class === x.class)), c.team); const team5 = [...addAmulets(c.team, amus, 3), ...(sup ? [sup] : [])]; return { ...c, team: team5, spells: buildCpuSpells(ALL_SPELLS, team5, Math.random, level) } })
        counter = pickCounterTeam(cands, (c, swap) => {
          const theirs = withEnemyGrowth(c.team, level, team)
          return swap ? playOut(createBattle(theirs, mine, opts(c.spells, spellSet)), 'A') : playOut(createBattle(mine, theirs, opts(spellSet, c.spells)), 'B')
        }, 2500)
      } catch { counter = null }
    }
    const cpuTeam = testInit ? testInit.team : counter ? withEnemyGrowth(counter.team, level, team) : withEnemyGrowth(buildCpuTeam(ALL_CHARACTERS, cpuChars, Math.random, level, ALL_SPELLS), level, team) // Lv.5以上は、シナジーのある編成。テスト戦は、自分で選んだ相手のチーム
    const cpuSpells = testInit ? testInit.spells : counter ? counter.spells : level >= SPELL_LEVEL ? buildCpuSpells(ALL_SPELLS, cpuTeam, Math.random, level) : [] // Lv.5以上のCPUは、編成に合う強いスペルを持つ
    const first = createBattle(team.map((d) => enhanceDef(withGrowth(withRelicPieces(d, format)))), cpuTeam, { catalog: ALL_CHARACTERS, artifactCatalog: ARTIFACT_CATALOG, pool: ownedPool(cpuChars), spells: { A: spellSet, B: cpuSpells }, keepTurn: { [ME]: loadSettings().autoEnd === false }, season: seasonOpts() })
    if (dptMode && dptMode.start) applyStart(first, dptMode.start, ME) // DPTテスト場: 開始時の状態(奥義ゲージ・MPなど)
    { const seed = newSeed(); replayRef.current = testInit || dptMode ? null : { seed, eng: seededRng(seed), init: packInit(first), actions: [] } }
    statsRef.current = newStats()
    const firstActor = first.units.find((u) => u.uid === first.active)
    if (firstActor) statsRef.current.turns[firstActor.team]++ // 最初のターンも数える
    savedRef.current = null
    const mains = (t) => first.units.filter((u) => u.team === t && u.field === 'main' && !u.isAmulet).map((u) => u.name)
    namesRef.current = { A: mains('A'), B: mains('B') }
    try { setHist(collectHistory(null, first)) } catch (e) { console.error(e); setHist(emptyHistory()) }
    setLogOpen(false)
    setState(first)
    setPlay(initialPlay(first)) // 最初のターンのファンファーレなども、戦闘開始の画面のあとに再生する
  }
  // 案内所 → CPU戦 → チーム を通って来たときは、開いたらすぐ対戦を始める
  const autoRef = useRef(false)
  useEffect(() => {
    if (online) {
      if (!autoRef.current) { autoRef.current = true; statsRef.current = newStats(); try { setHist(collectHistory(null, online.init)) } catch (e) { console.error(e); setHist(emptyHistory()) }; namesRef.current = { A: [], B: [] } }
      return
    }
    if (flow && !autoRef.current) { autoRef.current = true; startBattle() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const act = (action) => {
    if (playing && preMode) { // 先行入力: 演出中の操作は、待機状態に入れる(演出が終わったら実行される)。スキル・ターン終了を待機に入れたら、その人の番は終わり
      setMode(null)
      if (selected && state?.units.find((u) => u.uid === selected)?.team === ME) setSelected(null)
      setPre((q) => (q.length >= PRE_MAX ? q : [...q, { id: ++preSeq.current, action, actorUid: actor.uid, endsTurn: action.type === 'skill' || action.type === 'endTurn', label: preLabelOf(action) }]))
      return
    }
    setMode(null) // 相手の選択(selected)は残す。味方を選んでいたとき(特性など)は消す(次の攻撃のボタンが押せなくならないように)
    if (selected && state?.units.find((u) => u.uid === selected)?.team === ME) setSelected(null)
    if (action.type !== 'choose' || action.target === 'no') pendingLog.current = [] // 選ばなかった(使わない・ほかの行動)なら、保留中のログは捨てる
    if (online) { if (waitingSend) return; setWaitingSend(true); online.client.action(action); return }
    commit(step(state, action))
  }
  // 先行入力: 演出が終わったら、待機状態の行動を順に実行する。スペルが続くときは、まとめて一気に使う(演出は続けて流れる)。実行できなくなった行動(MP不足・対象なし・動く人が変わった)は捨てる
  useEffect(() => {
    if (!pre.length) return
    const c = preCtx.current
    if (!state || state.winner) { setPre([]); return }
    if (playing || !c || c.blocked || state.pending) return
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    const ok = (st, it) => { const a = getActiveUnit(st); return !!a && a.team === ME && a.uid === it.actorUid && !st.pending && legalActions(st).some((x) => same(x, it.action)) }
    if (!ok(state, pre[0])) { setPre(pre[0].actorUid === getActiveUnit(state)?.uid ? pre.slice(1) : []); return } // 動く人が変わったら、古い待機は全部捨てる
    if (!online && pre[0].action.type === 'spell') {
      let st = state, evs = [], n = 0
      while (n < pre.length && pre[n].action.type === 'spell' && ok(st, pre[n])) { const nx = step(st, pre[n].action); evs = [...evs, ...(nx.events || [])]; nx.events = evs; st = nx; n++ }
      setPre(pre.slice(n)); commit(st)
      return
    }
    setPre(pre.slice(1)); c.act(pre[0].action)
  }, [pre, state, play, intro, startFx, leaveAsk, logOpen, menuOpen, auto]) // eslint-disable-line react-hooks/exhaustive-deps
  // ---- 対人戦: サーバーからの知らせ ----
  useEffect(() => {
    if (!online) return
    return online.client.on((m) => {
      if (m.type === 'update' || m.type === 'end' || (m.type === 'start' && m.resume)) setInbox((q) => [...q, m])
      else if (m.type === 'rtt') setRtt(m.ms)
      else if (m.type === 'rank') setRankInfo(m)
      else if (m.type === 'opp-offline') setOppOffline(true)
      else if (m.type === 'opp-online') setOppOffline(false)
      else if (m.type === 'offline') setNetMsg('通信が切れました。つなぎ直しています…')
      else if (m.type === 'online') setNetMsg('')
      else if (m.type === 'error') { setWaitingSend(false); setNetMsg(m.message || '通信エラー') }
      else if (m.type === 'closed') setNetMsg(m.reason || '部屋が閉じられました')
    })
  }, [online])
  // 届いた知らせを、再生が終わってから順に反映する
  useEffect(() => {
    if (!online || !inbox.length || play || startFx) return // 戦闘開始の画面を出している間は、届いた知らせを反映しない(裏で進まないように)
    const [m, ...rest] = inbox
    setInbox(rest)
    if (m.type === 'end') {
      setEndInfo({ winner: m.winner, reason: m.reason })
      if (m.state && m.state.seq !== undefined) { /* 予約 */ }
      if (m.state && (!state || m.state.turns !== state.turns || m.state.winner !== state.winner)) commit(m.state)
      else setState((st) => (st && !st.winner ? { ...st, winner: m.winner, events: [] } : st))
      setWaitingSend(false); setDeadlineAt(null)
      return
    }
    if (m.seq !== undefined && lastSeq.current >= m.seq && !m.resume) return
    lastSeq.current = m.seq ?? lastSeq.current
    setWaitingSend(false)
    setNetMsg('')
    setOppOffline(false)
    setDeadlineAt(m.left != null ? Date.now() + m.left : null)
    if (m.type === 'start') { summonSeenRef.current = {}; sessRef.current = {}; lingerRef.current = {}; setPlay(null); setState(m.state); return } // 再接続: 続きの状態にそろえる(演出は出さない)
    commit(m.state)
  }, [inbox, play, startFx]) // eslint-disable-line react-hooks/exhaustive-deps
  const lastSeq = useRef(-1)
  // 手番の残り時間の表示(秒)
  useEffect(() => {
    if (!online || deadlineAt == null) return
    const id = setInterval(() => setTick((x) => x + 1), 250)
    return () => clearInterval(id)
  }, [online, deadlineAt])
  const leftSec = online && deadlineAt != null && state && !state.winner ? Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000)) : null
  const handleTrait = (trait) => {
    const acts = traitActions(trait.id).filter((a) => a.spell == null) // 【融合】の素材にするスペル(spell つき)は、下のスペルボタンで選ぶ
    if (!acts.length) return
    if (acts.every((a) => a.target == null)) return act(acts[0]) // 対象を選ばない特性はすぐ使う
    setSelected(null)
    setMode(mode === trait.id ? null : trait.id)
  }
  useEffect(() => { setPicks([]) }, [state])
  const handleConfirm = () => {
    if (!selected || !selectableSet.includes(selected)) return
    act(mode ? { type: 'trait', trait: mode, target: selected } : { type: 'skill', target: selected })
  }
  // ドラッグで攻撃: いま動く自分のユニットから、相手のユニットへ線を引いて離すと、スキルを使う(特性の対象選びも同じ)
  const canDrag = playerTurn && !!actor && !choosing && !isAccel && !modePicking && !confirming && selectableSet.length > 0
  const [actorHidden, setActorHidden] = useState(false) // 空いている所をタップして、いま動くユニットの情報パネルを閉じた
  useEffect(() => { setActorHidden(false) }, [state && state.active])
  const dragCtx = useRef(null)
  const [aimUid, setAimUid] = useState(null) // ドラッグで合わせている相手(攻撃できない相手も含む。ヒントを出すため)
  const [dragHover, setDragHover] = useState(null) // ドラッグで重ねている相手(情報パネルに出して、予想ダメージを赤く点滅させる)
  dragCtx.current = { selectableSet, mode, act, setDragHover, setAimUid }
  // 攻撃できない相手に合わせたとき、画面の真ん中にヒントを出す(タップで選んだとき・ドラッグで重ねたとき)
  const aimTarget = state && (aimUid || selected) ? state.units.find((u) => u.uid === (aimUid || selected)) : null
  const aimHint = (() => {
    if (!playerTurn || !actor || actor.team !== ME || choosing || isAccel || mode || modePicking || !aimTarget || !aimTarget.alive || aimTarget.team === ME) return null
    if (aimTarget.isAmulet) return 'アミュレットには攻撃できません。'
    if (selectableSet.includes(aimTarget.uid)) return null
    const kws = actor.keywords || []
    const entered = !actor.hasActed && !actor.evolved && !kws.includes('dash') // 出場ターン(突進は召喚物にだけ。疾走・進化は、場のキャラにも届く)
    if (entered && !kws.includes('rush')) return '場に出たばかりのフォロワーです。'
    if (state.units.some((x) => x.alive && x.team !== actor.team && !x.isAmulet && (x.keywords || []).includes('guard'))) return '相手の場に守護を持つフォロワーがいます。' // 守護以外は攻撃できない(突進でも同じ)
    if (entered) return '場に出たばかりのフォロワーです。'
    return '攻撃できません。'
  })()
  const [hint, setHint] = useState(null)
  useEffect(() => {
    if (!aimHint) { setHint(null); return undefined }
    setHint({ text: aimHint, k: `${aimUid || selected}${aimHint}` })
    const t = setTimeout(() => setHint(null), 1000) // 1秒で消える(操作はじゃましない: pointer-events なし)
    return () => clearTimeout(t)
  }, [aimHint, aimUid, selected]) // eslint-disable-line react-hooks/exhaustive-deps
  const arrowRef = useRef(null), arrowPath = useRef(null), arrowHead = useRef(null)
  const dragSuppress = useRef(0) // ドラッグが終わった直後のクリックは、カードの選択として扱わない
  const cardAt = (x, y) => { // その位置にあるカード(上に情報パネルなどが重なっていても、その下のカードを拾う)
    for (const t of document.elementsFromPoint(x, y)) { const c = t.closest ? t.closest('[data-uid]') : null; if (c) return c }
    return null
  }
  const startDrag = (e, u) => {
    if (e.button != null && e.button !== 0) return
    const el = e.currentTarget
    const r0 = el.getBoundingClientRect()
    const ox = r0.left + r0.width / 2, oy = r0.top + r0.height / 2
    const sx = e.clientX, sy = e.clientY
    let moving = false, over = null
    const prevSel = document.body.style.userSelect; document.body.style.userSelect = 'none' // ドラッグ中に文字が選択されないように
    const clearOver = () => { if (over) { over.removeAttribute('data-dragover'); over = null } }
    const draw = (x, y, ok) => {
      const p = arrowPath.current, h = arrowHead.current, svg = arrowRef.current
      if (!p || !svg) return
      svg.style.opacity = '1'
      const dx = x - ox, dy = y - oy, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len
      const col = ok ? '#ffd23a' : '#ffffff'
      p.setAttribute('d', `M${ox} ${oy} L${x} ${y}`); p.setAttribute('stroke', col)
      h.setAttribute('d', `M${x} ${y} L${x - ux * 18 - uy * 9} ${y - uy * 18 + ux * 9} L${x - ux * 18 + uy * 9} ${y - uy * 18 - ux * 9} Z`); h.setAttribute('fill', col)
    }
    const move = (ev) => {
      if (!moving && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return
      moving = true
      const card = cardAt(ev.clientX, ev.clientY)
      const ok = !!card && dragCtx.current.selectableSet.includes(card.getAttribute('data-uid'))
      dragCtx.current.setAimUid(card ? card.getAttribute('data-uid') : null)
      if (over !== (ok ? card : null)) { clearOver(); if (ok) { over = card; card.setAttribute('data-dragover', '1') } dragCtx.current.setDragHover(ok ? card.getAttribute('data-uid') : null) }
      draw(ev.clientX, ev.clientY, ok)
    }
    const end = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end)
      if (arrowRef.current) arrowRef.current.style.opacity = '0'
      document.body.style.userSelect = prevSel
      clearOver(); dragCtx.current.setDragHover(null); dragCtx.current.setAimUid(null)
      if (!moving) return // 動かさなかった: ふつうのタップ(情報パネルを出す)
      dragSuppress.current = Date.now()
      if (ev.type === 'pointercancel') return
      const card = cardAt(ev.clientX, ev.clientY)
      const uid = card && card.getAttribute('data-uid')
      const c = dragCtx.current
      if (!uid || !c.selectableSet.includes(uid)) return
      setSelected(uid); setInspect(uid)
      c.act(c.mode ? { type: 'trait', trait: c.mode, target: uid } : { type: 'skill', target: uid })
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end)
  }
  const handleAccel = () => {
    if (!accelActs.length) return
    if (accelActs.every((a) => a.target == null)) return act(accelActs[0])
    if (selected) act({ type: 'accelerate', trait: actor.accel.id, target: selected })
  }
  // キーボードでカーソルを合わせたカードは、自動で選ぶ(確定は押さない: 対象を選ぶ場面では、Enterで決める)
  const handleFocus = (u) => {
    if (!u.alive || choosing || !document.documentElement.classList.contains('feel-kb')) return
    if (selected === u.uid && inspect === u.uid) return
    setSelected(u.uid)
    setInspect(u.uid)
  }
  const handleCard = (u) => {
    if (Date.now() - dragSuppress.current < 350) return // ドラッグの直後のクリックは無視
    if (playerTurn && choosing && selectableSet.includes(u.uid)) {
      if (pickList.includes(u.uid)) { setPicks(pickList.slice(0, pickList.indexOf(u.uid))); return } // 選んだユニットをもう一度タップ: 選びをやめる(そのあとに選んだものも、選び直し)
      const next = [...pickList, u.uid]
      if (chainAfter(next)) { setPicks(next); return } // まだ選ぶ対象が残っている: チェックをつけて、続けて選ばせる
      act(next.length === 1 ? { type: 'choose', target: u.uid } : { type: 'chooseMany', targets: next }) // 最後まで選んだ: 効果が働く
      return
    }
    if (playerTurn && selectableSet.includes(u.uid)) {
      setSelected(u.uid)
      setInspect(u.uid)
    } else if (u.team !== ME && u.alive && !choosing) {
      setSelected(u.uid) // 相手の番・再生中・スキルを使えない番でも、相手を選んでおける(選んだままターンをまたぐ)
      setInspect(u.uid)
    } else {
      setInspect(inspect === u.uid ? null : u.uid)
    }
  }

  const wrap = desktop
    ? { maxWidth: 1100, margin: '0 auto', padding: '28px 32px', minHeight: '100vh', boxSizing: 'border-box', background: C.paper, color: C.ink, fontFamily: FONT }
    : { maxWidth: 520, margin: '0 auto', padding: 12, paddingBottom: 'calc(12px + env(safe-area-inset-bottom))', minHeight: '100vh', boxSizing: 'border-box', background: C.paper, color: C.ink, fontFamily: FONT }

  // ---- 編成画面 ----
  if (!team) {
    return (
      <FormationScreen
        allChars={ALL_CHARACTERS}
        defaultIds={DEFAULT_PLAYER_IDS}
        allSpells={ALL_SPELLS.filter((sp) => !sp.token)}
        parties={partyApi ? partyApi.parties : null}
        partyIdxInit={partyApi ? partyApi.activeIdx : null}
        onSaveParty={partyApi ? partyApi.save : null}
        onPartyChange={partyApi ? partyApi.setActive : null}
        onStart={(chars, spells) => { setTeam(chars); setSpellSet(spells || []) }}
        onExit={onExit}
      />
    )
  }

  // ---- 開始前: CPUの強さを選ぶ ----
  if (flow && !state) return <div style={{ minHeight: '100vh', background: C.paper }} />
  if (!state) {
    return (
      <div style={wrap}>
        <h2 style={{ margin: '4px 0 12px', fontSize: desktop ? 28 : 22 }}>CPU対戦</h2>
        <p style={{ margin: '0 0 8px', fontSize: desktop ? 15 : 13 }}>CPUの強さを選んでください</p>
        <div style={desktop ? { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginBottom: 6 } : undefined}>
        {CPU_LEVELS.filter((l) => !l.hidden).map((l) => (
          <button
            key={l.level}
            onClick={() => setLevel(l.level)}
            style={{
              display: 'block', width: '100%', textAlign: 'left', marginBottom: 6, padding: '10px 12px', borderRadius: 8,
              fontFamily: FONT, cursor: 'pointer', color: C.ink,
              border: `2px solid ${level === l.level ? C.player : C.line}`,
              background: level === l.level ? C.soft : C.card,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 14 }}>{l.name}</div>
            <div style={{ fontSize: 12, color: C.mute }}>{l.description}</div>
          </button>
        ))}
        </div>
        <p style={{ fontSize: 12, color: C.mute, margin: '8px 0 4px' }}>編成: {team.map((c, i) => `${i + 1}.${c.name}`).join(' → ')}</p>
        <p style={{ fontSize: 12, color: C.mute, margin: '0 0 4px' }}>スペル: {spellSet.length ? spellSet.map((sp) => sp.name).join(' / ') : 'なし'}</p>
        <p style={{ fontSize: 11, color: C.mute, margin: '0 0 4px' }}>
          {cpuChars === 'real' ? 'CPUは本実装キャラ(クラスは毎回ランダム)で対戦します。' : 'CPUはテスト用の仮キャラで対戦します。'}
        </p>
        <details style={{ margin: '0 0 8px', fontSize: 12 }}>
          <summary style={{ cursor: 'pointer', color: C.mute }}>開発者設定</summary>
          <div style={{ marginTop: 6 }}>
            <div style={{ marginBottom: 4 }}>CPUが使うキャラ</div>
            {[['test', 'テストキャラ'], ['real', '本実装キャラ']].map(([v, label]) => (
              <button
                key={v}
                onClick={() => { setCpuChars(v); saveCpuCharSetting(v) }}
                style={{ ...buttonStyle(cpuChars === v, false), marginRight: 6 }}
              >
                {label}
              </button>
            ))}
          </div>
        </details>
        <p style={{ fontSize: 11, color: C.mute, margin: '0 0 12px' }}>
          {testInit ? 'テスト戦(検証用): 報酬・戦績は記録されません。' : rewardApi ? '勝利すると報酬(交易石)がもらえます。' : 'ログインして対戦すると、勝利で報酬がもらえます。'}
        </p>
        <button onClick={startBattle} style={buttonStyle(true, false)}>バトル開始</button>{' '}
        <button onClick={() => setTeam(null)} style={buttonStyle(false, false)}>編成を変える</button>{' '}
        <button onClick={onExit} style={buttonStyle(false, false)}>戻る</button>
      </div>
    )
  }

  // ---- バトル中 ----
  // 再生中は、その時点の盤面(体力・状態)と、その時点までのログを見せる
  let view = state
  if (play && state?.crests) { // まだ再生していない「クレストを置く」出来事のクレストは、丸に出さない(置いた演出と同時に出す)
    const shown = crestRev && crestRev.events === play.events ? crestRev.keys : null // もう置く演出を流したクレスト
    const later = new Set(play.events.filter((x) => x.type === 'crest' && !(shown && shown.has(`${x.team}:${x.name}`))).map((x) => `${x.team}:${x.name}`))
    if (later.size) view = { ...state, crests: { A: state.crests.A.filter((c) => !later.has(`A:${c.name}`)), B: state.crests.B.filter((c) => !later.has(`B:${c.name}`)) } }
  }
  let ev = null
  let gStart = 0
  let gEnd = 0
  if (play) {
    gStart = Math.min(play.i, play.events.length - 1)
    gEnd = groupEnd(play.events, gStart)
    ev = play.events[gEnd] // まとまった出来事は、最後の時点の盤面を見せる(体力の変化が一気に出る)
    const grpAll = play.events.slice(gStart, gEnd + 1)
    const buffTargets = new Set(grpAll.filter((x) => x.type === 'buff' || x.type === 'swap').map((x) => x.target))
    const hpTouched = new Set(grpAll.filter((x) => x.type === 'damage' || x.type === 'heal' || x.type === 'finisher').map((x) => x.target))
    const buffLate = buffTargets.size > 0 && !(buffReady && buffReady.events === play.events && buffReady.i === play.i)
    const preById = Object.fromEntries((play.prevUnits || []).map((x) => [x.uid, x]))
    let active = play.prevActive
    let lastAbility = play.prevAbility
    for (let k = 0; k <= gEnd && k < play.events.length; k++) {
      const e = play.events[k]
      if (e.type === 'turn') active = e.uid
      if (e.type === 'ability') lastAbility = { seq: k, kind: e.kind, owner: e.owner, name: e.name, desc: e.desc, team: e.team }
    }
    view = {
      ...view, // (まだ置かれていないクレストを除いたもの)
      units: state.units.filter((u) => ev.units[u.uid]).map((u) => {
        const sn = ev.units[u.uid]
        const out = { ...u, ...sn, accel: u.accel && sn.accelAV != null ? { ...u.accel, curAV: sn.accelAV } : u.accel }
        if (buffLate && buffTargets.has(u.uid)) {
          // 強化の演出の山まで、強化される前の数字を見せる(体力は、同じまとまりにダメージ・回復がないときだけ)
          const pre = gStart > 0 ? play.events[gStart - 1].units?.[u.uid] : preById[u.uid]
          if (pre) {
            for (const k of ['atk', 'def', 'spd', 'mag']) if (pre[k] !== undefined) out[k] = pre[k]
            if (!hpTouched.has(u.uid)) { if (pre.maxHp !== undefined) out.maxHp = pre.maxHp; if (pre.hp !== undefined) out.hp = pre.hp }
          }
        }
        return out
      }),
      round: ev.round ?? state.round,
      totalAV: ev.totalAV ?? state.totalAV,
      comboReset: ev.comboReset ?? state.comboReset,
      fate: ev.fate ?? state.fate,
      crests: ev.crestSlots ? Object.fromEntries(['A', 'B'].map((t) => [t, (view.crests?.[t] || []).map((c, ci) => ({ ...c, ...(ev.crestSlots[t][ci] || {}) }))])) : view.crests,
      log: state.log.slice(0, ev.logLen),
      mp: { ...state.mp, ...ev.mp }, ep: { ...state.ep, ...ev.ep }, comboCount: { ...state.comboCount, ...ev.comboCount },
      winner: null, active, lastAbility,
    }
  }
  // 再生が最後まで終わった瞬間(play.i が件数と同じ)は、「いま流す出来事」はもうない。盤面だけ最後の状態を見せる(gStart は最後の1件に丸めてあるので、ここで空にしないと、最後のまとまり(全体攻撃の最後の1体など)の演出が、新しい番号でもう一度流れてしまう)
  const groupEvs = play && play.i < play.events.length ? play.events.slice(gStart, gEnd + 1) : []
  const cutinEv = groupEvs.find((x) => x.type === 'cutin' && x.name === 'odin') // ファンファーレの登場演出(画面全体)
  if (typeof window !== 'undefined' && window.__feelGroup) window.__feelGroup(play ? play.i : -1, groupEvs) // 演出の再発チェック用(tools/fxcheck)。通常は何もしない
  const avFx = (() => { const m = {}; for (const x of groupEvs) if (x.type === 'av') m[x.target] = { dir: x.dir }; return Object.keys(m).length ? { ...m, tick: play ? play.i : 0 } : null })() // 行動順の上昇・下降: アクションバーの該当ユニットに出す
  const fxFor0 = (uid) => {
    const mine = groupEvs.filter((x) => x.target === uid) // まとまった出来事の中から、この人に起きたものを探す
    const dieEv = mine.find((x) => x.type === 'destroy' || x.type === 'vanish') // 倒れる・消える演出は、ダメージの表示と重ねる
    const ev = [...mine].reverse().find((x) => x.type !== 'destroy' && x.type !== 'vanish') || mine[mine.length - 1]
    if (!ev) return null
    if (ev.type === 'countdown') return { kind: 'countdown', text: '', amount: -(ev.amount ?? -1), delay: Math.max(0, groupEvs.filter((x) => x.type === 'countdown').findIndex((x) => x.target === uid)) * 0.14 } // カウントダウン: 青い球と白い光の筋(複数なら順にずらす)
    if (ev.type === 'finisher') return { kind: 'finisher', text: '', finAmount: ev.amount, hasMain: !!ev.hasMain } // 必殺の前半: 黒紫の球・鎌・白い雲
    if (ev.type === 'damage') {
      // スキルのダメージと、【必殺】の追加ダメージは、数字を2段に分けて1回で見せる(種類で色が変わる: 物理=白 / 魔法=青 / 確定=虹)
      const allDmg = mine.filter((x) => x.type === 'damage')
      const dmgs = allDmg.filter((x) => !x.noNum) // 必殺の破壊が働いたダメージ(noNum)は、数字を出さない
      const main = dmgs.filter((x) => x.means !== '必殺')
      const fin = dmgs.filter((x) => x.means === '必殺')
      const crit = main.some((x) => x.crit)
      const parts = []
      if (fin.length) parts.push({ text: `${fin.reduce((a, x) => a + x.amount, 0)}`, dmgType: 'finisher' }) // 必殺の数字: 「必殺」の文字は付けない(紫で分かる)
      if (main.length) parts.push({ text: `${main.reduce((a, x) => a + x.amount, 0)}${crit ? '!!' : ''}`, dmgType: main[0].dmgType || 'physical' })
      const heavy = main.filter((x) => (x.dmgType || 'physical') === 'physical').reduce((a, x) => a + x.amount, 0) >= HEAVY_DAMAGE // 【物理】500以上: 閃光と輪を大きくする(参考動画)
      const magic = main.length > 0 && fin.length === 0 && main.every((x) => x.dmgType === 'magic') // 紫の魔法の被弾演出は、魔法だけ(参考動画「魔法500以上/未満」)
      const heavyMagic = magic && main.reduce((a, x) => a + x.amount, 0) >= HEAVY_DAMAGE
      const physical = main.length > 0 && fin.length === 0 && main.every((x) => (x.dmgType || 'physical') === 'physical') // 白い円盤の被弾演出は、物理だけ(魔法・確定は従来のまま)
      return { kind: 'damage', heavy: heavy || heavyMagic, physical, magic, src: main[0]?.src, spell: main.some((x) => x.spell), spellTeam: main.find((x) => x.spell)?.spellTeam, text: parts.map((x) => x.text).join(' '), crit, parts, seq: allDmg.some((x) => x.seq), finisher: fin.length > 0 || allDmg.some((x) => x.means === '必殺'), hasMain: main.length > 0 || allDmg.some((x) => x.means !== '必殺') } // 数字を出さないときも、演出(鎌・光)は出す
    }
    if (ev.type === 'buff' || (ev.type === 'swap' && mine.some((x) => x.type === 'buff'))) { // 強化: ステータスは文字ではなくアイコンで見せる(アイコンがないステータスだけ、文字のまま)
      const bs = mine.filter((x) => x.type === 'buff')
      const sw = mine.find((x) => x.type === 'swap') // 入れ替え + 強化(「入れ替える。これは+100/+0する」など)は、強化のエフェクトを下、入れ替えのエフェクトを上に重ねて流す
      return { kind: 'buff', swap: !!sw, atk: sw?.atk, hp: sw?.hp, text: bs.map((x) => `${x.text}↑`).join(' '), buffs: bs.map((x) => ({ stat: x.stat, label: String(x.text).split(' ')[0], val: String(x.text).split(' ').slice(1).join(' ') })) }
    }
    if (ev.type === 'keyword') return { kind: 'buff', text: mine.filter((x) => x.type === 'keyword').map((x) => `【${x.label}】`).join('') + '獲得', buffs: [] } // 能力付与のエフェクトは廃止。強化のエフェクトと同じ(水色の枠・✦は出さない)
    if (ev.type === 'evolve') return { kind: 'evolve', text: '' } // 進化: 光の柱・光の輪・舞い上がる光
    if (ev.type === 'destroy') return { kind: 'destroy', text: '', grave: !!ev.grave, lw: !!ev.lw } // 破壊: 砕け散る
    if (ev.type === 'vanish') return { kind: 'vanish', text: '' } // 消滅: 青い光になって、円の中心へ収束して消える
    if (ev.type === 'heal') return { kind: 'heal', text: `+${ev.amount}` }
    if (ev.type === 'summon') return { kind: 'summon', text: '登場!' }
    if (ev.type === 'act') return { kind: 'act', text: '' } // アミュレットの【アクト】: だいだい色の光の輪と十字の光
    if (ev.type === 'merge') return { kind: 'merge', text: '', from: ev.from, mk: ev.kind } // mk: 証拠のときは、玉が飛ぶ演出は出さない(古いものは、全ユニット共通の消滅の演出で消える)
    if (ev.type === 'swap') return { kind: 'swap', text: '', atk: ev.atk, hp: ev.hp } // 攻撃力・体力の入れ替え(エンジンはこれから。イベント { type: 'swap', target } を出せば、この演出が流れる)
    if (ev.type === 'block') return { kind: 'block', text: '' }
    return null
  }
  const fxFor = (uid) => {
    const mine = groupEvs.filter((x) => x.target === uid)
    const dieEv = mine.find((x) => x.type === 'destroy' || x.type === 'vanish')
    const f = fxFor0(uid)
    if (f && f.finisher) return f // 必殺を受けた相手は、動画のとおり、白い閃光と破片で消える(ふつうの破壊の演出は重ねない)
    return dieEv ? { ...(f && f.kind !== 'destroy' && f.kind !== 'vanish' ? f : { kind: 'none', text: '' }), die: dieEv.type, grave: !!dieEv.grave, lw: !!dieEv.lw, evid: !!dieEv.evid, vfx: dieEv.fx || null, vfxFrom: dieEv.from || null } : f
  }
  // 攻撃した側・受けた側の印(まとまった出来事の全員ぶん)。全体攻撃なら、攻撃側1体と、受ける側が全員
  const attackerIds = new Set(); const targetIds = new Map()
  const abilityHit = !!play && play.i > 0 && play.events[play.i - 1].type === 'ability' // 能力のダメージ(ギルダリアの全体攻撃など)には、攻撃した側の「攻撃」の枠は出さない。緑旗の光で、だれの能力か分かるため
  for (const x of groupEvs) {
    if ((x.type === 'damage' || x.type === 'block' || x.type === 'attack') && x.src && x.target && x.src !== x.target) {
      if (!abilityHit) attackerIds.add(x.src)
      if (x.type === 'attack') continue // 攻撃の宣言の時点では、まだ当たっていない(エフェクトは、ダメージ・ガードのときの1回だけ)
      if (x.type === 'block') continue; else if (targetIds.get(x.target) !== 'guard') targetIds.set(x.target, 'target')
    }
  }
  // 必殺の前半(finisher)のあいだも、攻撃元の「攻撃」の枠は消さずに続ける(消えて、また出ると、ぴょんぴょんと何度も光って見えるため)。攻撃元は、このあとのダメージの攻撃元
  if (play && groupEvs.some((x) => x.type === 'finisher')) {
    const nx = play.events.slice(gEnd + 1).find((x) => x.type === 'damage' && x.src)
    if (nx) attackerIds.add(nx.src)
  }
  const roleFor = (uid) => (attackerIds.has(uid) ? 'attacker' : targetIds.get(uid) || null)
  const hlFor = (uid) => !!ev && ev.type === 'attack' && (ev.src === uid || ev.target === uid)
  const levelInfo = CPU_LEVELS.find((l) => l.level === level)
  // 破壊・消滅するユニットは、その演出が終わるまで盤面に残す(演出の前に消えないように)
  const dyingUids = new Set(play ? play.events.slice(gStart).filter((x) => x.type === 'destroy' || x.type === 'vanish').map((x) => x.target) : [])
  // 倒れたフォロワーは、演出のあと盤面から外す(揃え設定で、残ったユニットを数に応じて寄せるため。穴は空けない)
  const enemies = view.units.filter((u) => u.team !== ME && u.field === 'main' && (u.alive || dyingUids.has(u.uid)))
  const players = view.units.filter((u) => u.team === ME && u.field === 'main' && (u.alive || dyingUids.has(u.uid)))
  const shown = (u) => u.field === 'summon' && (u.alive || dyingUids.has(u.uid))
  const enemySummons = view.units.filter((u) => u.team !== ME && shown(u))
  const playerSummons = view.units.filter((u) => u.team === ME && shown(u))
  const summonCards = (list) => (list.length ? list.map(card) : <div aria-hidden="true" style={{ gridColumn: '1 / -1', height: `var(--ph, ${desktop ? 114 : 106}px)`, minHeight: `var(--phm, ${desktop ? 114 : 0}px)`, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, border: `1px dashed ${C.line}`, color: C.mute, fontSize: 11, opacity: 0.6 }} />) // 召喚物がいなくても場所は空けておく(画面が動かないように)
  const resultText = state.winner === ME ? '勝利!' : state.winner === 'A' || state.winner === 'B' ? '敗北…' : '引き分け'
  const inspected = inspect && inspect !== selected ? getUnit(state, inspect) : null // 選択中の相手は、操作パネルに詳しく出すので、ここでは重ねて出さない
  const modeTrait = mode ? actor.traits.find((t) => t.id === mode) : null
  const focusId = dragHover || selected // ドラッグで重ねている相手は、選んだのと同じに見せる
  const selectedUnit = focusId ? getUnit(state, focusId) : null // いつでも(相手の番でも)選んでおける
  let expectedDmg = null
  if (selectedUnit && !mode && !isAccel && skillTargets.includes(focusId)) {
    try { expectedDmg = calcDamage(actor, selectedUnit, actor.skill, { expected: true, bySkill: true }).damage } catch { expectedDmg = null }
  }

  const lossShown = selectedUnit && expectedDmg != null ? hpLossOf(selectedUnit, expectedDmg, actor.skill.type === 'true', actor.skill.type === 'magic') : 0

  const card = (u) => {
    // 軽い演出は、次の演出へ進んでも、本来の長さまで続ける(続いている間は、その演出の tick のまま = 途中から始め直さない)
    let f = fxFor(u.uid); let tk = play ? play.i : 0; let rl = roleFor(u.uid)
    const now = Date.now()
    // 召喚の演出は、ユニット1体につき1回だけ(召喚されるのは1回きり)。流れている間は同じ tick のまま、流れ終えたあとは、何があっても流し直さない
    if (f && f.kind === 'summon' && !f.die) {
      const S = summonSeenRef.current[u.uid]
      if (!S) summonSeenRef.current[u.uid] = { tick: tk, start: now }
      else { tk = S.tick; if (now - S.start > SUMMON_ONCE_MS) f = null }
    }
    // 出来事ごとの「演出の1回分」: 同じ出来事(イベントそのもの)の演出は、流れ始めた時の tick・役のまま、本来の長さのあいだ途切れず続け、そのあと流し直さない。
    // 再生位置・まとまりの切れ目がずれても、途中でいったん消えて頭から流れ直す(全体攻撃の最後の1体・複数召喚の最後の1体だけが2回流れる)ことがないようにする
    {
      const sig = play && f && f.kind !== 'none' && !f.die ? groupEvs.find((x) => x.target === u.uid) : null
      const S = sessRef.current[u.uid]
      const life = (k) => LINGER_MS[k] ?? 1200
      if (sig) {
        if (!S || S.ev !== sig) sessRef.current[u.uid] = { ev: sig, fx: f, tick: tk, role: rl, start: now, evs: play.events }
        else { tk = S.tick; rl = S.role; if (now - S.start > life(S.fx.kind)) f = null; else f = S.fx }
      } else if (!f && S && play && S.evs === play.events && u.alive && now - S.start <= life(S.fx.kind)) { f = S.fx; tk = S.tick; rl = S.role }
    }
    if (f && LINGER_MS[f.kind] && !f.die) lingerRef.current[u.uid] = { fx: f, tick: tk, role: rl, ev: play ? play.events : null, until: now + LINGER_MS[f.kind] } // 続いているあいだは、その演出の tick と役(相手/発動側)のまま = 途中から始め直さず、途中でも消えない
    else if (f) delete lingerRef.current[u.uid]
    // 別の再生(次の行動)に入ったら、前の演出は続けない(tick の番号が重なって、前の演出が流れ直すため)
    else { const L = lingerRef.current[u.uid]; if (L && L.until > now && u.alive && (!play || L.ev === play.events)) { f = L.fx; tk = L.tick; rl = L.role } else if (L) delete lingerRef.current[u.uid] }
    return (
    <UnitCard
      key={u.uid}
      unit={u}
      active={u.uid === view.active}
      fx={f}
      hl={hlFor(u.uid)}
      role={rl}
      tick={tk}
      flagTick={flagFx[u.uid] || 0}
      loss={u.uid === focusId ? lossShown : 0}
      selected={u.uid === selected}
      checked={pickList.includes(u.uid)}
      selectable={playerTurn && selectableSet.includes(u.uid)}
      lift={choosing || isAccel || !!mode}
      inspected={u.uid === inspect}
      onClick={() => handleCard(u)}
      onFocusCard={() => handleFocus(u)}
      onDragStart={canDrag && u.uid === actor.uid ? (e) => startDrag(e, u) : null}
      big={desktop}
    />
    )
  }

  // 操作パネル(スキル・特性・スペル・進化・ターン終了など)。PCは右側、スマホは画面の下に固定
  // 「レベルを選ぶ / 強さを選び直す」。下の panelInner より前に置く(あとに置くと、勝敗がついた画面で「初期化する前に使っている」エラーになる)
  const backLevel = () => { if (flow) (onBackLevel || onExit)(); else setState(null) }
  // スペル: 場の下の空いているところに出す(自分の番のとき)
  const deskReserve = desktop ? Math.min(280, (state.spells[ME].length ? SPELL_PEEK + 8 : 0) + ((state.artifacts?.[ME]?.length || 0) ? 22 + 40 * (state.artifacts?.[ME]?.length || 0) : 0)) : 0 // 下のスペル・アーティファクト欄の分(出入りで盤面が動かないよう、いつも空けておく)
  const spellsBlock = state.spells[ME].length > 0 && !state.winner && (!playing || preMode) && !cpuTurn && !choosing && !isAccel && (
    <SpellDock
      spells={state.spells[ME]}
      costOf={(sp) => spellCostOf(state, ME, sp)}
      usableOf={(sp) => spellActs.some((a) => a.spell === sp.slot && !a.enhance)}
      enhanceUsableOf={(sp) => spellActs.some((a) => a.spell === sp.slot && a.enhance)}
      onUse={(sp) => act({ type: 'spell', spell: sp.slot })}
      onEnhance={(sp) => act({ type: 'spell', spell: sp.slot, enhance: true })}
      onWiki={(sp) => setWikiSpell(sp.id)}
    />
  )
  // アーティファクト・素材(手持ち): 「場に出す」(MP)と「融合」(アーティファクトを選び → 素材を選び → 融合する)。キャラの行動は消費しない
  const handArts = state.artifacts?.[ME] || []
  const artifactBlock = handArts.length > 0 && !state.winner && !playing && !cpuTurn && !choosing && !isAccel && (() => {
    const art = handArts.find((x) => x.slot === fuseArt)
    const mats = art ? handArts.filter((x) => x !== art) : [] // 素材にできるのは、手持ちの別のアーティファクト
    const picked = mats.filter((m) => fuseMats.includes(m.slot)) // 手持ちの並び順
    const fuseAct = art && artifactActs.find((a) => a.type === 'fuse' && a.artifact === art.slot && a.materials.join() === picked.map((m) => m.slot).join())
    const into = art && picked.length ? fusionFor(art, picked, state.artifactCatalog) : null
    const chip = (on, dis) => ({ ...buttonStyle(on, dis), padding: '4px 8px', fontSize: 12, marginRight: 4, marginBottom: 4 })
    return (
      <div data-testid="artifact-block" style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 11, color: C.mute, marginBottom: 4 }}>アーティファクト({handArts.length}/9・場に出す=MP・行動は消えません)</div>
        {handArts.map((x) => {
          const canPlay = artifactActs.some((a) => a.type === 'playArtifact' && a.artifact === x.slot)
          const canFuse = (x.def.fusions || []).length > 0 && handArts.length > 1
          const why = x.def.noField ? '場に出せません' : state.mp[ME] < x.cost ? 'MP不足' : '場が満員'
          return (
            <div key={x.slot} style={{ marginBottom: 4 }}>
              <span style={{ fontSize: 13, marginRight: 6, color: C.player }}>◆{x.name}</span>
              {!x.def.noField && <button aria-label={`${x.name}を場に出す`} onClick={() => act({ type: 'playArtifact', artifact: x.slot })} disabled={!canPlay} style={{ ...buttonStyle(false, !canPlay), padding: '4px 8px', fontSize: 12, marginRight: 4 }}>
                場に出す(MP{x.cost}){!canPlay ? ` ${why}` : ''}
              </button>}
              {canFuse && (
                <button aria-label={`${x.name}を融合する`} onClick={() => { setFuseArt(fuseArt === x.slot ? null : x.slot); setFuseMats([]) }} style={{ ...buttonStyle(fuseArt === x.slot, false), padding: '4px 8px', fontSize: 12 }}>
                  {fuseArt === x.slot ? '融合をやめる' : '融合'}
                </button>
              )}
            </div>
          )
        })}
        {art && (
          <div style={{ marginTop: 4 }}>
            <div style={{ fontSize: 11, color: C.mute, marginBottom: 3 }}>{`素材にするアーティファクトを選ぶ(最大${art.def.fuse?.max ?? 3}つ。素材にしたものは無くなります)`}</div>
            {mats.map((m) => {
              const on = fuseMats.includes(m.slot)
              return <button key={m.slot} aria-pressed={on} title={m.desc} onClick={() => setFuseMats((cur) => (on ? cur.filter((k) => k !== m.slot) : cur.length < (art.def.fuse?.max ?? 3) ? [...cur, m.slot] : cur))} style={chip(on, false)}>{on ? '✓ ' : ''}{m.name}(コスト{m.cost})</button>
            })}
          </div>
        )}
        {art && (
          <div style={{ marginTop: 4 }}>
            <button
              onClick={() => { act(fuseAct); setFuseArt(null); setFuseMats([]) }}
              disabled={!fuseAct}
              style={{ ...buttonStyle(true, !fuseAct), padding: '6px 10px', fontSize: 13 }}
            >
              融合する{art.def.fuse?.cost ? `(MP${art.def.fuse.cost})` : ''}{into ? ` → ${into.name}` : ''}{!fuseAct && picked.length ? ' (この組み合わせは融合できません)' : ''}
            </button>
          </div>
        )}
      </div>
    )
  })()
  // 選択したユニットの性能メモ: 左上か右上。選んだユニットと重ならない側に出す
  // 性能メモは常に1つだけ。最後にタップしたユニット(なければ選択中のユニット)のものを出す
  const panelInner = (
    <>
        {state.winner && !playing ? (
          <div>
            <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{resultText}</div>
            {rewardMsg && <div style={{ fontSize: 13, color: C.player, marginBottom: 8 }}>{rewardMsg}</div>}
            {careerMsg && <div data-testid="career-msg" style={{ fontSize: 12, color: careerMsg.includes('できませんでした') ? C.bad : C.mute, marginBottom: 8 }}>{careerMsg}</div>}
            <button onClick={startBattle} style={buttonStyle(true, false)}>もう一度</button>{' '}
            <button onClick={backLevel} style={buttonStyle(false, false)}>{flow ? 'レベルを選ぶ' : '強さを選び直す'}</button>
          </div>
        ) : playing ? (
          <div style={{ fontSize: 13, color: C.mute }}>動きを再生中…</div>
        ) : cpuTurn ? (
          <div style={{ fontSize: 13, color: C.mute }}>{actor.name}(相手)が考えています…</div>
        ) : choosing && modePicking ? (
          <div>
            <div style={{ fontSize: 13, marginBottom: 6 }}>{state.pending.mpPick ? `【${actor.name}】` : '【モード】'}{state.pending.prompt}</div>
            <div style={state.pending.mpPick ? { display: 'flex', flexWrap: 'wrap', gap: 6 } : { display: 'flex', flexDirection: 'column', gap: 6 }}>
              {state.pending.modes.map((m, i) => (
                <button key={i} onClick={() => act({ type: 'choose', target: `mode${i}` })} style={{ ...buttonStyle(true, false), textAlign: 'left' }}>
                  {state.pending.mpPick ? `${m.name}${m.desc ? `(${m.desc})` : ''}` : `(${i + 1}) ${m.name}${m.desc ? ` — ${m.desc}` : ''}`}
                </button>
              ))}
            </div>
          </div>
        ) : choosing && confirming ? (
          <div>
            <div style={{ fontSize: 13, marginBottom: 6 }}>
              <b>{actor.name}</b> の効果: {state.pending.prompt}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => act({ type: 'choose', target: 'yes' })} style={buttonStyle(true, false)}>使う</button>
              <button onClick={() => act({ type: 'choose', target: 'no' })} style={buttonStyle(false, false)}>使わない</button>
            </div>
          </div>
        ) : choosing ? (
          <div style={desktop ? undefined : { display: 'contents' }}>
            <div style={{ fontSize: 13, marginBottom: 6 }}>
              <b>{actor.name}</b> の効果: 対象を選んでください{pickList.length ? `(${pickList.length}体選択中)` : ''}
            </div>
            <div style={{ fontSize: 12, color: C.mute }}>
              {state.pending && state.pending.effects.some((e) => e.type === 'reenter')
                ? '選んだ味方が入場し直します(次のターンの開始時にファンファーレがもう一度働き、そのターンはスキル攻撃ができません)。'
                : pickList.length
                  ? '続けて、光っている枠のキャラをタップしてください。最後まで選ぶと効果が働きます。選んだキャラ(✓)をもう一度タップすると、選びをやめられます。'
                  : '光っている枠のキャラをタップしてください。'}
            </div>
            {pickList.length > 0 && <button aria-label="戻る" onClick={() => setPicks(pickList.slice(0, -1))} style={{ ...buttonStyle(false, false), marginTop: 6, padding: '6px 10px', fontSize: 13 }}>ひとつ戻す</button>}
          </div>
        ) : isAccel ? (
          <div>
            <div style={{ fontSize: 13, marginBottom: 6 }}>
              <b>{actor.name}</b> の<AccelHead speed={actor.accel.speed} name={actor.accel.name} />の番です
            </div>
            <div style={{ fontSize: 12, color: C.mute, marginBottom: 6 }}>
              {actor.accel.desc} 実行すると本体の番を消費します。見送ると、本体の番はそのままです。
            </div>
            <div style={{ fontSize: 12, color: C.mute, marginBottom: 8 }}>
              {accelActs.length === 0
                ? 'MPが足りないなど、いまは実行できません'
                : accelActs.every((a) => a.target == null)
                  ? ''
                  : selected
                    ? `対象: ${getUnit(state, selected)?.name}`
                    : '対象をタップ(光っているキャラ)'}
            </div>
            {accelActs.length > 0 && (
              <button
                onClick={handleAccel}
                disabled={!accelActs.every((a) => a.target == null) && !selected}
                style={buttonStyle(true, !accelActs.every((a) => a.target == null) && !selected)}
              >
                実行する
              </button>
            )}{' '}
            <button onClick={() => act({ type: 'endTurn' })} style={buttonStyle(false, false)}>見送る</button>
          </div>
        ) : null}
    </>
  )
  // 自分の番の操作(特性・進化・攻撃ボタン): 自分のユニットの情報パネルの中の一番下に出す。説明文は出さない(パネルに書いてある)
  const goBtnOn = !!selected && selectableSet.includes(selected)
  const normalInner = () => (
    <>
      {actor.traits.map((t) => {
        const usable = traitActions(t.id).length > 0
        const why = t.charges != null && t.charges <= 0 ? '回数切れ' : !t.repeatable && actor.usedTraits.includes(t.id) ? '使用済み' : state.mp[ME] < t.cost ? 'MP不足' : t.condition ? '条件未達' : '対象なし'
        return (
          <div key={t.id} style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            <button data-trait-btn="1" onClick={() => handleTrait(t)} disabled={!usable} style={{ ...goldBtn(!usable), ...(mode === t.id ? { outline: '2px solid #fff', outlineOffset: 1 } : null) }}>
              {t.name}<span style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0, marginLeft: 6 }}>(MP{t.cost}{t.charges != null ? `・残り${t.charges}回` : ''}){!usable ? ` ${why}` : ''}</span>
            </button>
            {t.fusion && traitActions(t.id).filter((a) => a.spell != null).length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center', justifyContent: 'center' }}>
                {traitActions(t.id).filter((a) => a.spell != null).map((a) => (
                  <button key={a.spell} data-testid={`fusion-spell-${a.spell}`} onClick={() => act(a)} style={{ ...goldBtn(false), width: 'auto', padding: '3px 10px', fontSize: 12 }}>
                    {state.spells[ME].find((x) => x.slot === a.spell)?.name ?? 'スペル'}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
      {EXPERIMENTAL.superEvolve && actor.evolvable && !actor.evolved && (
        <button onClick={() => act({ type: 'superEvolve' })} disabled={!canSuper} style={goldBtn(!canSuper)}>
          超進化<span style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0, marginLeft: 6 }}>(SEP1){!canSuper ? ` ${(state.sep?.[ME] ?? 0) < 1 ? 'SEPなし' : state.round < 7 ? '7ラウンド目から' : ''}` : ''}</span>
        </button>
      )}
      {(actor.evolvable || actor.evolved) && (
        <button onClick={() => act({ type: 'evolve' })} disabled={!canEvolve} style={goldBtn(!canEvolve)}>
          進化<span style={{ fontSize: 11, fontWeight: 600, letterSpacing: 0, marginLeft: 6 }}>(EP1){!canEvolve ? ` ${actor.evolved ? '進化済み' : state.ep[ME] < 1 ? 'EPなし' : state.round < 5 ? '5ラウンド目から' : ''}` : ''}</span>
        </button>
      )}
      {mode && <div style={{ fontSize: 12, color: C.mute, textAlign: 'center' }}>{selected ? `対象: ${getUnit(state, selected)?.name}` : `【${modeTrait?.name}】の対象をタップ(光っているキャラ)`}</div>}
      {(mode || (skillTargets.length > 0 && selected)) && (
        <button data-testid="attack-go" onClick={handleConfirm} disabled={!goBtnOn} style={goldBtn(!goBtnOn)}>
          {mode ? `${modeTrait?.name}を使う` : '攻撃する'}
        </button>
      )}
      {mode && <button aria-label="戻る" onClick={() => { setMode(null); setSelected(null) }} style={{ ...goldBtn(false), background: 'linear-gradient(#5b6578, #3d4558)', border: '2px solid #aab3c6', fontSize: 13 }}>やめる</button>}
    </>
  )
  // 自分のユニット(いま動くユニット)の情報パネルには、特性・進化・攻撃ボタンを出す。選んだ相手の情報パネルには、攻撃ボタンだけ出す
  const showPrompt = !!(choosing || isAccel || modePicking || confirming) && !state.winner && !playing && !cpuTurn
  const infoUnit = (dragHover && getUnit(state, dragHover)) || (inspect && getUnit(state, inspect)) || selectedUnit || (desktop && playerTurn && !showPrompt && !actorHidden && actor ? actor : null) // スマホは、盤面を隠さないよう、自分のユニットをタップしたときだけ
  const supportSel = inspect && String(inspect).startsWith('support:') ? supportOf(state, inspect.split(':')[1]) : null
  const crestSel = inspect && String(inspect).startsWith('crest:') ? (state.crests[inspect.split(':')[1]] || []).find((c) => c.name === inspect.split(':').slice(2).join(':')) : null
  const rate = infoUnit && !infoUnit.isAmulet && infoUnit.alive ? actionRate(state, infoUnit) : null // 行動レート(情報パネルに出す)
  preCtx.current = { blocked: !!(intro || startFx || leaveAsk || logOpen || menuOpen || showPrompt || auto), act }
  const preBar = pre.length > 0 && !state.winner && (
    <div data-keep="1" data-testid="pre-input" style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: desktop ? 14 : 'calc(64px + env(safe-area-inset-bottom))', zIndex: 11, display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', maxWidth: '92vw' }}>
      {pre.map((it, i) => (
        <button key={it.id} type="button" aria-label={`先行入力${i + 1}を取り消す`} onClick={() => setPre((q) => q.filter((x) => x.id !== it.id))} style={{ border: '1px solid #f1e3b4', borderRadius: 999, background: 'rgba(20, 33, 59, 0.94)', color: '#fff6dc', fontSize: 12, fontWeight: 700, padding: '5px 12px', cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.5)' }}>
          先行入力 {i + 1}: {it.label} ✕
        </button>
      ))}
    </div>
  )
  const actionsHere = playerTurn && !showPrompt && infoUnit && (infoUnit.uid === actor.uid ? normalInner() : (mode || skillTargets.length > 0) && infoUnit.uid === selected ? (
    <>
      <button data-testid="attack-go" onClick={handleConfirm} disabled={!goBtnOn} style={goldBtn(!goBtnOn)}>{mode ? `${modeTrait?.name}を使う` : '攻撃する'}</button>
      {mode && <button aria-label="戻る" onClick={() => { setMode(null); setSelected(null) }} style={{ ...goldBtn(false), background: 'linear-gradient(#5b6578, #3d4558)', border: '2px solid #aab3c6', fontSize: 13 }}>やめる</button>}
    </>
  ) : null)
  const selInfo = supportSel ? (
    <SelInfoPanel uid={inspect} big={desktop}>
      <SupportInfo def={supportSel} big={desktop} />
    </SelInfoPanel>
  ) : crestSel ? (
    <SelInfoPanel uid={inspect} big={desktop}>
      <CrestInfo crest={crestSel} big={desktop} />
    </SelInfoPanel>
  ) : infoUnit && (
    <SelInfoPanel uid={infoUnit.uid} big={desktop}>
      {infoUnit.uid === focusId
        ? <TargetInfo unit={infoUnit} expected={expectedDmg} loss={lossShown} big={desktop} footer={actionsHere || null} rate={rate} />
        : <InspectBox unit={infoUnit} big={desktop} footer={actionsHere || null} rate={rate} />}
    </SelInfoPanel>
  )
  // ターン終了: 小さなボタン(PCは自分のキャラの段の右、スマホは右下)。キーボードの Space もこのボタンを押す
  const endBtn = playerTurn && canEnd && !mode && !showPrompt && (
    <button type="button" data-testid="end-turn" data-keep="1" onClick={() => act({ type: 'endTurn' })} style={{ ...buttonStyle(skillTargets.length === 0, false), whiteSpace: 'nowrap', position: 'fixed', top: '50%', transform: 'translateY(-50%)', zIndex: 12, boxShadow: '0 2px 10px rgba(0,0,0,0.5)', ...(desktop ? null : { right: 10 }) }}>ターン終了</button> // 相手と自分の場の境界線(いつも画面の縦中央)と同じ高さ。PCは右の列の中(横の位置はそのまま)、スマホは右端
  )
  // 選ぶ場面(対象・モード・使う/使わない・アクセラレート)だけ、小さな枠を下に出す(終わると消える)
  const promptCard = showPrompt && (
    <div data-keep="1" data-testid="prompt-card" className="no-sb" style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 'calc(12px + env(safe-area-inset-bottom))', zIndex: 12, width: 'min(560px, calc(100vw - 20px))', maxHeight: '40vh', overflowY: 'auto', boxSizing: 'border-box', padding: 12, borderRadius: 10, background: C.card, border: `1px solid ${C.line}`, boxShadow: '0 6px 24px rgba(0,0,0,0.55)' }}>
      {panelInner}
    </div>
  )
  // 空いている所(カード・ボタン・性能メモ・操作バー以外)をタップすると、選択と性能メモを消す
  const dismissInfo = (e) => {
    if (e.target.closest('[data-uid], button, a, input, select, label, [data-testid="sel-info"], [data-crest], [data-keep], [role="dialog"]')) return
    if (selected) setSelected(null)
    if (inspect) setInspect(null)
    if (!selected && !inspect) setActorHidden(true) // 何も選んでいないときの空きタップ: いま動くユニットの情報パネルも閉じる
  }
  const speedBar = null // スキップボタンは廃止(再生の速さは固定)
  const nameOf = (uid) => state.units.find((u) => u.uid === uid)?.name ?? ''
  const nowText = !ev ? '' : ev.type === 'damage' ? `⚔ ${nameOf(ev.src)}の${ev.means || '攻撃'}!${nameOf(ev.target)}に${ev.amount}ダメージ${ev.crit ? '(クリティカル!)' : ''}` : ev.type === 'block' ? `⚔ ${nameOf(ev.src)}の${ev.means || '攻撃'}!${nameOf(ev.target)}のバリアが防いだ(0ダメージ)` : ev.type === 'turn' ? `${ev.team === 'B' ? '相手' : 'あなた'}のターン: ${ev.name}` : ''
  // 選んで働く能力(対象を選ぶファンファーレ・特性など)の、小さな情報パネル: 名前と、能力の文
  const abilNote = (() => {
    if (!state || state.winner || playing || cpuTurn) return null
    if (choosing && state.pending) {
      const pd = state.pending
      const src = getUnit(state, pd.uid)
      if (!src) return null
      if (pd.spell) return { unit: src, title: pd.spellName || 'スペル', text: pd.prompt || '対象を選んでください' }
      const p = pd.nextPassive != null ? src.passiveObjs?.[pd.nextPassive - 1] : null
      if (p) return { unit: src, text: passiveLine(p) }
      const e0 = JSON.stringify(pd.effects?.[0] ?? null)
      const t = (src.traits || []).find((x) => JSON.stringify(x.effects || []).includes(e0))
      if (t) return { unit: src, text: isEnhance(t) ? `【${t.name}】${enhanceBody(t)}` : isActiveTrait(t) ? activeText(t) : `【特性 MP${t.cost}】${t.name}: ${t.desc ?? ''}` }
      return { unit: src, text: pd.prompt || '対象を選んでください' }
    }
    if (mode && actor && !isAccel) {
      const t = (actor.traits || []).find((x) => x.id === mode)
      if (t) return { unit: actor, text: isEnhance(t) ? `【${t.name}】${enhanceBody(t)}` : isActiveTrait(t) ? activeText(t) : `【特性 MP${t.cost}${t.repeatable ? ' 連続使用可' : ''}】${t.name}: ${t.desc ?? ''}` }
    }
    return null
  })()
  const hud = <BattleHud view={view} level={level} levelInfo={levelInfo} desktop={desktop} onMenu={() => { if (!leaveAsk) setMenuOpen(true) }} onIntro={online ? null : () => { setIntroFirst(false); setIntro(true) }} onCommentary={desktop ? null : () => setLogOpen(true)} auto={auto} onAuto={online ? null : () => setAuto((v) => !v)} stage={online ? (online.replay ? 'リプレイ' : online.ranked ? 'ランクマッチ' : 'カジュアルマッチ') : null} sub={online ? `vs ${online.opp || '相手'}${leftSec != null ? ` ・ 残り ${leftSec}秒` : ''}` : null} />
  const leave = () => { setLeaveAsk(false); if (online) { if (state && !state.winner) online.client.surrender(); online.client.leave(); onExit(); return } if (flow) onExit(); else setState(null) }
  const backTeam = () => { if (flow && onBackTeam) onBackTeam(); else setTeam(null) }
  const reasonText = { surrender: '相手が降参しました', forfeit: '相手の接続が戻らず、不戦勝になりました', disconnect: '相手の接続が戻りませんでした', timeout: '時間切れ' }
  const myWin = state.winner === ME
  const rankText = rankInfo ? `ランクポイント(BP) ${rankInfo.delta >= 0 ? '+' : ''}${rankInfo.delta}(合計 ${rankInfo.bp} BP ・ ${rankInfo.label})` : online && online.ranked && state.winner && state.winner !== 'draw' ? 'ランクポイントを計算しています…' : ''
  const onlineResultMsg = !online || !endInfo ? '' : (endInfo.reason === 'surrender' ? (myWin ? '相手が降参しました' : '降参しました') : endInfo.reason === 'forfeit' || endInfo.reason === 'disconnect' ? (myWin ? reasonText.forfeit : '接続が戻らず、負けになりました') : '') + (rankText ? `\n${rankText}` : '')
  const netBanner = online && !state.winner && (netMsg || oppOffline || (waitingSend && !playing))
    ? (netMsg || (oppOffline ? '相手の接続が切れています。戻るのを待っています…' : '送信中…'))
    : null
  // 結果画面に出す、対戦の成績(与えた・受けたダメージ、回復、ラウンド、キャラごとの与ダメージ)と、報酬・BPの行
  let resultMatch = null
  if (state.winner && !playing) { try { resultMatch = buildMatch(state, level, statsRef.current, namesRef.current) } catch (e) { console.error('結果の集計に失敗', e) } }
  if (resultMatch && ME === 'B') resultMatch = { ...resultMatch, totals: { A: resultMatch.totals.B, B: resultMatch.totals.A }, heal: { A: resultMatch.heal.B, B: resultMatch.heal.A } }
  const resultRows = []
  if (!online && rewardMsg) {
    const m = /^報酬 \+(\d+) (.+)$/.exec(rewardMsg)
    const multi = !m && /^報酬 .+×/.test(rewardMsg) // 素材が複数(「報酬 初級経験値素材 ×5 / …」)
    resultRows.push({ key: 'reward', label: '報酬', state: rewardMsg.endsWith('…') ? 'pending' : m || multi ? 'ok' : /できません|受け取れ/.test(rewardMsg) ? 'bad' : 'none', value: m ? m[2] : multi ? rewardMsg.slice(3) : rewardMsg, delta: m ? Number(m[1]) : null })
  }
  if (online && online.ranked && state.winner !== 'draw') {
    resultRows.push(rankInfo
      ? { key: 'bp', label: 'ランクポイント', state: 'ok', delta: rankInfo.delta, value: `合計 ${rankInfo.bp} BP`, sub: rankInfo.label }
      : { key: 'bp', label: 'ランクポイント', state: 'pending' })
  }
  const resultButtons = online ? [{ label: '退出', primary: true, onClick: () => { online.client.leave(); onExit() } }] : [
    { label: 'もう一度', primary: true, onClick: startBattle },
    { label: flow ? 'レベルを選ぶ' : '強さを選び直す', onClick: backLevel },
    { label: 'チームを変える', onClick: backTeam },
    { label: '退出', onClick: flow ? onExit : () => setState(null) },
  ]
  const overlays = (
    <>
      {createPortal(
        <svg ref={arrowRef} data-testid="drag-arrow" aria-hidden="true" style={{ position: 'fixed', left: 0, top: 0, width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 3000, opacity: 0, willChange: 'opacity' }}>
          <path ref={arrowPath} d="" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 9" />
          <path ref={arrowHead} d="" fill="#fff" />
          <style>{'[data-dragover="1"]{outline:3px solid #ffd23a;outline-offset:2px}'}</style>
        </svg>, document.body)}
      {netBanner && <div data-testid="pvp-net" style={{ position: 'fixed', top: 8, left: '50%', transform: 'translateX(-50%)', zIndex: 200, padding: '6px 14px', borderRadius: 999, background: 'rgba(20,20,28,.88)', color: '#fff', fontSize: 13, pointerEvents: 'none' }}>{netBanner}</div>}
      {!online && intro && <StageIntro level={level} levelInfo={levelInfo} cpuChars={cpuChars} first={introFirst} onClose={() => { setIntro(false); setIntroFirst(false); if (introFirst && !startShownRef.current) { startShownRef.current = true; setStartFx(true) } }} />}
      {play && groupEvs.some((x) => x.type === 'evolveReady') && <EvolveReadyFx key={`er-${play.i}`} />}
      {startFx && state && <BattleStart round={state.round} onDone={endStartFx} />}
      {online && rtt != null && <div data-testid="rtt" aria-hidden="true" style={{ position: 'fixed', top: 3, right: 6, zIndex: 9400, fontSize: 10, lineHeight: 1.3, padding: '0 5px', borderRadius: 4, background: 'rgba(0,0,0,0.45)', color: rtt < 120 ? '#8fe3b0' : rtt < 300 ? '#ffd24a' : '#ff8080', pointerEvents: 'none' }}>通信 {rtt}ms</div>}
      {dptMode && !online && <DptLive stats={statsRef.current} round={state ? state.round : 0} onReset={() => { statsRef.current = newStats(); setHist((h) => h) ; setDptReset((n) => n + 1) }} />}
      {testInit && !online && <button type="button" data-testid="ghost-mode" onClick={() => setGhostMode(GHOST_NEXT[ghostMode] || 'none')} style={{ position: 'fixed', top: 3, right: 4, zIndex: 9500, background: ghostMode === 'none' ? 'rgba(0,0,0,0.75)' : 'rgba(120,70,200,0.9)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', padding: '1px 6px', borderRadius: 6, fontSize: 9, lineHeight: 1.3, opacity: 0.85, cursor: 'pointer' }}>ゴースト:{GHOST_LABEL[ghostMode] || 'なし'}</button>}
      {testInit && probe && <div data-testid="fx-probe" style={{ position: 'fixed', top: 6, left: '50%', transform: 'translateX(-50%)', zIndex: 9500, background: 'rgba(0,0,0,0.8)', color: '#9ff', padding: '3px 10px', borderRadius: 6, fontSize: 12, pointerEvents: 'none' }}>{probe}</div>}
      {logOpen && <CommentaryOverlay units={view.units} active={view.active} round={view.round} log={view.log} ab={hist.ab} dead={hist.dead} events={hist.ev} onClose={() => setLogOpen(false)} />}
      {menuOpen && !settingsOpen && (
        <BattleMenu
          online={!!online}
          mode={online ? (online.replay ? 'リプレイ' : online.ranked ? 'ランクマッチ' : 'カジュアルマッチ') : `CPU戦 Lv.${level ?? ''}`}
          me={{ name: '自分', units: players.map((u) => u.name) }}
          foe={{ name: online ? (online.opp || '相手') : (levelInfo?.name && !/^Lv\.\d+$/.test(levelInfo.name) ? levelInfo.name : `CPU Lv.${level ?? ''}`), units: enemies.map((u) => u.name) }}
          onResume={() => setMenuOpen(false)}
          onRetire={() => { setMenuOpen(false); setLeaveAsk(true) }}
          onSettings={settingsView ? () => setSettingsOpen(true) : null}
        />
      )}
      {settingsOpen && settingsView && createPortal(<div style={{ position: 'fixed', inset: 0, zIndex: 3100 }}>{settingsView(() => setSettingsOpen(false))}</div>, document.body)}
      {abilNote && <AbilityNote unit={abilNote.unit} title={abilNote.title} text={abilNote.text} big={desktop} />}
      {leaveAsk && <ExitConfirm onCancel={() => setLeaveAsk(false)} onExit={leave} online={!!online && !online.replay} />}
      {state.winner && !playing && resultShown && !intro && <ResultBanner winner={state.winner} message={online ? onlineResultMsg : ''} buttons={resultButtons} onDismiss={() => setResultShown(false)} match={resultMatch} me={ME} rows={resultRows} career={online ? '' : careerMsg} />}
      {state.winner && !playing && !resultShown && !intro && !menuOpen && !leaveAsk && <ResultReopen onClick={() => setResultShown(true)} />}
    </>
  )
  const errBox = cpuError && <div style={{ marginTop: 6, padding: 6, borderRadius: 6, background: C.dangerBg, color: C.hpLow, fontSize: 12 }}>{cpuError}</div>

  // ---- PC: 画面全体を使う(左=盤面、右=詳細・ログ・操作) ----
  const wikiOverlay = wikiSpell && (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60, overflowY: 'auto', background: '#050506' }} data-testid="bt-wiki">
      <WikiScreen focus={{ id: wikiSpell, spell: true }} onExit={() => setWikiSpell(null)} />
    </div>
  )
  if (desktop) {
    return (
      <div onClick={dismissInfo} style={{ height: '100vh', display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 24px 16px', background: C.paper, color: C.ink, fontFamily: FONT, boxSizing: 'border-box', overflow: 'hidden' }}>
        <SideLog items={sideLog} big onGone={dropSideLog} />
        {wikiOverlay}
        {hud}
        {overlays}
        {speedBar}
        {errBox}
        <ActionBar state={view} big avFx={avFx} />
        {selInfo}<AwakenFx state={view} /><AimHint hint={hint} /><BattleStartFx />{cutinEv && <OdinCutin key={`ci-${play.i}`} srcUid={cutinEv.src} />}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, position: 'relative' }}>
          <div className="no-sb" style={{ flex: 1, paddingBottom: deskReserve, minHeight: 0, overflowY: 'hidden', /* PC表示は、スクロールさせない(演出が3Dのカードからずれないように) */ display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', gap: 8, width: '100%', maxWidth: 1500, margin: '0 auto', boxSizing: 'border-box' }}>
            
            <div aria-hidden="true" style={{ flex: 'none', height: Math.max(0, deskTop) }} />
            <div ref={deskRef} data-testid="desk-board" style={{ marginTop: Math.min(0, deskTop), position: 'relative', isolation: 'isolate', display: 'grid', gridTemplateColumns: `minmax(146px, 1fr) minmax(0, 1040px) minmax(146px, 1fr)`, columnGap: 12, rowGap: 8, alignItems: 'stretch' }}>
              <Board3DLayer counts={[enemies.length, enemySummons.length, playerSummons.length, players.length]} />
              {/* 左: ポーズ・バトルログ / 自分のクレスト・クラス能力・情報(左下) */}
              <div style={{ gridColumn: 1, gridRow: '2 / 4', alignSelf: 'center', justifySelf: 'end' }}><RailButton label="バトルログ" testid="rail-log" onClick={() => setLogOpen(true)}><LogGlyph /></RailButton></div>
              <div style={{ gridColumn: 1, gridRow: 4, position: 'relative' }}><div style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}><SideInfo state={view} team={ME} flagFx={flagFx} onPick={pickCrest} /></div></div>{/* 自分の側: 下の端を、自分のキャラの段の下に合わせる(丸とドクロ枠の高さで、段を押し広げない=画面の下に切れない) */}
              {/* 中: 相手 → 相手の召喚物 → 自分の召喚物 → 自分 */}
              <div data-row3d="0" style={{ gridColumn: 2, gridRow: 1 }}><Row big color={C.enemy} align={alignOpp} n={enemies.length}>{enemies.map(card)}</Row></div>
              <div data-row3d="1" style={{ gridColumn: 2, gridRow: 2 }}><Row big color={C.enemy} align={alignOpp} n={enemySummons.length}>{summonCards(enemySummons)}</Row></div>
              <div data-row3d="2" style={{ gridColumn: 2, gridRow: 3, marginTop: 4 }}><Row big color={C.player} align={alignMe} n={playerSummons.length}>{summonCards(playerSummons)}</Row></div>
              <div data-row3d="3" style={{ gridColumn: 2, gridRow: 4 }}><Row big color={C.player} align={alignMe} n={players.length}>{players.map(card)}</Row></div>
              {/* 右: 相手のクレスト・クラス能力・情報(右上) / MP */}
              <div style={{ gridColumn: 3, gridRow: 1, alignSelf: 'start' }}><SideInfo state={view} team={OPP()} flagFx={flagFx} onPick={pickCrest} /></div>
              <div style={{ gridColumn: 3, gridRow: '2 / 4', alignSelf: 'center', justifySelf: 'start', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
                <SupportCard state={view} team={OPP()} />
                <MpOval state={view} team={OPP()} />
                <div style={{ height: 40, minWidth: 96 }}>{endBtn}</div>
                <MpOval state={view} team={ME} onExtra={playerTurn && !view.pending ? () => act({ type: legal.some((a) => a.type === 'cancelExtraMp') ? 'cancelExtraMp' : 'extraMp' }) : null} canExtra={legal.some((a) => a.type === 'extraMp' || a.type === 'cancelExtraMp')} canceling={legal.some((a) => a.type === 'cancelExtraMp')} />
                <SupportCard state={view} team={ME} onPick={pickCrest} inspected={inspect === `support:${ME}`} />
              </div>
            </div>
            <div aria-hidden="true" style={{ flex: '1 1 0', minHeight: 0 }} />
          </div>
          {(spellsBlock || artifactBlock) && (
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
              <div data-keep="1" style={{ width: 'min(1040px, 100%)', pointerEvents: 'auto' }}>{spellsBlock}{artifactBlock}</div>
            </div>
          )}
          {promptCard}
          {preBar}
        </div>
      </div>
    )
  }

  // ---- スマホ: 1列。上に行動バーを固定、下に操作パネルを固定して、盤面をスクロールで見る ----
  return (
    <div style={{ ...wrap, display: 'flex', flexDirection: 'column', minHeight: '100dvh' }} onClick={dismissInfo}>{/* 内容が短くても、操作パネルを画面の下に付ける(下に黒い余白が出ないように) */}
      {selInfo}<AwakenFx state={view} /><AimHint hint={hint} />{cutinEv && <OdinCutin key={`ci-${play.i}`} srcUid={cutinEv.src} />}
      <SideLog items={sideLog} onGone={dropSideLog} />
      <div ref={headRef} style={{ position: 'sticky', top: 0, zIndex: 9, background: C.paper, margin: '-12px -12px 0', padding: '8px 12px 2px', borderBottom: `1px solid ${C.line}` }}>
        {hud}
        {overlays}
        <ActionBar state={view} avFx={avFx} />
      </div>

      {speedBar}
      {errBox}

      <div style={{ flex: 'none', overflowX: 'clip' }}>{/* 端のユニットの演出が、画面の横幅をはみ出して、スマホで盤面がずれる(ページが広がる)のを防ぐ。縦は、はみ出してよい */}
        <div ref={boardRef} className="fit-board">
      <Row extra={<><TeamStatus state={view} team={OPP()} inline flagFx={flagFx} onPick={pickCrest} /><SupportCard state={view} team={OPP()} /></>} title="相手" color={C.enemy} align={alignOpp} n={enemies.length}>{enemies.map(card)}</Row>
      <Row tight title="相手の召喚場" color={C.enemy} align={alignOpp} n={enemySummons.length}>{summonCards(enemySummons)}</Row>

      <Row tight title="自分の召喚場" color={C.player} align={alignMe} n={playerSummons.length}>{summonCards(playerSummons)}</Row>
      <Row extra={<><TeamStatus state={view} team={ME} inline flagFx={flagFx} onPick={pickCrest} /><ExtraMpButton state={view} team={ME} onExtra={playerTurn && !view.pending ? () => act({ type: legal.some((a) => a.type === 'cancelExtraMp') ? 'cancelExtraMp' : 'extraMp' }) : null} canExtra={legal.some((a) => a.type === 'extraMp' || a.type === 'cancelExtraMp')} canceling={legal.some((a) => a.type === 'cancelExtraMp')} /><SupportCard state={view} team={ME} onPick={pickCrest} inspected={inspect === `support:${ME}`} /></>} title="自分" color={C.player} align={alignMe} n={players.length}>{players.map(card)}</Row>
      {spellsBlock && <div aria-hidden="false" style={{ height: SPELL_PEEK + 8 }} />}{/* 画面の下に固定する札のぶんの余白 */}
      {artifactBlock && <div style={{ marginTop: 8 }}>{artifactBlock}</div>}
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 10 }} />
      {spellsBlock && <div style={{ position: 'fixed', left: 0, right: 128, bottom: 0, zIndex: 12, pointerEvents: 'none' }}>{spellsBlock}</div>}
      {wikiOverlay}
      {promptCard}
      {preBar}
      {endBtn}
    </div>
  )
}
