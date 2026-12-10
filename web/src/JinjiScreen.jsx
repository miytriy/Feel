import { useEffect, useMemo, useRef, useState } from 'react'
import { useIsDesktop, C, FONT, DISPLAY, useRemembered } from './ui.js'
import { ALL_CHARACTERS } from './battle/characters/index.js'
import { CLASS_ORDER } from './battle/characters/validate.js'
import { KEYWORDS, TRIGGER_LABELS, passiveLabel as stockLabel, RELICS, DMG_NUM_RE, scaleDamageDesc } from './battle/engine.js'
import Tip from './Tip.jsx'
import { ROLE_TAGS } from './battle/characters/tags.js'
import { useRelicInv, equippedOf, ownerMap, equipRelic, forgeRelic, deleteRelic, RELICS_USABLE } from './relicInv.js'
import { capOf, maxLevel, promoCost, promoCredit, MAX_PROMO, START_LEVEL, MAX_SKILL_LV, skillCap, skillCost, skillRate, cumExp, EXP_ITEMS, CRAFT_RATE } from './growth.js'
import { itemName } from './farm.js'
import { LevelBar, PromoInfo, GrowthScreen, levelFrac, CSS as GROWTH_CSS } from './JinjiGrowth.jsx'
import { RELIC_PARTS, PART_IDS, RELIC_RARITIES, RELIC_STATS, relicLines, relicTotals, statText, applyRelics } from './battle/relicRules.js'
import { ENHANCE_STEP } from './enhance.js'
import { unlockLevel } from './unlock.js'
import { grownStats } from './growthStore.js'
import { RARITY, fold, collectRelated } from './CodexScreen.jsx'
import { Emblem, hash } from './emblem.jsx'
import { artOf, useArtStatus } from './charArt.jsx'
import { useHotkey } from './keys.js'
import { IconClose, IconAgents, StatIcon, AccelHead } from './icons.jsx'
import { classElf, classRoyal, classNeutral, classWitch, classNemesis, classBishop, classNightmare, classDragon } from './classIcons.js'

// 人事(所持キャラクター)。参考: エンドフィールドの「オペレーター」画面
//   左: 持っているキャラの丸い顔の縦の列(選ぶと黄色の印) / まん中: キャラ / 右: 黄色い斜めの面に、所持数・レアリティ・遺物
//   右端の縦のタブ(4つ)で、見る内容を切り替える: 一覧(能力値とスキル) / パッシブ / 特性・遺物 / 関連
//   開くとき・閉じるときは、四角いブロックが散らばって切り替わる。キャラを変えると、絵がノイズのように入れ替わる
//   PC: 2560×1440 以上(横長) / スマホ: 1440×2560 以上(縦長) の舞台を、画面いっぱいに拡大・縮小して出す
//
// props: ownedMap = { キャラid: 持っている数 }(持っているキャラだけを出す) / onExit = 閉じたあとに呼ぶ

const LAYOUT = { d: { W: 2560, H: 1440 }, p: { W: 1440, H: 2560 } } // これより画面が細長いときは、舞台を横(縦)に広げる(左右・上下に隙間ができない)

const STAT_LABEL = { hp: 'HP', atk: '攻撃力', def: '防御力', spd: '速度', mag: '魔力', critRate: 'クリティカルレート', critDmg: 'クリティカルダメージ', dmgResist: '耐性値' }
const STAT_DEFAULT = { critRate: 5, critDmg: 50 }
const DMG_TYPE = { physical: '物理', magic: '魔法', true: '確定' }
const PIPS = { legend: 4, gold: 3, silver: 2, bronze: 1 }
// クラスの絵(名前の左の四角)。絵のないクラスは、頭文字を出す
const CLASS_ICON = { 'エルフ': classElf, 'ロイヤル': classRoyal, 'ニュートラル': classNeutral, 'ウィッチ': classWitch, 'ネメシス': classNemesis, 'ビショップ': classBishop, 'ナイトメア': classNightmare, 'ドラゴン': classDragon }

const TABS = [
  { k: 'ov', label: '一覧', glyph: '≡' },
  { k: 'tl', label: '天賦', glyph: '✧' },
  { k: 'eq', label: '装備', glyph: '◆' },
  { k: 'pt', label: '潜在', glyph: '✦' },
]

const passiveLabel = (p) => (typeof p === 'string' ? (KEYWORDS[p]?.label || (/^stealth_(\d+)$/.test(p) ? `潜伏_${p.split('_')[1]}` : p)) : p.name)
const passiveDesc = (p) => {
  if (typeof p !== 'string') return p.desc || ''
  const m = /^stealth_(\d+)$/.exec(p)
  if (m) return `${m[1]}ターンごとに【潜伏】が戻る。${KEYWORDS.stealth.desc}`
  return KEYWORDS[p]?.desc || ''
}
const triggerLabel = (p) => (typeof p === 'object' && p.trigger ? stockLabel(p) : 'キーワード')

// クラスごとの色(クラス名から決まる。ニュートラルは灰色)
const CLASS_COLOR = { 'エルフ': '#439159', 'ロイヤル': '#797b1b', 'ニュートラル': '#858585', 'ウィッチ': '#535fa3', 'ネメシス': '#5bcce3', 'ビショップ': '#b0a98d', 'ナイトメア': '#8d1e41', 'ドラゴン': '#a05a12', 'クロノス': '#c9a227' } // クラスの絵の色
const tone = (c) => (!c || !c.class ? '#858585' : CLASS_COLOR[c.class] || `hsl(${hash(c.class) % 360} 62% 54%)`)
const rarityColor = (c) => RARITY[c.rarity]?.color || '#cbd5e1'
// レジェンドの枠は、虹色(カードの枠の、光る虹色に合わせる)。それ以外は、レアリティの色の1色
const RAINBOW = 'linear-gradient(135deg, #c9a6ff 0%, #8fb4ff 20%, #7fe3ff 40%, #86f0d6 56%, #ff9fe0 78%, #c9a6ff 100%)'
const rarityBg = (c) => (c.rarity === 'legend' ? RAINBOW : `linear-gradient(${rarityColor(c)}, ${rarityColor(c)})`)

const CSS = `
.jp { position: fixed; inset: 0; z-index: 20; overflow: hidden; color: #1d1d20; font-family: ${FONT}; background: linear-gradient(180deg, #cfcfd2 0%, #ececee 38%, #d6d6d9 70%, #b4b4ba 100%); animation: jp-fade 0.25s ease-out backwards; user-select: none; -webkit-user-select: none; }
.jp button { font-family: ${FONT}; }
@keyframes jp-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes jp-fadeout { from { opacity: 1; } to { opacity: 0; } }
@keyframes jp-left { from { opacity: 0; transform: translateX(-70px); } to { opacity: 1; transform: none; } }
@keyframes jp-left-out { to { opacity: 0; transform: translateX(-70px); } }
@keyframes jp-right { from { opacity: 0; transform: translateX(110px); } to { opacity: 1; transform: none; } }
@keyframes jp-right-out { to { opacity: 0; transform: translateX(110px); } }
@keyframes jp-down { from { opacity: 0; transform: translateY(-36px); } to { opacity: 1; transform: none; } }
@keyframes jp-down-out { to { opacity: 0; transform: translateY(-36px); } }
@keyframes jp-up-out { to { opacity: 0; transform: translateY(36px); } }
@keyframes jp-up { from { opacity: 0; transform: translateY(36px); } to { opacity: 1; transform: none; } }
@keyframes jp-sweep { from { transform: translateX(-30%) skewX(-24deg); opacity: 0.95; } to { transform: translateX(260%) skewX(-24deg); opacity: 0; } }
@keyframes jp-glitch {
  0% { opacity: 0; clip-path: inset(0 -60% 100% -60%); transform: translateX(8px); }
  35% { opacity: 1; clip-path: inset(0 -60% 45% -60%); transform: translateX(-3px); }
  70% { clip-path: inset(0 -60% 10% -60%); transform: translateX(1px); }
  100% { opacity: 1; clip-path: inset(-120px -60% -120px -60%); transform: none; }
}
@keyframes jp-glitch-out { 0% { opacity: 1; clip-path: inset(-120px -60% -120px -60%); } 100% { opacity: 0; clip-path: inset(0 -60% 100% -60%); transform: translateX(-6px); } }
@keyframes jp-tile-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes jp-tile-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes jp-text { from { opacity: 0; transform: translateX(-22px); } to { opacity: 1; transform: none; } }

.jp-stage { position: absolute; left: 50%; top: 50%; transform-origin: center center; overflow: hidden; }
.jp-bg { position: absolute; inset: 0; pointer-events: none; background:
  repeating-linear-gradient(90deg, rgba(0,0,0,0.035) 0 2px, transparent 2px 120px); }
.jp-bg::after { content: ''; position: absolute; left: -10%; right: -10%; bottom: 0; height: 28%; background: linear-gradient(180deg, transparent, rgba(0,0,0,0.22)); }
.jp-dark { position: absolute; inset: 0; pointer-events: none; opacity: 0; background: radial-gradient(ellipse at 55% 40%, #4a4a50 0%, #1c1c20 55%, #0a0a0c 100%); transition: opacity 0.55s ease; }
.jp.dk .jp-dark { opacity: 1; }
.jp-sweepbar { position: absolute; top: -10%; bottom: -10%; left: 0; width: 220px; background: ${C.player}; pointer-events: none; z-index: 14; animation: jp-sweep 0.55s cubic-bezier(0.5, 0, 0.3, 1) forwards; }
.jp-sweepbar.b { width: 60px; margin-left: 260px; opacity: 0.8; }

/* 上: 場所の表示と、閉じる */
.jp-top { position: absolute; left: 0; right: 0; top: 0; z-index: 12; display: flex; align-items: center; gap: 18px; padding: 36px 56px 0 56px; pointer-events: none; animation: jp-down 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s backwards; }
.jp-crumb { display: flex; align-items: center; gap: 14px; font-family: ${DISPLAY}; font-weight: 600; font-size: 34px; letter-spacing: 0.06em; color: #3a3a3f; }
.jp-crumb svg { font-size: 54px; color: #1d1d20; }
.jp-crumb small { font-size: 22px; color: #77777e; margin-left: 6px; }
.jp.dk .jp-crumb { color: #e8e8ea; } .jp.dk .jp-crumb svg { color: #e8e8ea; }
.jp-pill { pointer-events: auto; margin-left: auto; display: inline-flex; align-items: center; gap: 12px; height: 62px; padding: 0 26px 0 16px; border: 0; border-radius: 31px; background: #3a3a3f; color: #f1f1f2; font-size: 26px; font-weight: 600; cursor: pointer; min-height: 0; transition: background 0.15s; }
.jp-pill:hover, .jp-pill:focus-visible { background: #55555c; outline: none; }
.jp-x { pointer-events: auto; width: 84px; height: 84px; padding: 0; min-height: 0; border: 0; border-radius: 50%; background: #f2f2f3; color: #1c1c1f; font-size: 48px; display: grid; place-items: center; cursor: pointer; box-shadow: 0 2px 10px rgba(0,0,0,0.25); transition: background 0.15s, transform 0.15s; }
.jp-x:hover, .jp-x:focus-visible { background: ${C.player}; transform: rotate(90deg); outline: none; }

/* 左: キャラの列 */
.jp-list { position: absolute; left: 0; right: 0; top: 130px; height: 150px; z-index: 11; display: flex; flex-direction: row; overflow-x: auto; overflow-y: hidden; padding: 0 56px; background: rgba(0,0,0,0.1); animation: jp-left 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) 0.15s backwards; }
.jp-av { position: relative; display: block; flex: none; width: 140px; height: 150px; padding: 0; min-height: 0; border: 0; background: none; cursor: pointer; animation: jp-down 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; animation-delay: calc(0.25s + var(--i) * 45ms); }
.jp-av .ring { position: absolute; left: 20px; top: 22px; width: 100px; height: 100px; border-radius: 50%; overflow: hidden; border: 4px solid transparent; background: linear-gradient(160deg, color-mix(in srgb, var(--tc) 60%, #fff), var(--tc) 55%, #1a1a20) padding-box, var(--rbg) border-box; box-shadow: 0 6px 14px rgba(0,0,0,0.35); transition: transform 0.15s, box-shadow 0.15s; }
.jp-av .ring svg { position: absolute; left: 50%; top: 50%; width: 76%; transform: translate(-50%, -50%); mix-blend-mode: multiply; opacity: 0.9; }
.jp-av .tag { position: absolute; left: 8px; top: 16px; min-width: 30px; height: 30px; padding: 0 6px; border-radius: 6px; background: #3b7fe0; color: #fff; font-size: 16px; font-weight: 700; display: grid; place-items: center; z-index: 2; box-shadow: 0 2px 6px rgba(0,0,0,0.3); }
.jp-av:hover .ring, .jp-av:focus-visible .ring { transform: scale(1.06); outline: none; }
.jp-av.on::before { content: ''; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(255,230,0,0.55), transparent 80%); }
.jp-av.on::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 7px; background: ${C.player}; }
.jp-av.on .ring { box-shadow: 0 0 22px rgba(255,230,0,0.8); }
.jp-none { position: absolute; left: 260px; top: 400px; font-size: 40px; font-weight: 700; color: #55555c; line-height: 1.6; }

/* 左下: 道具 */
.jp-tools { position: absolute; left: 0; bottom: 0; z-index: 12; display: flex; align-items: center; gap: 14px; padding: 0 0 52px 56px; animation: jp-up 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) 0.3s backwards; }
.jp-tool { width: 84px; height: 84px; padding: 0; min-height: 0; border: 0; background: rgba(0,0,0,0.5); color: #fff; font-size: 40px; display: grid; place-items: center; cursor: pointer; clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%); transition: background 0.15s; }
.jp-tool:hover, .jp-tool:focus-visible, .jp-tool.on { background: ${C.player}; color: #111; outline: none; }
.jp-pct { height: 62px; padding: 0 22px; display: flex; align-items: center; gap: 10px; border-radius: 31px; background: rgba(0,0,0,0.45); color: #fff; font-family: ${DISPLAY}; font-weight: 700; font-size: 26px; }
.jp-search { height: 84px; width: 380px; padding: 0 20px; border: 0; background: #f2f2f3; color: #111; font-size: 28px; outline: none; }

/* まん中: キャラ */
.jp-fig { position: absolute; z-index: 3; pointer-events: none; transition: left 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), top 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1); }
.jp-fig-in { position: absolute; inset: 0; animation: jp-glitch 0.45s ease-out backwards; }
.jp-fig-in.out { animation: jp-glitch-out 0.16s ease-in forwards; }
.jp-fig .plate { position: absolute; inset: 0; clip-path: polygon(14% 0, 100% 0, 86% 100%, 0 100%); background: linear-gradient(170deg, color-mix(in srgb, var(--tc) 55%, #fff) 0%, var(--tc) 40%, #15151b 100%); filter: drop-shadow(0 30px 34px rgba(0,0,0,0.55)); }
.jp-fig .plate.leg { background: var(--rbg); }
.jp-fig .plate.leg::before { content: ''; position: absolute; inset: 0; clip-path: polygon(calc(14% + 9px) 9px, calc(100% - 9px) 9px, calc(86% - 9px) calc(100% - 9px), 9px calc(100% - 9px)); background: linear-gradient(170deg, color-mix(in srgb, var(--tc) 55%, #fff) 0%, var(--tc) 40%, #15151b 100%); }
.jp-fig .plate img.art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
.jp-fig .plate.leg img.art { clip-path: polygon(calc(14% + 9px) 9px, calc(100% - 9px) 9px, calc(86% - 9px) calc(100% - 9px), 9px calc(100% - 9px)); }
.jp-fig .plate.has-art::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, transparent 60%, color-mix(in srgb, var(--tc) 50%, #000) 100%); opacity: 0.75; pointer-events: none; }
.jp-fig .plate.leg.has-art::after { clip-path: polygon(calc(14% + 9px) 9px, calc(100% - 9px) 9px, calc(86% - 9px) calc(100% - 9px), 9px calc(100% - 9px)); }
.jp-fig .plate.has-art i { z-index: 2; }
.jp-av .ring img.art, .jp-rc .pl img.art, .jp-gcard .pl img.art { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
.jp-fig .plate svg { position: absolute; left: 50%; top: 9%; width: 66%; transform: translateX(-50%); mix-blend-mode: multiply; opacity: 0.92; }
.jp-fig .plate i { position: absolute; left: 0; right: 0; bottom: 0; height: 10px; background: var(--rbg); }
.jp-fig .slab { position: absolute; width: 36px; height: 62%; background: var(--tc); opacity: 0.55; transform: skewX(-18deg); filter: blur(1px); }
.jp-fig .slab.a { left: -9%; top: 24%; } .jp-fig .slab.b { right: -12%; top: 10%; height: 70%; opacity: 0.4; } .jp-fig .slab.c { right: 6%; top: 50%; height: 40%; opacity: 0.3; width: 22px; }
.jp-fig .floor { position: absolute; left: -34%; right: -20%; bottom: -74px; height: 148px; border-radius: 50%; background: rgba(255,255,255,0.5); } /* 板の底辺の中心(43%)を中心に、上半分は板のうしろに隠れる */
.jp-fig .floor::before { content: ''; position: absolute; left: 14%; right: 14%; top: 22%; bottom: 22%; border-radius: 50%; background: radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.3) 50%, rgba(0,0,0,0) 72%); filter: blur(5px); } /* 底影 */
.jp-fig .floor::after { content: ''; position: absolute; inset: 14% 6%; border-radius: 50%; border: 3px solid rgba(255,255,255,0.75); } /* 輪 */
.jp.dk .jp-fig .floor { background: rgba(255,255,255,0.12); }
.jp.dk .jp-fig .floor::after { border-color: rgba(255,255,255,0.35); }

/* 左の情報(一覧タブ) */
.jp-info { position: absolute; z-index: 6; width: 560px; animation: jp-left 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s backwards; }
.jp-info.sw { animation: jp-text 0.16s ease-out backwards; } /* キャラを切り替えたとき: 待たずにすぐ出す(空白を見せない) */
.jp-info.gone { animation: jp-left-out 0.22s ease-in forwards; pointer-events: none; }
.jp-info .row1 { display: flex; align-items: center; gap: 16px; }
.jp-cls { flex: none; width: 80px; height: 80px; display: grid; place-items: center; background: #34343a; color: #fff; font-size: 38px; font-weight: 700; border-left: 6px solid var(--tc); }
.jp-cls img { width: 54px; height: 54px; object-fit: contain; pointer-events: none; }
.jp-nm { min-width: 0; }
.jp-nm b { display: block; font-size: 48px; line-height: 1.1; font-weight: 700; color: #1d1d20; overflow-wrap: anywhere; }
.jp-pips { display: flex; gap: 6px; margin-top: 8px; color: var(--rc); font-size: 26px; }
.jp-pips i { font-style: normal; opacity: 0.25; color: #333; } .jp-pips i.on { opacity: 1; background: var(--rbg); -webkit-background-clip: text; background-clip: text; color: transparent; -webkit-text-stroke: 1.5px rgba(0,0,0,0.55); }
.jp-ft { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 0; }
.jp-ft span { padding: 2px 14px; border: 2px solid rgba(0,0,0,0.55); color: #2a2a2e; font-size: 20px; font-weight: 700; line-height: 1.4; background: rgba(255,255,255,0.55); }
.jp-ft span.role { background: #1d1d20; border-color: #1d1d20; color: #ffe600; }
.jp.dk .jp-ft span { border-color: rgba(255,255,255,0.6); color: #f1f1f2; background: rgba(0,0,0,0.3); }
.jp.dk .jp-ft span.role { background: #ffe600; border-color: #ffe600; color: #1d1d20; }
.jp.p .jp-ft { position: absolute; left: 0; top: -895px; margin: 0; width: 1000px; } /* スマホ: ほかの帯と同じく、名前のすぐ下へ */
.jp.p .jp-ft span { font-size: 26px; padding: 2px 16px; }
.jp-tags { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 12px; }
.jp-tags span { padding: 4px 22px; background: rgba(0,0,0,0.38); color: #fff; font-size: 24px; }
.jp-bar { display: flex; align-items: center; height: 56px; padding: 0 20px; background: rgba(0,0,0,0.5); color: #fff; font-size: 28px; font-weight: 600; margin-top: 14px; }
.jp-bar em { margin-left: auto; font-style: normal; letter-spacing: 4px; }
.jp-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 14px; }
.jp-stats div { text-align: center; }
.jp-stats .ic { width: 62px; height: 62px; margin: 0 auto 4px; background: #3d3d44; color: #fff; display: grid; place-items: center; font-size: 30px; }
.jp-stats small { display: block; font-size: 21px; color: #66666d; }
.jp-stats b { font-size: 40px; font-family: ${DISPLAY}; color: #2a2a2e; }
.jp-mini { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 14px; padding-top: 10px; border-top: 1px solid rgba(0,0,0,0.18); font-size: 23px; }
.jp-mini span { color: #66666d; display: block; font-size: 19px; } .jp-mini b { font-family: ${DISPLAY}; font-size: 30px; }
.jp-skills { display: flex; gap: 14px; margin-top: 12px; }
.jp-sk { width: 104px; text-align: center; }
.jp-sk .c { width: 104px; height: 104px; border-radius: 50%; background: radial-gradient(circle at 40% 30%, #fff, color-mix(in srgb, var(--tc) 40%, #e8e8e8)); border: 5px solid var(--tc); display: grid; place-items: center; font-size: 46px; font-weight: 700; color: #1d1d20; box-shadow: 0 4px 10px rgba(0,0,0,0.3); }
.jp-sk small { display: block; margin-top: 6px; font-size: 18px; color: #55555c; line-height: 1.25; overflow-wrap: anywhere; }
.jp-skpills { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
.jp-skpills span { display: inline-flex; align-items: center; height: 56px; padding: 0 26px; border-radius: 28px; background: #3a3a3f; color: #fff; font-size: 26px; font-weight: 600; }

/* 右: 黄色い斜めの面(一覧タブ) */
.jp-yel { position: absolute; z-index: 5; right: 160px; top: 0; width: 380px; height: 780px; animation: jp-right 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s backwards; }
.jp-yel.gone { animation: jp-right-out 0.22s ease-in forwards; pointer-events: none; }
.jp-yel .shape { position: absolute; inset: 0; background: ${C.player}; clip-path: polygon(52% 0, 100% 0, 100% 100%, 0 100%, 0 26%); filter: drop-shadow(0 8px 18px rgba(0,0,0,0.25)); }
.jp-yel .big { position: absolute; left: 34px; top: 150px; font-family: ${DISPLAY}; font-weight: 700; font-size: 116px; line-height: 1; color: #1d1d20; }
.jp-yel .big small { font-size: 48px; margin-right: 4px; }
.jp-yel .cap { position: absolute; left: 38px; top: 274px; font-size: 22px; font-weight: 700; color: #3a3a3f; letter-spacing: 0.1em; }
.jp-yel .rar { position: absolute; left: 30px; right: 0; top: 320px; height: 72px; padding: 6px 18px; background: rgba(0,0,0,0.78); color: #fff; font-size: 25px; font-weight: 700; display: flex; flex-direction: column; justify-content: center; }
.jp-yel .rar .pp { background: var(--rbg); -webkit-background-clip: text; background-clip: text; color: transparent; font-size: 22px; letter-spacing: 4px; }
.jp-yel .relic { position: absolute; left: 30px; right: 0; top: 408px; padding: 12px 18px; background: rgba(0,0,0,0.78); color: #fff; font-size: 22px; line-height: 1.4; }
.jp-yel .relic small { display: block; color: ${C.player}; font-size: 19px; font-weight: 700; letter-spacing: 0.08em; }
.jp-yel .relic b { font-size: 28px; }
.jp-yel .sigbox { position: absolute; left: 30px; right: 0; top: 690px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; background: rgba(0,0,0,0.78); color: #fff; padding: 8px 14px; font-size: 22px; }
.jp-yel .sigbox > div { flex: 1; } .jp-yel .sigbox b { font-family: ${DISPLAY}; font-size: 30px; margin: 0 8px; } .jp-yel .sigbox small { font-size: 17px; color: #c9c9ce; }
.jp-yel .sigbox button { border: 0; padding: 8px 14px; background: ${C.player}; color: #1d1d20; font-size: 20px; font-weight: 700; cursor: pointer; }
.jp-yel .sigbox button:disabled { opacity: 0.4; cursor: default; } .jp-yel .sigbox .m { width: 100%; }
.jp-yel .tiles { position: absolute; left: 30px; right: 0; top: 590px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.jp-yel .tiles div { background: rgba(0,0,0,0.78); color: #fff; text-align: center; padding: 10px 0; }
.jp-yel .tiles small { display: block; font-size: 18px; color: #c9c9ce; } .jp-yel .tiles b { font-family: ${DISPLAY}; font-size: 36px; }



.jp-bar.tap { cursor: pointer; } .jp-stats.tap { cursor: pointer; } .jp-bar.tap:hover { background: rgba(0,0,0,0.68); }
.jp-stats b u, .jp-mini b u { text-decoration: none; font-size: 0.55em; color: #1a73d9; margin-left: 4px; font-family: ${FONT}; }
.jp-sd { position: absolute; inset: 0; z-index: 70; display: flex; background: radial-gradient(120% 90% at 78% 20%, #23262c 0%, #121316 55%, #0b0b0d 100%); color: #fff; font-size: 38px; animation: jp-tile-in 0.15s linear; }
.jp-sd-side { flex: none; width: 520px; padding: 190px 44px 70px; display: flex; flex-direction: column; justify-content: flex-end; gap: 14px; background: linear-gradient(90deg, rgba(0,0,0,0.55), rgba(0,0,0,0.15)); border-right: 1px solid #2a2b30; }
.jp.p .jp-sd-side { display: none; }
.jp-sd-side small { font-size: 28px; letter-spacing: 0.16em; color: #8e8f96; } .jp-sd-side h3 { margin: 0; font-size: 64px; line-height: 1.15; font-weight: 800; } .jp-sd-side p { margin: 0; font-size: 34px; color: #c4c4cc; } .jp-sd-side p b { color: #ffe14d; font-weight: 700; } .jp-sd-side hr { width: 100%; margin: 6px 0; border: 0; border-top: 1px solid #3a3b42; }
.jp-sd-box { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; }
.jp-sd-h { flex: none; display: flex; align-items: center; gap: 18px; padding: 26px 40px 22px; font-size: 38px; font-weight: 700; letter-spacing: 0.04em; color: #fff; } .jp-sd-h .mk { width: 44px; height: 44px; flex: none; background: #ffe14d; clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%); } .jp-sd-h .ti { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .jp-sd-h button { margin-left: auto; flex: none; min-height: 0; width: 64px; height: 64px; padding: 0; font-size: 36px; border: 0; border-radius: 50%; background: #fff; color: #111; cursor: pointer; }
.jp-sd-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 8px 40px 50px; -webkit-overflow-scrolling: touch; }
.jp-sd-t { margin: 30px 0 12px; font-size: 32px; font-weight: 700; letter-spacing: 0.12em; color: #aeb0b8; } .jp-sd-t:first-child { margin-top: 6px; }
.jp-sd-main { background: #0a0a0c; box-shadow: 0 4px 16px rgba(0,0,0,0.4); }
.jp-sd-main > div + div { border-top: 2px solid #17171b; }
.jp-sd-row { position: relative; display: flex; align-items: center; gap: 16px; min-height: 96px; padding: 0 0 0 26px; } .jp-sd-row > span { color: #d6d6dc; display: flex; align-items: center; gap: 18px; } .jp-sd-ic { width: 1.3em; height: 1.3em; flex: none; display: grid; place-items: center; color: #fff; font-size: 1.3em; }
.jp-sd-row b { margin-left: auto; font-family: ${DISPLAY}; font-size: 48px; font-weight: 700; }
.jp-sd-sub .jp-sd-row { padding-right: 20px; background: #17181c; } .jp-sd-sub .jp-sd-row:nth-child(even) { background: #1f2025; }
.jp-sd-btn { flex: none; align-self: stretch; min-height: 0; width: 84px; padding: 0; border: 0; border-left: 2px solid #2a2b30; border-radius: 0; background: transparent; color: #e6e6ea; font-size: 32px; letter-spacing: 2px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.jp-sd-btn.q { align-self: center; width: 56px; height: 56px; border: 2px solid #8a8a92; border-radius: 50%; font-size: 32px; letter-spacing: 0; color: #b8b8c0; } .jp-sd-btn.q.on { border-color: #ffe14d; color: #ffe14d; }
.jp-sd-open { padding: 6px 0 16px; background: #0f1013; } .jp-sd-open div { display: grid; grid-template-columns: 1fr 230px 190px; align-items: center; padding: 10px 26px 10px 84px; font-size: 32px; color: #b8b8c0; } .jp-sd-open div b { font-size: 36px; color: #fff; text-align: right; } .jp-sd-open div i { font-style: normal; text-align: right; font-size: 30px; color: #8e8f96; }
.jp-sd-open div.base { color: #fff; font-weight: 700; } .jp-sd-open div.plus b { color: #6cb6ff; } .jp-sd-open div.sum { margin-top: 6px; padding-top: 14px; border-top: 1px solid #25262b; color: #fff; } .jp-sd-open div.sum b { color: #6cb6ff; } .jp-sd-open div.none { display: block; color: #6e6f76; }
.jp-sd-tip { position: absolute; right: 10px; bottom: calc(100% + 14px); z-index: 5; width: min(780px, 90%); padding: 18px 26px; background: #c9c9cf; color: #111; font-size: 32px; line-height: 1.55; box-shadow: 0 8px 24px rgba(0,0,0,0.5); pointer-events: none; } .jp-sd-tip::before { content: ''; position: absolute; right: 20px; bottom: -22px; border: 12px solid transparent; border-top: 12px solid #ffe14d; } .jp-sd-tip i { display: block; font-style: normal; font-weight: 700; font-size: 36px; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid #8a8a92; }
.jp-sd-n { margin-top: 26px; font-size: 26px; color: #8e8f96; }
/* 遺物(部位つき) */
.jp-rl-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 6px 0 10px; }
.jp-rl-tab { min-height: 0; padding: 10px 8px; border: 2px solid #3a3a40; border-radius: 10px; background: #2b2b2f; color: #cfcfd4; cursor: pointer; font-size: 22px; font-weight: 700; line-height: 1.2; transition: transform .15s ease-out; }
.jp-rl-tab small { display: block; font-size: 16px; font-weight: 400; color: #9a9aa2; min-height: 20px; }
.jp-rl-tab:hover { transform: translateY(-2px); } .jp-rl-tab:active { transform: scale(.97); }
.jp-rl-tab.on { background: #fff; color: #111; border-color: ${C.player}; } .jp-rl-tab.on small { color: #55555c; }
.jp-rl-card { position: relative; margin: 0 0 10px; padding: 12px 14px; background: rgba(0,0,0,0.78); color: #fff; border-left: 6px solid #5a5a62; font-size: 22px; line-height: 1.45; cursor: pointer; text-align: left; width: 100%; min-height: 0; border-top: 0; border-right: 0; border-bottom: 0; transition: transform .15s ease-out; }
.jp-rl-card:hover { transform: translateX(3px); }
.jp-rl-card.on { border-left-color: ${C.player}; background: rgba(40,40,46,0.95); }
.jp-rl-card b { display: block; font-size: 26px; } .jp-rl-card i { font-style: normal; color: #ffd25a; } .jp-rl-card em { font-style: normal; color: #9fd2ff; font-size: 18px; margin-left: 8px; }
.jp-rl-card .sub { color: #d6d6dc; font-size: 20px; }
.jp-rl-x { position: absolute; right: 8px; top: 8px; min-height: 0; padding: 2px 10px; font-size: 18px; border: 1px solid #666; border-radius: 6px; background: transparent; color: #bbb; cursor: pointer; }
.jp-rl-forge { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 8px 0; font-size: 20px; }
.jp-rl-forge select, .jp-rl-forge input { min-height: 0; padding: 6px 8px; font-size: 20px; border-radius: 6px; border: 1px solid #555; background: #2b2b2f; color: #fff; width: auto; }
.jp-rl-sum { display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 0 8px; } .jp-rl-sum span { padding: 4px 10px; background: #2b2b2f; color: #fff; border-radius: 6px; font-size: 20px; }
/* 右端: 縦のタブ */
.jp-relics { display: flex; flex-wrap: wrap; gap: 10px; padding: 6px 0 10px; }
.jp-rp { min-height: 0; padding: 12px 20px; font-size: 24px; font-weight: 700; border: 2px solid #3a3a40; border-radius: 10px; background: #2b2b2f; color: #cfcfd4; cursor: pointer; transition: transform .15s ease-out; }
.jp-rp:hover { transform: translateY(-2px); } .jp-rp:active { transform: scale(.97); }
.jp-rp.on { background: #fff; color: #111; border-color: ${C.player}; }
.jp-rp.reset { background: transparent; color: #aaa; border-style: dashed; }
.jp-tabs { position: absolute; z-index: 12; right: 56px; top: 310px; width: 100px; display: flex; flex-direction: column; gap: 14px; }
.jp-tab { position: relative; width: 100px; height: 148px; padding: 0; min-height: 0; border: 0; background: #2b2b2f; color: #cfcfd4; cursor: pointer; display: grid; place-items: center; font-size: 46px; box-shadow: 0 4px 12px rgba(0,0,0,0.3); transition: background 0.15s, color 0.15s, transform 0.15s; animation: jp-right 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; animation-delay: calc(0.3s + var(--i) * 60ms); }
.jp-tab small { position: absolute; left: 0; right: 0; bottom: 8px; font-size: 17px; font-weight: 700; }
.jp-tab:hover:not(.on), .jp-tab:focus-visible { background: #4a4a50; color: #fff; outline: none; }
.jp-tab.on { background: #fff; color: #111; transform: translateX(-10px); }
.jp-tab.on::after { content: ''; position: absolute; right: 0; top: 0; bottom: 0; width: 6px; background: ${C.player}; }

/* 右: 内容のパネル(パッシブ / 特性・遺物 / 関連) */
.jp-pane { position: absolute; z-index: 6; right: 190px; top: 310px; width: 520px; max-height: 900px; overflow-y: auto; color: #1d1d20; animation: jp-right 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) 0.15s backwards; }
.jp-pane.gone { animation: jp-right-out 0.22s ease-in forwards; pointer-events: none; }
.jp.dk .jp-pane { color: #f1f1f2; }
.jp-ph { display: flex; align-items: center; gap: 12px; padding: 12px 20px; background: rgba(0,0,0,0.5); color: #fff; font-size: 34px; font-weight: 700; border-left: 8px solid ${C.player}; }
.jp-ph em { margin-left: auto; font-style: normal; font-size: 24px; color: #d6d6da; font-weight: 500; }
.jp-sec { margin: 22px 0 6px; padding: 4px 16px; background: rgba(0,0,0,0.28); font-size: 26px; font-weight: 700; letter-spacing: 0.06em; color: inherit; }
.jp-row { padding: 12px 6px; border-bottom: 1px dotted rgba(0,0,0,0.3); }
.jp.dk .jp-row { border-bottom-color: rgba(255,255,255,0.25); }
.jp-row .hd { display: flex; align-items: center; gap: 10px; font-size: 30px; font-weight: 700; }
.jp-row .hd i { font-style: normal; font-size: 18px; color: #77777e; }
.jp-row .tg { margin-left: auto; padding: 0 12px; background: ${C.player}; color: #111; font-size: 20px; font-weight: 700; }
.jp-row p { margin: 6px 0 0; font-size: 24px; line-height: 1.55; color: #3a3a3f; }
.jp.dk .jp-row p { color: #d6d6da; }
.jp-hi { display: flex; align-items: center; padding: 8px 16px; background: rgba(255,255,255,0.7); font-size: 30px; font-weight: 700; margin-top: 8px; }
.jp-hi b { margin-left: auto; font-family: ${DISPLAY}; font-size: 36px; }
.jp-rl { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; margin-top: 16px; }
.jp-rc { background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.3); padding: 12px; }
.jp-rc .pl { position: relative; aspect-ratio: 1.3; clip-path: polygon(8% 0, 100% 0, 92% 100%, 0 100%); background: linear-gradient(170deg, color-mix(in srgb, var(--tc) 55%, #fff), var(--tc) 45%, #15151b); }
.jp-rc .pl svg { position: absolute; left: 50%; top: 50%; width: 52%; transform: translate(-50%, -50%); mix-blend-mode: multiply; opacity: 0.9; }
.jp-rc b { display: block; margin-top: 8px; font-size: 26px; } .jp-rc small { color: #c9c9ce; font-size: 20px; }
.jp-empty { margin-top: 24px; padding: 28px; background: rgba(0,0,0,0.35); color: #fff; font-size: 28px; line-height: 1.6; }

/* 所持一覧(全体の表) */
.jp-grid { position: absolute; inset: 0; z-index: 30; padding: 130px 90px 60px; overflow-y: auto; background: rgba(20,20,24,0.82); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); animation: jp-fade 0.25s ease-out backwards; }
.jp-grid.out { animation: jp-fadeout 0.2s ease-in forwards; }
.jp-grid h3 { margin: 0 0 24px; color: #fff; font-family: ${DISPLAY}; font-size: 44px; letter-spacing: 0.08em; }
.jp-gc { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 18px; }
.jp-gcard { position: relative; align-self: start; padding: 0; min-height: 0; border: 0; background: none; cursor: pointer; color: #fff; text-align: center; animation: jp-up 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; animation-delay: calc(min(var(--i), 20) * 25ms); }
.jp-gcard .pl { position: relative; aspect-ratio: 1; border: 3px solid transparent; background: linear-gradient(165deg, color-mix(in srgb, var(--tc) 55%, #fff), var(--tc) 45%, #15151b) padding-box, var(--rbg) border-box; transition: transform 0.15s; }
.jp-gcard .pl svg { position: absolute; inset: 12%; width: 76%; height: 76%; mix-blend-mode: multiply; opacity: 0.9; }
.jp-gcard .ct { position: absolute; right: 6px; bottom: 6px; padding: 0 10px; background: rgba(0,0,0,0.75); font-family: ${DISPLAY}; font-weight: 700; font-size: 26px; }
.jp-gcard span { display: block; margin-top: 8px; font-size: 24px; }
.jp-gcard:hover .pl, .jp-gcard:focus-visible .pl { transform: translateY(-6px); outline: none; }
.jp-gcard.on .pl { box-shadow: inset 0 0 0 6px ${C.player}; }

/* 開く・閉じるのブロック */
.jp-tiles { position: absolute; inset: 0; z-index: 40; display: grid; pointer-events: none; }
.jp-tiles i { background: #0d0d10; animation: jp-tile-out 0.2s linear var(--d) forwards; }
.jp-tiles.close i { animation: jp-tile-in 0.2s linear var(--d) forwards; opacity: 0; }
.jp-tiles.close { pointer-events: auto; }

/* 閉じる(出てきたときの逆向き) */
.jp.leaving .jp-list, .jp.leaving .jp-info, .jp.leaving .jp-pane { animation: jp-left-out 0.26s ease-in forwards; }
.jp.leaving .jp-yel, .jp.leaving .jp-tab { animation: jp-right-out 0.26s ease-in forwards; }
.jp.leaving .jp-top { animation: jp-down-out 0.26s ease-in forwards; }
.jp.leaving .jp-tools { animation: jp-up-out 0.26s ease-in forwards; }
.jp.leaving .jp-fig-in { animation: jp-glitch-out 0.3s ease-in forwards; }

/* ---- スマホ(縦長 1440×2560 以上) ---- */
.jp.p .jp-top { padding: 54px 64px 0 64px; }
.jp.p .jp-pill { display: none; }
.jp.p .jp-crumb { font-size: 38px; }
.jp.p .jp-list { left: 0; right: 0; top: 190px; bottom: auto; width: auto; height: 150px; display: flex; flex-direction: row; overflow-x: auto; overflow-y: hidden; padding: 0 30px; background: rgba(0,0,0,0.1); }
.jp.p .jp-av { flex: none; width: 140px; height: 150px; animation-name: jp-down; }
.jp.p .jp-av .ring { left: 20px; top: 22px; width: 100px; height: 100px; }
.jp.p .jp-av .tag { left: 8px; top: 16px; }
.jp.p .jp-av.on::before { inset: 0; background: linear-gradient(0deg, rgba(255,230,0,0.55), transparent 80%); }
.jp.p .jp-av.on::after { left: 0; right: 0; top: auto; bottom: 0; width: auto; height: 7px; }
.jp.p .jp-none { left: 64px; top: 900px; font-size: 44px; }
.jp.p .jp-tools { padding: 0 0 60px 64px; }
.jp.p .jp-tabs { left: 64px; right: 64px; top: 1280px; width: auto; flex-direction: row; gap: 10px; }
.jp.p .jp-tab { flex: 1; width: auto; height: 104px; animation-name: jp-up; }
.jp.p .jp-tab.on { transform: translateY(-8px); }
.jp.p .jp-tab.on::after { right: 0; left: 0; top: auto; bottom: 0; width: auto; height: 6px; }
.jp.p .jp-info { left: 64px !important; top: 1440px !important; width: calc(100% - 64px - 64px - 440px); }
.jp.p .jp-info .row1 { position: absolute; left: 0; top: -1070px; width: 1000px; }
.jp.p .jp-tags { position: absolute; left: 0; top: -940px; margin: 0; width: 1000px; }
.jp.p .jp-bar { margin-top: 0; }
.jp.p .jp-skills { margin-top: 10px; } .jp.p .jp-sk, .jp.p .jp-sk .c { width: 92px; } .jp.p .jp-sk .c { height: 92px; font-size: 40px; }
.jp.p .jp-skpills { display: none; }
.jp.p .jp-mini { font-size: 20px; } .jp.p .jp-mini b { font-size: 26px; }
.jp.p .jp-stats .ic { width: 52px; height: 52px; font-size: 26px; } .jp.p .jp-stats b { font-size: 34px; }
.jp.p .jp-yel { right: 64px; left: auto; top: 1440px; width: 420px; height: 640px; }
.jp.p .jp-yel .shape { clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%); }
.jp.p .jp-yel .big { left: 26px; top: 8px; font-size: 96px; } .jp.p .jp-yel .cap { left: 30px; top: 116px; font-size: 20px; }
.jp.p .jp-yel .rar { left: 20px; right: 20px; top: 160px; } .jp.p .jp-yel .relic { left: 20px; right: 20px; top: 252px; padding: 10px 14px; font-size: 20px; }
.jp.p .jp-yel .sigbox { left: 20px; right: 20px; top: 530px; } .jp.p .jp-yel .relic b { font-size: 24px; } .jp.p .jp-yel .tiles { left: 20px; right: 20px; top: 430px; } .jp.p .jp-yel .tiles b { font-size: 30px; }
.jp.p .jp-pane { left: 64px; right: 64px; top: 1440px; width: auto; max-height: 840px; }
.jp.p .jp-grid { padding: 160px 64px 60px; } .jp.p .jp-gc { grid-template-columns: repeat(4, 1fr); }
@media (prefers-reduced-motion: reduce) { .jp, .jp * { animation: none !important; transition: none !important; } }
${GROWTH_CSS}
/* ---- 新しい構成: 一覧の右(サマリー)・武器・装備・潜在・取替 ---- */
.jp-sum { position: absolute; z-index: 5; right: 190px; top: 310px; width: 560px; color: #fff; animation: jp-right 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s backwards; }
.jp-sum.gone { animation: jp-right-out 0.22s ease-in forwards; pointer-events: none; }
.jp-sum-h { display: flex; align-items: center; gap: 14px; padding: 14px 22px; background: ${C.player}; color: #1d1d20; font-size: 28px; font-weight: 800; clip-path: polygon(0 0, 100% 0, 100% 100%, 22px 100%, 0 calc(100% - 22px)); }
.jp-sum-h .pp { background: var(--rbg); -webkit-background-clip: text; background-clip: text; color: transparent; letter-spacing: 4px; font-size: 24px; } .jp-sum-h em { margin-left: auto; font-style: normal; font-size: 22px; }
.jg-open { display: block; width: 100%; margin-top: 10px; padding: 14px; border: 2px solid #fff; border-radius: 999px; background: rgba(0,0,0,0.78); color: #fff; font-size: 26px; font-weight: 800; cursor: pointer; font-family: ${DISPLAY}; } .jg-open:hover, .jg-open:focus-visible { background: #fff; color: #111; outline: none; }
.jg-more { width: 100%; } .jg-more summary { cursor: pointer; font-size: 18px; color: #c9c9ce; margin: 6px 0; }
.jp-sum-rows { display: grid; gap: 10px; margin-top: 12px; }
.jp-sum-r { display: flex; align-items: center; justify-content: space-between; min-height: 0; padding: 16px 22px; border: 0; border-left: 8px solid #5a5a62; background: rgba(0,0,0,0.78); color: #fff; font-size: 30px; text-align: left; cursor: pointer; transition: transform .15s, border-color .15s; }
div.jp-sum-r { cursor: default; }
.jp-sum-r small { font-size: 22px; color: #c9c9ce; } .jp-sum-r b i { font-style: normal; font-size: 24px; color: #c9c9ce; } .jp-sum-r b { font-family: ${DISPLAY}; font-size: 38px; }
button.jp-sum-r:hover, button.jp-sum-r:focus-visible { transform: translateX(-6px); border-left-color: ${C.player}; outline: none; }
.jp-sum-d { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 12px; }
.jp-sum-d button { min-height: 0; padding: 12px 6px; border: 0; background: rgba(0,0,0,0.78); color: #fff; font-size: 22px; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 2px; }
.jp-sum-d button b { font-family: ${DISPLAY}; font-size: 34px; } .jp-sum-d button:hover, .jp-sum-d button:focus-visible { background: #3a3a40; outline: none; }
.jp-sum-e { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 12px; background: rgba(0,0,0,0.78); padding: 10px 16px; font-size: 22px; }
.jp-sum-e > div { flex: 1; } .jp-sum-e b { font-family: ${DISPLAY}; font-size: 30px; margin: 0 8px; } .jp-sum-e small { font-size: 17px; color: #c9c9ce; }
.jp-sum-e button { border: 0; padding: 8px 14px; background: ${C.player}; color: #1d1d20; font-size: 20px; font-weight: 700; cursor: pointer; } .jp-sum-e button:disabled { opacity: 0.4; cursor: default; } .jp-sum-e .m { width: 100%; }
.jp-pane-wrap { position: absolute; inset: 0; z-index: 7; pointer-events: none; } .jp-pane-wrap > * { pointer-events: auto; }
.jp-pane-x { position: absolute; right: 190px; top: 250px; width: 52px; height: 52px; min-height: 0; padding: 0; display: grid; place-items: center; border: 0; border-radius: 50%; background: #2b2b2f; color: #fff; cursor: pointer; z-index: 8; }
.jp-page { position: absolute; z-index: 6; right: 190px; top: 310px; width: 1100px; max-width: calc(100% - 420px); color: #1d1d20; animation: jp-right 0.45s cubic-bezier(0.2, 0.8, 0.2, 1) 0.15s backwards; }
.jp-page.gone { animation: jp-right-out 0.22s ease-in forwards; pointer-events: none; }
.jp-page.eq { display: grid; grid-template-columns: 1fr 480px; gap: 24px; }
.jp-eq-h { font-size: 30px; font-weight: 800; margin-bottom: 10px; } .jp-eq-h em { font-style: normal; font-size: 22px; color: #55555c; margin-left: 8px; }
.jp-eq-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
.jp-eq-slot { padding: 12px 16px; background: rgba(0,0,0,0.78); color: #fff; border-left: 6px solid #5a5a62; font-size: 21px; line-height: 1.4; min-height: 150px; }
.jp-eq-slot.on { border-left-color: ${C.player}; } .jp-eq-slot small { display: block; color: ${C.player}; font-size: 19px; font-weight: 700; letter-spacing: 0.08em; }
.jp-eq-slot b { font-size: 24px; } .jp-eq-slot b i { font-style: normal; color: #ffd25a; } .jp-eq-slot .sub { color: #d6d6dc; font-size: 18px; } .jp-eq-slot .none { color: #8a8a92; font-size: 24px; }
.jp-eq-side { display: flex; flex-direction: column; gap: 10px; min-height: 640px; }
.jp-eq-top { position: relative; align-self: flex-end; }
.jp-plan { position: absolute; right: 0; top: 64px; z-index: 5; width: 300px; background: rgba(0,0,0,0.92); color: #fff; padding: 12px 16px; font-size: 21px; } .jp-plan div { display: flex; justify-content: space-between; padding: 4px 0; } .jp-plan span { color: #9a9aa2; } .jp-plan small { display: block; margin-top: 6px; color: #c9c9ce; font-size: 16px; }
.jp-eq-sec { font-size: 24px; font-weight: 800; border-bottom: 3px solid ${C.player}; padding-bottom: 4px; }
.jp-eq-set { padding: 12px 16px; background: rgba(0,0,0,0.78); color: #fff; font-size: 21px; line-height: 1.5; } .jp-eq-set b { font-size: 26px; display: block; } .jp-eq-set span { color: ${C.player}; } .jp-eq-set p { margin: 6px 0 0; color: #d6d6dc; }
.jp-swap { margin-top: auto; align-self: flex-end; min-height: 0; padding: 14px 44px; border: 0; background: ${C.player}; color: #1d1d20; font-size: 28px; font-weight: 800; cursor: pointer; clip-path: polygon(16px 0, 100% 0, calc(100% - 16px) 100%, 0 100%); transition: transform .15s; }
.jp-swap:hover:not(:disabled), .jp-swap:focus-visible { transform: translateY(-3px); outline: none; } .jp-swap:disabled { opacity: 0.4; cursor: default; }
.jp-card { display: grid; place-items: center; gap: 8px; width: 520px; height: 420px; background: rgba(0,0,0,0.78); color: #fff; } .jp-card .ic { font-size: 120px; opacity: 0.5; } .jp-card b { font-size: 34px; } .jp-card small { font-size: 20px; color: #c9c9ce; }
.jp-pt-nodes { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin: 12px 0; } .jp-pt-nodes div { background: rgba(0,0,0,0.78); color: #fff; text-align: center; padding: 18px 0; } .jp-pt-nodes small { display: block; font-size: 20px; color: #c9c9ce; } .jp-pt-nodes b { font-size: 40px; font-family: ${DISPLAY}; }
.jp-swapov { position: absolute; inset: 0; z-index: 40; background: #0b0b0d; color: #fff; animation: jp-fade 0.2s ease-out backwards; overflow: hidden; }
.jp-sw-top { display: flex; align-items: center; gap: 20px; padding: 44px 56px 0; }
.jp-sw-tabs { display: flex; gap: 8px; } .jp-sw-tab { min-height: 0; padding: 14px 30px; border: 0; background: #2b2b2f; color: #cfcfd4; font-size: 30px; font-weight: 800; cursor: pointer; clip-path: polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%); }
.jp-sw-tab.on { background: ${C.player}; color: #1d1d20; } .jp-sw-tab:hover, .jp-sw-tab:focus-visible { outline: none; filter: brightness(1.2); }
.jp-sw-top .jp-x { margin-left: auto; }
.jp-sw-body { position: absolute; left: 56px; right: 56px; top: 170px; bottom: 50px; display: grid; grid-template-columns: 560px 1fr 520px; grid-template-rows: 1fr auto; gap: 28px; }
.jp-sw-list { overflow-y: auto; grid-row: 1 / 3; } .jp-sw-mid { padding: 24px 32px; background: rgba(255,255,255,0.06); align-self: start; font-size: 28px; line-height: 1.7; }
.jp-sw-mid .nm { font-size: 40px; font-weight: 800; } .jp-sw-mid .nm i { font-style: normal; color: #ffd25a; } .jp-sw-mid .nm em { font-style: normal; font-size: 26px; color: #c9c9ce; margin-left: 12px; }
.jp-sw-mid .main { color: ${C.player}; font-size: 34px; font-weight: 700; } .jp-sw-mid .who { margin-top: 10px; font-size: 20px; color: #9fd2ff; } .jp-sw-mid .none { color: #9a9aa2; }
.jp-sw-info { align-self: start; padding: 20px 26px; background: rgba(255,255,255,0.06); font-size: 22px; line-height: 1.6; color: #d6d6dc; } .jp-sw-info p { margin: 0 0 8px; }
.jp-sw-act { grid-column: 2 / 4; align-self: end; justify-self: end; display: flex; align-items: center; gap: 16px; } .jp-sw-act small { color: #ff8a8a; font-size: 20px; }
.jp-swapov .jp-swap { margin-top: 0; }
@media (prefers-reduced-motion: reduce) { .jp-swapov, .jp-page, .jp-sum { animation: none !important; } }
.jp.p .jp-sum { left: auto; right: 64px; top: 1440px; width: 420px; }
.jp.p .jp-sum-h { font-size: 24px; padding: 10px 16px; } .jp.p .jp-sum-r { padding: 10px 14px; font-size: 24px; } .jp.p .jp-sum-r small { font-size: 19px; } .jp.p .jp-sum-r b { font-size: 30px; } .jp.p .jp-sum-d button { font-size: 19px; padding: 8px 4px; } .jp.p .jp-sum-d button b { font-size: 28px; } .jp.p .jp-sum-e { font-size: 18px; }
.jp-page.tl { max-height: 1060px; overflow-y: auto; color: #fff; }
.tl-box { margin-top: 10px; padding: 18px 22px; background: rgba(0,0,0,0.78); }
.tl-box .hd, .tl-row .hd { display: flex; align-items: center; gap: 12px; font-size: 32px; font-weight: 700; }
.tl-box .tg, .tl-row .tg { padding: 0 12px; background: ${C.player}; color: #111; font-size: 20px; font-weight: 700; }
.tl-box .lv { margin-left: auto; font-family: ${DISPLAY}; font-size: 34px; } .tl-box .lv i { font-style: normal; color: ${C.player}; font-size: 26px; margin-left: 4px; }
.tl-cmp { display: flex; gap: 22px; margin-top: 12px; } .tl-cmp > div { flex: 1; padding: 10px 14px; background: rgba(255,255,255,0.08); } .tl-cmp .nx { background: rgba(230,184,74,0.14); }
.tl-cmp small { font-size: 20px; color: #c9c9ce; } .tl-cmp p, .tl-row p { margin: 4px 0 0; font-size: 24px; line-height: 1.55; white-space: pre-line; }
.tl-n { color: #e6b84a; font-weight: 700; }
.tl-up { margin-top: 14px; display: flex; align-items: center; gap: 18px; flex-wrap: wrap; }
.tl-cost { flex: 1; display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 22px; align-items: center; } .tl-cost span { color: #c9c9ce; } .tl-cost b { font-weight: 600; } .tl-cost b.lack { color: #ff8a7a; }
.tl-max { font-size: 22px; color: #e6b84a; }
.tl-up button { border: 0; padding: 12px 34px; background: ${C.player}; color: #1d1d20; font-size: 26px; font-weight: 700; cursor: pointer; } .tl-up button:disabled { opacity: 0.4; cursor: default; }
.tl-up .m { width: 100%; font-size: 18px; color: #ff8a7a; }
.tl-sec { margin: 22px 0 6px; padding: 4px 16px; background: rgba(0,0,0,0.5); font-size: 26px; font-weight: 700; letter-spacing: 0.06em; } .tl-sec small { margin-left: 14px; font-size: 18px; font-weight: 400; color: #c9c9ce; }
.tl-row { padding: 12px 18px; margin-top: 6px; background: rgba(0,0,0,0.62); } .tl-row .hd { font-size: 28px; } .tl-row .nx { font-size: 20px; color: #c9c9ce; }
.jp.p .jp-page.tl { max-height: 820px; }
.jp.p .jp-page { left: 64px; right: 64px; top: 1440px; width: auto; max-width: none; }
.jp.p .jp-page.eq { grid-template-columns: 1fr; }
.jp.p .jp-pane-x { right: 64px; top: 1380px; }
.jp.p .jp-sw-body { grid-template-columns: 1fr; grid-template-rows: auto auto auto 1fr auto; top: 230px; gap: 16px; }
.jp.p .jp-sw-list { grid-row: auto; max-height: 700px; order: 2; } .jp.p .jp-sw-mid { order: 1; } .jp.p .jp-sw-info { order: 3; } .jp.p .jp-sw-act { order: 4; grid-column: 1; }
.jp.p .jp-sw-tab { padding: 14px 14px; font-size: 26px; } .jp.p .jp-sw-top { padding: 54px 40px 0; }
`

// ---- 舞台を、画面に合わせる: 拡大・縮小して、足りない方向は舞台を広げて、画面いっぱいにする ----
function useStage(W, H) {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  useEffect(() => {
    const f = () => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  const scale = Math.min(size.w / W, size.h / H)
  return { scale, sw: size.w / scale, sh: size.h / scale }
}

const Pips = ({ rarity }) => (
  <div className="jp-pips">{[0, 1, 2, 3].map((i) => <i key={i} className={i < (PIPS[rarity] || 0) ? 'on' : ''}>◆</i>)}</div>
)

// 開く・閉じるときの、ブロック(散らばって出る/消える)
function Tiles({ cols, rows, close }) {
  const cells = useMemo(() => Array.from({ length: cols * rows }, () => (Math.random() * 0.32).toFixed(3)), [cols, rows])
  return (
    <div className={`jp-tiles${close ? ' close' : ''}`} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }} aria-hidden="true">
      {cells.map((d, i) => <i key={i} style={{ '--d': `${d}s` }} />)}
    </div>
  )
}



// 能力値の内訳: 基礎(キャラ本来の値)と、強化・セット遺物・部位つき遺物で足されている分(extra)。バトルに出るときの計算(engine.js)と同じ順
function statBreakdown(c, pieces, enhLv) {
  const s = grownStats(c) || c.stats // レベル・昇進を反映した基礎(engine.js が育成を先に反映するのと同じ)
  const base = { hp: s.hp, atk: s.atk, def: s.def, spd: s.spd, mag: s.mag ?? 0, critRate: s.critRate ?? 5, critDmg: s.critDmg ?? 50, dmgResist: s.dmgResist ?? 0, physUp: 0, magUp: 0, healUp: 0, effHit: 0 }
  const f = { ...base }
  if (enhLv > 0 && !c.amulet) for (const k of ['hp', 'atk', 'def', 'spd']) f[k] += enhLv * ENHANCE_STEP
  if (enhLv > 0 && !c.amulet && s.mag != null) f.mag += enhLv * ENHANCE_STEP
  for (const m of (RELICS_USABLE && c.relic && RELICS[c.relic] ? RELICS[c.relic].mods : [])) f[m.stat] = Math.round(f[m.stat] * (1 + (m.pct || 0) / 100) + (m.flat || 0))
  const g = RELICS_USABLE && pieces.length ? applyRelics(f, pieces) : f
  const out = {}
  const enhOf = (k) => (enhLv > 0 && !c.amulet && (['hp', 'atk', 'def', 'spd'].includes(k) || (k === 'mag' && s.mag != null)) ? enhLv * ENHANCE_STEP : 0)
  for (const k of Object.keys(base)) { const extra = Math.round((g[k] - base[k]) * 10) / 10; const enh = enhOf(k); out[k] = { base: base[k], extra, enh, relic: Math.round((extra - enh) * 10) / 10 } }
  return out
}
const ICON_KEYS = ['hp', 'atk', 'def', 'spd', 'mag', 'critRate', 'critDmg']
const SD_BASIC = [['atk', '攻撃力', ''], ['mag', '魔力', ''], ['hp', 'HP', ''], ['def', '防御力', ''], ['spd', '速度', '']]
const SD_ADV = [['critRate', 'クリティカルレート', '%'], ['critDmg', 'クリティカルダメージ', '%'], ['healUp', '治癒量', '%'], ['effHit', '効果効率', '%'], ['dmgResist', '耐性値', ''], ['physUp', '物理ダメージ', '%'], ['magUp', '魔法ダメージ', '%']]
// 高級ステータスの「?」に出す説明(バトルの計算 engine.js と同じ意味)
const SD_TIPS = {
  critRate: '攻撃がクリティカルになる確率。',
  critDmg: 'クリティカルが出たときの、ダメージの増加率。',
  healUp: 'ヒールで回復させる量の増加率。',
  effHit: '効果の当たりやすさ。いまのバトルには効果の命中判定がないので、数字だけ持っています。',
  dmgResist: '受けるダメージを減らす。軽減率 = 耐性値 ÷ (耐性値 + 800)。物理・魔法・確定ダメージのすべてに効く。',
  physUp: '物理ダメージを与えるときの、ダメージの増加率。',
  magUp: '魔法ダメージを与えるときの、ダメージの増加率。',
}
// 能力値の詳細: 基礎ステータスは「…」で内訳(基礎・強化・遺物)を開く。高級ステータスは「?」に、カーソルを合わせる(スマホはタップ)と説明が出る
function StatDetail({ c, sb, enh = 0, onClose }) {
  const [open, setOpen] = useState({}) // 内訳を開いているステータス
  const [tip, setTip] = useState(null) // 説明を出しているステータス(タップで出る・もう一度タップで消える)
  const num = (x) => Math.round(x * 10) / 10
  const pct = (x, base) => (base ? `${x > 0 ? '+' : ''}${num((x / base) * 100)}%` : '') // 基礎に対する割合
  const main = ([k, label, u]) => {
    const v = sb[k]
    const total = num(v.base + v.extra)
    return (
      <div key={k} data-testid={`sd-${k}`}>
        <div className="jp-sd-row">
          <span><i className="jp-sd-ic">{ICON_KEYS.includes(k) && <StatIcon stat={k} />}</i>{label}</span>
          <b>{total}{u}</b>
          <button type="button" className="jp-sd-btn" aria-label={`${label}の内訳`} aria-expanded={!!open[k]} onClick={() => setOpen((o) => ({ ...o, [k]: !o[k] }))}>{open[k] ? '▲' : '•••'}</button>
        </div>
        {open[k] && (
          <div className="jp-sd-open">
            <div className="base"><span>基礎{label}</span><b>{v.base}{u}</b><i /></div>
            {v.enh ? <div className="plus"><span>強化</span><b>+{v.enh}{u}</b><i>{pct(v.enh, v.base)}</i></div> : null}
            {v.relic ? <div className="plus"><span>遺物</span><b>{v.relic > 0 ? '+' : ''}{v.relic}{u}</b><i>{pct(v.relic, v.base)}</i></div> : null}
            {v.extra ? <div className="sum"><span>付加の合計</span><b>{v.extra > 0 ? '+' : ''}{v.extra}{u}</b><i>{pct(v.extra, v.base)}</i></div> : <div className="none">強化・遺物による付加はありません</div>}
          </div>
        )}
      </div>
    )
  }
  const sub = ([k, label, u]) => {
    const v = sb[k]
    const total = num(v.base + v.extra)
    return (
      <div className="jp-sd-row" key={k} data-testid={`sd-${k}`}>
        <span><i className="jp-sd-ic">{ICON_KEYS.includes(k) && <StatIcon stat={k} />}</i>{label}</span>
        <b>{total}{u}</b>
        <button type="button" className={`jp-sd-btn q${tip === k ? ' on' : ''}`} aria-label={`${label}の説明`}
          onClick={(e) => { e.stopPropagation(); setTip((t) => (t === k ? null : k)) }}>?</button>
        {tip === k && <div className="jp-sd-tip" role="tooltip"><i>{label}</i>{SD_TIPS[k]}</div>}
      </div>
    )
  }
  return (
    <div className="jp-sd" data-testid="stat-detail" onClick={() => setTip(null)}>
      <aside className="jp-sd-side" aria-hidden="true">
        <small>CHARACTER</small>
        <h3>{c.name}</h3>
        <hr />
        <p>{c.class}{c.type ? ` ・ ${c.type}` : ''}</p>
        <p>強化 <b>Lv.{enh}</b></p>
      </aside>
      <div className="jp-sd-box">
        <div className="jp-sd-h"><i className="mk" /><span className="ti">//{c.name}/ステータス詳細</span><button type="button" aria-label="閉じる" onClick={(e) => { e.stopPropagation(); onClose() }}>×</button></div>
        <div className="jp-sd-list">
          <div className="jp-sd-t">基礎ステータス</div>
          <div className="jp-sd-main">{SD_BASIC.filter(([k]) => k !== 'mag' || sb.mag.base || sb.mag.extra).map(main)}</div>
          <div className="jp-sd-t">高級ステータス</div>
          <div className="jp-sd-sub">{SD_ADV.map(sub)}</div>
          <div className="jp-sd-n">数字は、強化・遺物などを足した合計です。基礎ステータスの「•••」で内訳、高級ステータスの「?」で説明が出ます。</div>
        </div>
      </div>
    </div>
  )
}

// 遺物(部位つき): 6つの部位から選んで、持っている遺物を装備する。保存はサーバー(アカウント)
const starsOf = (r) => '★'.repeat(r.stars)
function RelicCard({ r, on, who, onClick, onDelete }) {
  const lines = relicLines(r)
  return (
    <button type="button" className={`jp-rl-card${on ? ' on' : ''}`} data-testid="relic-card" onClick={onClick}>
      <b><i>{starsOf(r)}</i> {RELIC_PARTS[r.part].name} Lv.{r.level}{who ? <em>{who}が装備中</em> : null}</b>
      <div>{lines[0].text}</div>
      {lines.slice(1).map((l, i) => <div className="sub" key={i}>・{l.text}</div>)}
      {onDelete && <span className="jp-rl-x" role="button" aria-label="捨てる" onClick={(e) => { e.stopPropagation(); onDelete() }}>捨てる</span>}
    </button>
  )
}

const PART_NOTE = {
  head: '頭部の遺物。メインステータスは HP に固定です。',
  hand: '手部の遺物。メインステータスは 攻撃力 に固定です。',
  body: '胴体の遺物。メインステータスは、クリティカル・治癒量・効果効率などから選ばれます。',
  legs: '脚部の遺物。メインステータスは、速度などから選ばれます。',
  sphere: 'コアの遺物。メインステータスは、物理ダメージ・魔法ダメージなどから選ばれます。',
  rope: 'リンクの遺物。メインステータスは、クリティカル・耐性などから選ばれます。',
}
const nameOfChar = (cid) => ALL_CHARACTERS.find((d) => d.id === cid)?.name

// 装備のページ: 真ん中に6部位の遺物 / 右: 装備案・セットボーナス・セット効果・取替ボタン(装備案とセット効果は、形だけ)
function EquipPage({ c, inv, relicName, relic, gone, onSwap }) {
  const mine = equippedOf(c.id, inv)
  const totals = relicTotals(mine)
  const Y = PART_IDS.length
  const [planOpen, setPlanOpen] = useState(false)
  return (
    <div className={`jp-page eq${gone ? ' gone' : ''}`} data-testid="jp-page-eq">
      <div className="jp-eq-mid">
        <div className="jp-eq-h">遺物 <em>{mine.length}/{Y}</em></div>
        <div className="jp-eq-grid">
          {PART_IDS.map((p) => {
            const r = mine.find((x) => x.part === p)
            const lines = r ? relicLines(r) : null
            return (
              <div key={p} className={`jp-eq-slot${r ? ' on' : ''}`} data-testid={`eq-slot-${p}`}>
                <small>{RELIC_PARTS[p].name}</small>
                {r ? <><b><i>{starsOf(r)}</i> Lv.{r.level}</b><div>{lines[0].text}</div>{lines.slice(1).map((l, i) => <div className="sub" key={i}>・{l.text}</div>)}</> : <span className="none">なし</span>}
              </div>
            )
          })}
        </div>
      </div>
      <div className="jp-eq-side">
        <div className="jp-eq-top">
          <button type="button" className="jp-rp" data-testid="eq-plan" data-first onClick={() => setPlanOpen((v) => !v)} aria-expanded={planOpen}>装備案</button>
          {planOpen && (
            <div className="jp-plan" data-testid="eq-plan-list">
              {[1, 2, 3].map((n) => <div key={n}><b>案{n}</b><span>未保存</span></div>)}
              <small>装備案を複数保存できるようになります(準備中)。</small>
            </div>
          )}
        </div>
        <div className="jp-eq-sec">セットボーナス</div>
        <div className="jp-rl-sum" data-testid="eq-bonus">{Object.keys(totals).length ? Object.entries(totals).map(([k, v]) => <span key={k}>{statText(k, Math.round(v * 10) / 10)}</span>) : <span>上昇なし</span>}</div>
        <div className="jp-eq-sec">セット効果</div>
        <div className="jp-eq-set" data-testid="eq-seteffect">
          <b>{relicName || 'セット遺物なし'}</b>
          <span>装備中─{mine.length}/{Y}</span>
          <p>{Y}セット効果:装備中、{relic ? relic.desc : '(準備中)'}</p>
        </div>
        <button type="button" className="jp-swap" data-testid="eq-swap" onClick={onSwap}>取替</button>
      </div>
    </div>
  )
}

// 取替: 左上に部位のタブ(Q/Eで移る)→ 持っている遺物の一覧 / 真ん中に選んだ遺物のステータス / 右に遺物の種類の説明 / 右下に 外す・着用
function SwapOverlay({ c, inv, onClose }) {
  const [part, setPart] = useRemembered('jinji.swapPart', 'head')
  const [selId, setSelId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [stars, setStars] = useRemembered('jinji.forgeStars', 5)
  const [level, setLevel] = useRemembered('jinji.forgeLevel', 0)
  const owners = ownerMap(inv)
  const mine = equippedOf(c.id, inv)
  const cur = mine.find((r) => r.part === part)
  const list = inv.relics.filter((r) => r.part === part).sort((a, b) => b.stars - a.stars || b.level - a.level)
  const sel = list.find((r) => r.id === selId) || cur || list[0] || null
  const run = async (fn) => { if (busy) return; setBusy(true); setMsg(''); try { await fn() } catch (e) { setMsg(e.message || '失敗しました') } finally { setBusy(false) } }
  const lines = sel ? relicLines(sel) : []
  const wornBy = sel && owners[sel.id] && owners[sel.id] !== c.id ? nameOfChar(owners[sel.id]) : null
  const isOn = !!sel && cur?.id === sel.id
  return (
    <div className="jp-swapov" data-testid="jp-swap" role="dialog" aria-label="遺物の取替">
      <div className="jp-sw-top">
        <div className="jp-sw-tabs" role="tablist" aria-label="部位">
          {PART_IDS.map((p) => <button key={p} type="button" role="tab" aria-selected={part === p} data-testid={`swap-part-${p}`} className={`jp-sw-tab${part === p ? ' on' : ''}`} onClick={() => { setPart(p); setSelId(null) }}>{RELIC_PARTS[p].name}</button>)}
        </div>
        <button type="button" className="jp-x" onClick={onClose} aria-label="閉じる" data-testid="swap-close"><IconClose /></button>
      </div>
      {!inv.loaded ? (
        <div className="jp-empty" data-testid="relic-need-login" style={{ color: '#fff' }}>{inv.error ? `遺物を読み込めませんでした(${inv.error})` : '遺物を持つには、ログインが必要です。'}</div>
      ) : (
        <div className="jp-sw-body">
          <div className="jp-sw-list" data-testid="swap-list">
            <div className="jp-sec" style={{ color: '#fff' }}>持っている{RELIC_PARTS[part].name}({list.length}個 / 全部で{inv.relics.length}/{inv.max}個)</div>
            {list.length === 0 && <div className="jp-row"><p style={{ color: '#ddd' }}>この部位の遺物は、持っていません。</p></div>}
            {list.map((r) => <RelicCard key={r.id} r={r} on={sel?.id === r.id} who={owners[r.id] && owners[r.id] !== c.id ? nameOfChar(owners[r.id]) : cur?.id === r.id ? '装備中' : null} onClick={() => setSelId(r.id)} onDelete={() => run(() => deleteRelic(r.id))} />)}
            {unlockLevel() >= 1 ? ( // マスターパスワードを解除している人だけ(サーバー側でも、マスターパスワードの通行証を確認する)
              <div className="jp-rl-forge" data-testid="relic-forge">
                <select value={stars} onChange={(e) => { setStars(Number(e.target.value)); setLevel(Math.min(level, RELIC_RARITIES[e.target.value].maxLevel)) }}>{[2, 3, 4, 5].map((n) => <option key={n} value={n}>★{n}</option>)}</select>
                <label>Lv<input type="number" min="0" max={RELIC_RARITIES[stars].maxLevel} value={level} onChange={(e) => setLevel(Math.max(0, Math.min(RELIC_RARITIES[stars].maxLevel, Number(e.target.value) || 0)))} style={{ width: 70 }} /></label>
                <button type="button" className="jp-rp" data-testid="relic-forge-go" disabled={busy} onClick={() => run(() => forgeRelic({ part, stars, level }, async () => window.prompt('サーバーのマスターパスワードを入れてください(入口のパスワードと同じ)') || ''))}>{RELIC_PARTS[part].name}を作る(検証用)</button>
              </div>
            ) : null}
          </div>
          <div className="jp-sw-mid" data-testid="swap-stats">
            {sel ? (
              <>
                <div className="nm"><i>{starsOf(sel)}</i> {RELIC_PARTS[sel.part].name}<em>Lv.{sel.level}</em></div>
                {lines.map((l, i) => <div key={i} className={`ln${l.main ? ' main' : ''}`}>{l.main ? '' : '・'}{l.text}</div>)}
                {wornBy && <div className="who">{wornBy}が装備中(着用すると、付け替わります)</div>}
              </>
            ) : <div className="none">遺物を選んでください。</div>}
          </div>
          <div className="jp-sw-info" data-testid="swap-info">
            <div className="jp-sec" style={{ color: '#fff' }}>遺物の種類</div>
            <p>{PART_NOTE[part]}</p>
            <p>メインステータスの候補: {RELIC_PARTS[part].mains.map((m) => RELIC_STATS[m]?.label || m).join('・')}</p>
          </div>
          <div className="jp-sw-act">
            {msg && <small>{msg}</small>}
            <button type="button" className="jp-rp reset" data-testid="relic-unequip" disabled={busy || !cur} onClick={() => run(() => equipRelic(c.id, part, null))}>外す</button>
            <button type="button" className="jp-swap" data-testid="relic-equip" disabled={busy || !sel || isOn} onClick={() => run(() => equipRelic(c.id, part, sel.id))}>{isOn ? '着用中' : '着用'}</button>
          </div>
        </div>
      )}
    </div>
  )
}

// 潜在は、形だけ(中身は、これから)
function PotentialPage({ gone }) {
  return (
    <div className={`jp-page pt${gone ? ' gone' : ''}`} data-testid="jp-page-pt">
      <div className="jp-ph">潜在<em>Lv.0</em></div>
      <div className="jp-pt-nodes">{[1, 2, 3, 4, 5].map((n) => <div key={n}><small>Lv.{n}</small><b>?</b></div>)}</div>
      <div className="jp-row"><p>潜在レベルを上げると、キャラクターが強くなります(準備中)。</p></div>
    </div>
  )
}

// 説明の中のダメージの数字(「450物理ダメージ」「100%分の物理ダメージ」)を、色つきにする
function hiDamage(text) {
  if (typeof text !== 'string') return text
  const out = []
  let last = 0, k = 0
  for (const m of text.matchAll(new RegExp(DMG_NUM_RE.source, 'g'))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push(<b key={k++} className="tl-n">{m[1]}{m[2] || ''}</b>, m[3])
    last = m.index + m[0].length
  }
  if (!out.length) return text
  if (last < text.length) out.push(text.slice(last))
  return out
}

export default function JinjiScreen({ onFarm = null, ownedMap = {}, sigMap = {}, enhMap = {}, lvMap = {}, promoMap = {}, skillMap = {}, expMap = {}, materials = {}, onLevelUp = null, onPromote = null, onSkillUp = null, onCraft = null, onEnhance = null, onExit }) {
  useArtStatus() // 絵が読み込めないと分かったら、描き直す
  const desktop = useIsDesktop()
  const L = desktop ? LAYOUT.d : LAYOUT.p
  const { scale, sw, sh } = useStage(L.W, L.H)
  const calm = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // 持っているキャラ。クラスの順番(編成と同じ)に並べる。同じクラスの中は、もとの順番
  const owned = useMemo(() => {
    const ord = (d) => { const i = CLASS_ORDER.indexOf(d.class); return i === -1 ? CLASS_ORDER.length : i }
    return ALL_CHARACTERS.filter((d) => ownedMap[d.id] > 0).map((d, i) => [d, i]).sort((a, b) => ord(a[0]) - ord(b[0]) || a[1] - b[1]).map((x) => x[0])
  }, [ownedMap])
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const list = useMemo(() => {
    const q = fold(query).split(/\s+/).filter(Boolean)
    return q.length ? owned.filter((d) => q.every((w) => fold(`${d.name} ${d.class} ${d.id} ${(d.tags || []).join(' ')}`).includes(w))) : owned
  }, [owned, query])

  const [selId, setSelId] = useState(() => (owned[0] ? owned[0].id : null))
  const sel = list.find((d) => d.id === selId) || list[0] || null
  const [tabRaw, setTab] = useRemembered('jinji.tab', 'ov')
  const tab = TABS.some((t) => t.k === tabRaw) ? tabRaw : 'ov'
  const [detail, setDetail] = useState(null) // 一覧の右から開く、くわしい内容: ab(パッシブ) / tr(特性) / rl(関連)
  const [swapOpen, setSwapOpen] = useState(false) // 遺物の取替画面
  const [tabGone, setTabGone] = useState(false) // タブを切り替えるとき、いまの内容が先に出ていく
  const [sweep, setSweep] = useState(0) // タブを切り替えるたびに増やす(黄色い帯を走らせる)
  const [figOut, setFigOut] = useState(false)
  const [figKey, setFigKey] = useState(0)
  const [textKey, setTextKey] = useState(0)
  const [swapped, setSwapped] = useState(false) // キャラを切り替えた直後(左の情報をすぐ出す)
  const [gridOpen, setGridOpen] = useState(false)
  const [gridOut, setGridOut] = useState(false)
  const [opening, setOpening] = useState(!calm)
  const [leaving, setLeaving] = useState(false)
  const timers = useRef([])
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.current.push(t); return t }
  useEffect(() => { const ts = timers.current; return () => ts.forEach(clearTimeout) }, [])
  useEffect(() => { if (opening) later(() => setOpening(false), 600) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => {
    if (leaving) return
    if (calm) { onExit(); return }
    setLeaving(true)
    later(onExit, 620)
  }
  const pick = (id) => {
    if (!sel || id === sel.id || leaving) return
    if (calm) { setSelId(id); return }
    setFigOut(true)
    later(() => { setSelId(id); setFigOut(false); setFigKey((k) => k + 1); setTextKey((k) => k + 1); setSwapped(true) }, 160)
  }
  const goTab = (k) => {
    if (k === tab || tabGone || leaving) return
    setDetail(null)
    if (calm) { setTab(k); return }
    setTabGone(true)
    setSwapped(false)
    setSweep((s) => s + 1)
    later(() => { setTab(k); setTabGone(false) }, 230)
  }
  const step = (d) => {
    if (!sel || !list.length) return
    const i = list.findIndex((x) => x.id === sel.id)
    const n = list[(i + d + list.length) % list.length]
    if (n) pick(n.id)
  }
  useEffect(() => {
    const h = (e) => {
      if (e.defaultPrevented) return // キー設定(keys.js)が処理したキーは、ここでは扱わない
      if (growOpen || promoInfo) return // 全画面・虫眼鏡は、「戻る」「閉じる」ボタンを keys.js が押す
      if (statOpen) { if (e.key === 'Escape') setStatOpen(false); return }
      if (gridOpen) { if (e.key === 'Escape') closeGrid(); return }
      if (searchOpen && e.target && e.target.tagName === 'INPUT') { if (e.key === 'Escape') setSearchOpen(false); return }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }) // eslint-disable-line react-hooks/exhaustive-deps
  // キーボード: 2つの層。キャラクターの列(上下・左右でキャラを変える)→ Enter →「一覧」のタブ(上下で項目を変える)。Esc で1つ前の層(キャラクターの列)へ戻る
  const kbFree = () => !growOpen && !promoInfo && !statOpen && !gridOpen && !swapOpen && !detail && !leaving && !opening && !(searchOpen && document.activeElement && document.activeElement.tagName === 'INPUT')
  const inTabs = () => !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('.jp-tabs'))
  const inChars = () => { const a = document.activeElement; return !a || a === document.body || !!(a.closest && a.closest('.jp-list')) }
  const focusChar = (id) => setTimeout(() => { const el = listRef.current && listRef.current.querySelector(`[data-id="${id}"]`); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }) } }, 0)
  const clampStep = (d) => {
    if (!sel || !list.length) return
    const i = list.findIndex((x) => x.id === sel.id)
    const n = list[Math.max(0, Math.min(list.length - 1, i + d))]
    if (n && n.id !== sel.id) pick(n.id)
    focusChar(n ? n.id : sel.id)
  }
  const tabMove = (d) => {
    const i = TABS.findIndex((t) => t.k === tab)
    const n = TABS[Math.max(0, Math.min(TABS.length - 1, i + d))]
    if (n && n.k !== tab) goTab(n.k)
    setTimeout(() => { const el = document.querySelector(`[data-testid="jp-tab-${n.k}"]`); if (el) el.focus({ preventScroll: true }) }, 0)
  }
  useHotkey('nav.up', () => (!kbFree() || !c ? false : inTabs() ? (tabMove(-1), true) : inChars() ? (clampStep(-1), true) : false))
  useHotkey('nav.down', () => (!kbFree() || !c ? false : inTabs() ? (tabMove(1), true) : inChars() ? (clampStep(1), true) : false))
  useHotkey('nav.left', () => (!kbFree() || !c ? false : inTabs() ? true : inChars() ? (clampStep(-1), true) : false))
  useHotkey('nav.right', () => (!kbFree() || !c ? false : inTabs() ? true : inChars() ? (clampStep(1), true) : false))
  const inPage = () => !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('.jp-page, .jp-sum'))
  // Q・E: キャラクターの列では、左右のキャラへ / ページのタブ・ページの中では、前後のページへ
  const qe = (d) => { if (!kbFree() || !c) return false; if (inTabs() || inPage()) { tabMove(d); return true } if (inChars()) { clampStep(d); return true } return false }
  useHotkey('nav.tabPrev', () => qe(-1))
  useHotkey('nav.tabNext', () => qe(1))
  useHotkey('nav.confirm', () => {
    if (!kbFree() || !c) return false
    if (inTabs()) { setTimeout(() => { const f = document.querySelector('.jp-page [data-first], .jp-sum [data-first]'); if (f) f.focus({ preventScroll: true }) }, 280); return false } // 次の層(ページの中)へ。タブは、ふつうに押される
    if (!inChars()) return false
    const el = document.querySelector(`[data-testid="jp-tab-${tab}"]`)
    if (el) el.focus({ preventScroll: true })
    return true
  })
  const backLayer = () => {
    if (!kbFree() || !c) return false
    if (inPage()) { const el = document.querySelector(`[data-testid="jp-tab-${tab}"]`); if (el) el.focus({ preventScroll: true }); return true } // ページの中 → ページのタブ
    if (!inTabs()) return false
    focusChar(c.id); return true // ページのタブ → キャラクターの列(押す前のキャラに、カーソルが戻る)
  }
  useHotkey('nav.close', backLayer)
  useHotkey('nav.back', backLayer)
  const closeGrid = () => { setGridOut(true); later(() => { setGridOpen(false); setGridOut(false) }, 200) }

  // 選んだキャラが見えるように、列を動かす
  const listRef = useRef(null)
  useEffect(() => {
    const el = listRef.current && sel ? listRef.current.querySelector(`[data-id="${sel.id}"]`) : null
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [sel && sel.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const c = sel
  const count = c ? ownedMap[c.id] || 0 : 0
  const sigN = c ? sigMap[c.id] || 0 : 0
  const enhLv = c ? enhMap[c.id] || 0 : 0
  const [grBusy, setGrBusy] = useState(false)
  const [grMsg, setGrMsg] = useState('')
  const lv = c ? Math.max(START_LEVEL, Math.min(maxLevel(), lvMap[c.id] || START_LEVEL)) : START_LEVEL
  const promoN = c ? Math.min(MAX_PROMO, promoMap[c.id] || 0) : 0
  const lvCap = capOf(promoN)
  const promoHave = materials.promo || 0, credit = materials.credit || 0
  const expNow = c ? Math.max(0, expMap[c.id] ?? cumExp(lv)) : 0 // 合計EXP
  const lvExpNow = Math.max(0, Math.min(expNow, cumExp(lvCap)) - cumExp(lv)), lvExpNeed = lv >= maxLevel() ? 0 : cumExp(Math.min(lv + 1, 50)) - cumExp(lv) // いまのレベルの中の進み具合
  const hasExpItem = EXP_ITEMS.some((it) => (materials[it.id] || 0) > 0)
  const skillLv = c ? Math.max(1, Math.min(MAX_SKILL_LV, skillMap[c.id] || 1)) : 1
  const skCap = skillCap(lv) // スキルレベルの上限は、キャラクターレベルで決まる(Lv10ごとに+2、最大10)
  const skAtCap = skillLv >= skCap
  const atCap = lv >= lvCap
  const growth = async (fn) => { if (grBusy) return; setGrBusy(true); setGrMsg(''); try { await fn() } catch (e) { setGrMsg(e.message || '失敗しました') } finally { setGrBusy(false) } }
  const [enhBusy, setEnhBusy] = useState(false)
  const [enhMsg, setEnhMsg] = useState('')
  const doEnhance = async () => {
    if (!c || enhBusy || !onEnhance) return
    setEnhBusy(true); setEnhMsg('')
    try { await onEnhance(c.id) } catch (e) { setEnhMsg(e.message || '強化できませんでした') } finally { setEnhBusy(false) }
  }
  const tabDef = TABS.find((t) => t.k === tab) || TABS[0]
  const dark = tab === 'ov' && detail === 'rl'
  const relInv = useRelicInv() // 遺物を付け替えたら、画面を更新する
  const relicName = c ? c.relic || null : null // キャラ本来のセット遺物(ある場合)
  const relic = relicName ? RELICS[relicName] : null
  const relicCount = c ? equippedOf(c.id, relInv).length : 0
  const [statOpen, setStatOpen] = useState(false)
  const [growOpen, setGrowOpen] = useState(false) // レベルアップ・昇進の全画面
  const [promoInfo, setPromoInfo] = useState(false) // 昇進の進捗(虫眼鏡)
  const sb = c ? statBreakdown(c, equippedOf(c.id, relInv), (enhMap && enhMap[c.id]) || 0) : null
  const rel = c ? collectRelated(c) : { units: [], spells: [] }
  const relCount = rel.units.length + rel.spells.length
  const vars = c ? { '--rc': rarityColor(c), '--rbg': rarityBg(c), '--tc': tone(c) } : {}
  const figPos = desktop
    ? (tab === 'ov' ? { left: 'calc(52% - 330px)', top: 330, width: 660, height: 960 } : { left: 'calc(30% - 310px)', top: 340, width: 620, height: 920 })
    : { left: 'calc(50% - 260px)', top: 560, width: 520, height: 660 }
  const infoPos = desktop ? { left: 120, top: 310 } : {}

  const showStat = (k) => {
    const v = (grownStats(c) || c.stats)[k]
    return v ?? STAT_DEFAULT[k] ?? null
  }

  const infoBlock = c && (
    <div className={`jp-info${tabGone ? ' gone' : ''}${swapped ? ' sw' : ''}`} style={{ ...infoPos, ...vars }} key={`i${textKey}`}>
      <div className="row1">
        <div className="jp-cls" aria-label={c.class}>{CLASS_ICON[c.class] ? <img src={CLASS_ICON[c.class]} alt="" draggable={false} /> : c.class.slice(0, 1)}</div>
        <div className="jp-nm"><b>{c.name}</b><Pips rarity={c.rarity} /></div>
      </div>
      {c.tags?.length > 0 && <div className="jp-ft" data-testid="jp-feature-tags" aria-label="得意なこと・特徴">{c.tags.map((t) => <span key={t} className={ROLE_TAGS.includes(t) ? 'role' : ''}>{t}</span>)}</div>}
      <div className="jp-tags">
        {(c.passives || []).filter((p) => typeof p === 'string').slice(0, 3).map((p) => <span key={p}>{passiveLabel(p)}</span>)}
        <span>{c.class}</span>
        {RARITY[c.rarity] && <span>{RARITY[c.rarity].label}</span>}
      </div>
      <div className="jp-bar tap" data-testid="jp-stat-open" role="button" tabIndex={0} onClick={() => setStatOpen(true)} onKeyDown={(e) => { if (e.key === 'Enter') setStatOpen(true) }}>能力値<em>詳細 ›</em></div>
      <div className="jp-stats tap" role="button" tabIndex={0} onClick={() => setStatOpen(true)}>
        {['atk', 'hp', 'def', 'spd'].map((k) => (
          <div key={k}><div className="ic"><StatIcon stat={k} /></div><small>{STAT_LABEL[k]}</small><b>{sb[k].base}{sb[k].extra ? <u>{sb[k].extra > 0 ? '+' : ''}{sb[k].extra}</u> : null}</b></div>
        ))}
      </div>
      <div className="jp-mini">
        {['mag', 'critRate', 'critDmg', 'dmgResist'].map((k) => {
          const v = k === 'mag' && c.stats.mag == null && c.skill?.stat === 'mag' ? 0 : showStat(k)
          return <div key={k}><span><StatIcon stat={k} style={{ fontSize: '1em', verticalAlign: '-0.14em', marginRight: 4 }} />{STAT_LABEL[k]}</span><b>{v == null ? '-' : v}{v != null && (k === 'critRate' || k === 'critDmg') ? '%' : ''}{sb[k]?.extra ? <u>{sb[k].extra > 0 ? '+' : ''}{sb[k].extra}{k === 'critRate' || k === 'critDmg' ? '%' : ''}</u> : null}</b></div>
        })}
      </div>
      <div className="jp-bar" style={{ marginTop: 18 }}>スキル</div>
      <div className="jp-skills">
        <div className="jp-sk"><div className="c">⚔</div><small>{c.skill.name}</small></div>
        {(c.passives || []).slice(0, 3).map((p, i) => (
          <div className="jp-sk" key={i}><div className="c">✦</div><small>{passiveLabel(p)}</small></div>
        ))}
      </div>
      <div className="jp-skpills">
        <span>{c.skill.name}</span>
        {c.traits && c.traits[0] && <span>{c.traits[0].name}</span>}
        {c.accelerate && <span>{c.accelerate.name || 'アクセラレート'}</span>}
      </div>
    </div>
  )

  const yel = c && (
    <div className={`jp-sum${tabGone ? ' gone' : ''}`} style={vars} data-testid="jp-sum">
      <div className="jp-sum-h">{RARITY[c.rarity]?.label || c.rarity}<span className="pp">{'◆'.repeat(PIPS[c.rarity] || 0)}</span><em>署名 ×{sigN}</em></div>
      <LevelBar lv={lv} cap={lvCap} frac={levelFrac(expNow, lvCap)} onInfo={() => setPromoInfo(true)} />
      <button type="button" className="jg-open" data-testid="jp-growth-open" onClick={() => setGrowOpen(true)}>{atCap && lv < maxLevel() ? '昇進' : 'レベルアップ'}</button>
      <div className="jp-sum-rows">
        <button type="button" className="jp-sum-r" data-first data-testid="sum-talent" onClick={() => goTab('tl')}><small>天賦</small><b>スキルLv.{skillLv}</b></button>
        <button type="button" className="jp-sum-r" data-testid="sum-equip" onClick={() => goTab('eq')}><small>装備</small><b>{relicCount}/{PART_IDS.length}</b></button>
        <button type="button" className="jp-sum-r" data-testid="sum-potential" onClick={() => goTab('pt')}><small>潜在レベル</small><b>Lv.0</b></button>
      </div>
      <div className="jp-sum-d">
        <button type="button" data-testid="detail-ab" onClick={() => setDetail('ab')}>パッシブ<b>{(c.passives || []).length}</b></button>
        <button type="button" data-testid="detail-tr" onClick={() => setDetail('tr')}>特性<b>{(c.traits || []).length + (c.accelerate ? 1 : 0)}</b></button>
        <button type="button" data-testid="detail-rl" onClick={() => setDetail('rl')}>関連<b>{relCount}</b></button>
      </div>
      <div className="jp-sum-e" data-testid="jp-growth">
        <div data-testid="jp-skill">スキル <b>Lv.{skillLv}</b><small>/{skCap}(最大{MAX_SKILL_LV})</small></div>
        <button type="button" data-testid="jp-skillup" disabled={grBusy || !onSkillUp || skAtCap || (materials[skillCost(skillLv).item] || 0) < skillCost(skillLv).n || credit < skillCost(skillLv).credit} onClick={() => growth(() => onSkillUp(c.id, 1))}>{skillLv >= MAX_SKILL_LV ? 'スキル最大レベル' : skAtCap ? `スキルLv${skCap}(上限)` : `スキルレベルアップ(${itemName(skillCost(skillLv).item)} ${skillCost(skillLv).n} + クレジット ${skillCost(skillLv).credit.toLocaleString('ja-JP')})`}</button>
        {skAtCap && skillLv < MAX_SKILL_LV && <small className="m">キャラクターのレベルを上げると、スキルをさらに上げられます</small>}
        <details className="jg-more"><summary>素材の合成・所持</summary>
        <button type="button" data-testid="jp-craft1" disabled={grBusy || !onCraft || (materials.skill1 || 0) < CRAFT_RATE} onClick={() => growth(() => onCraft('skill1', 1))}>合成: 初級{CRAFT_RATE}→中級1</button>
        <button type="button" data-testid="jp-craft2" disabled={grBusy || !onCraft || (materials.skill2 || 0) < CRAFT_RATE} onClick={() => growth(() => onCraft('skill2', 1))}>合成: 中級{CRAFT_RATE}→上級1</button>
        <small className="m" data-testid="jp-have">所持: {['exp1', 'exp2', 'exp3', 'skill1', 'skill2', 'skill3', 'promo', 'credit'].map((k) => `${itemName(k)} ${(materials[k] || 0).toLocaleString('ja-JP')}`).join(' / ')}{grMsg ? ` ・ ${grMsg}` : ''}</small>
        </details>
      </div>
      <div className="jp-sum-e">
        <div>強化 <b>Lv.{enhLv}</b><small>全ステータス +{enhLv * 10}</small></div>
        <button type="button" data-testid="jp-enhance" disabled={enhBusy || !onEnhance || sigN < 100} onClick={doEnhance}>強化する(署名100)</button>
        {(enhMsg || sigN < 100) && <small className="m">{enhMsg || `あと${100 - sigN}個`}</small>}
      </div>
    </div>
  )

  const AbilityRow = ({ head, tag, desc }) => (
    <div className="jp-row"><div className="hd"><i>○</i>{head}{tag && <span className="tg">{tag}</span>}</div>{desc && <p style={{ whiteSpace: 'pre-line' }}>{desc}</p>}</div>
  )
  const modText = (m) => `${STAT_LABEL[m.stat] || m.stat}  ${m.pct != null ? `+${m.pct}%` : `+${m.flat}`}`

  // 天賦: スキルと、能力・特性を見て、スキルレベルを上げる。スキルレベルは、スキルの倍率と、能力のダメージ数値に効く
  const skillMax = skillLv >= MAX_SKILL_LV
  const rateNow = skillRate(skillLv), rateNext = skillRate(Math.min(MAX_SKILL_LV, skillLv + 1))
  const skCost = skillCost(skillLv)
  const skHave = materials[skCost.item] || 0
  const skLack = skHave < skCost.n || credit < skCost.credit
  const skPct = (rate) => Math.round(c.skill.mult * rate * 1000) / 10
  const skSentence = (rate) => `${DMG_TYPE[c.skill.type] || c.skill.type}ダメージ(${c.skill.stat === 'mag' ? '魔力' : '攻撃力'}の${skPct(rate)}%分${c.skill.add ? ` +${c.skill.add}` : ''})`
  const TalentRow = ({ head, tag, desc }) => {
    const now = scaleDamageDesc(desc, rateNow), next = skillMax ? now : scaleDamageDesc(desc, rateNext)
    return (
      <div className="tl-row"><div className="hd">{head}{tag && <span className="tg">{tag}</span>}</div>
        {now && <p>{hiDamage(now)}</p>}
        {!skillMax && next !== now && <p className="nx">Lv.{skillLv + 1}: {hiDamage(next)}</p>}
      </div>
    )
  }
  const talentPage = c && (
    <div className={`jp-page tl${tabGone ? ' gone' : ''}`} data-testid="jp-page-tl">
      <div className="jp-ph">天賦<em>スキル Lv.{skillLv}<small>/{skCap}</small></em></div>
      <div className="tl-box" data-testid="tl-skill">
        <div className="hd">{c.skill.name}<span className="tg">スキル</span><span className="lv">Lv.{skillLv}{!skillMax && <i>+1</i>}</span></div>
        <div className="tl-cmp">
          <div><small>いま Lv.{skillLv}</small><p>{skSentence(rateNow).split(/(\d+(?:\.\d+)?%)/).map((x, i) => (i % 2 ? <b key={i} className="tl-n">{x}</b> : x))}</p></div>
          {!skillMax && <div className="nx"><small>次のレベル Lv.{skillLv + 1}</small><p>{skSentence(rateNext).split(/(\d+(?:\.\d+)?%)/).map((x, i) => (i % 2 ? <b key={i} className="tl-n">{x}</b> : x))}</p></div>}
        </div>
        <div className="tl-up">
          {skillMax ? <div className="tl-max">スキルは最大レベルです</div> : skAtCap ? <div className="tl-max" data-testid="tl-cap">キャラクターのレベルを上げると、スキルをさらに上げられます(いまの上限 Lv.{skCap})</div> : (
            <>
              <div className="tl-cost"><span>消費素材</span>
                <b className={skHave < skCost.n ? 'lack' : ''}>{itemName(skCost.item)} {skHave.toLocaleString('ja-JP')}/{skCost.n}</b>
                <b className={credit < skCost.credit ? 'lack' : ''}>クレジット {credit.toLocaleString('ja-JP')}/{skCost.credit.toLocaleString('ja-JP')}</b></div>
              <button type="button" data-testid="tl-skillup" disabled={grBusy || !onSkillUp || skLack} onClick={() => growth(() => onSkillUp(c.id, 1))}>レベルアップ</button>
            </>
          )}
          {grMsg && <small className="m">{grMsg}</small>}
        </div>
      </div>
      <div className="tl-sec">能力・特性<small>数字は、いまのスキルレベルの値です</small></div>
      {(c.passives || []).length === 0 && (c.traits || []).length === 0 && !c.accelerate && <div className="tl-row"><p>能力・特性はありません。</p></div>}
      {(c.passives || []).map((p, i) => <TalentRow key={'p' + i} head={passiveLabel(p)} tag={triggerLabel(p)} desc={passiveDesc(p)} />)}
      {(c.traits || []).map((t) => <TalentRow key={t.id} head={t.name} tag={`MP${t.cost}`} desc={`${t.desc || ''}${t.repeatable ? ' ※1ターンに複数回使える' : ''}`} />)}
      {c.accelerate && <TalentRow head={<AccelHead speed={c.accelerate.speed} name={c.accelerate.name} />} tag={`MP${c.accelerate.cost}`} desc={`${c.accelerate.desc || ''}(速度 ${c.accelerate.speed})`} />}
    </div>
  )

  let pane = null
  if (c && tab === 'ov' && detail === 'ab') {
    pane = (
      <div className={`jp-pane${tabGone ? ' gone' : ''}`}>
        <div className="jp-ph">{c.name}<em>パッシブ {(c.passives || []).length}</em></div>
        <div className="jp-hi">{c.skill.name}<b>×{Math.round(c.skill.mult * skillRate(skillLv) * 100) / 100}</b></div>
        <div className="jp-row"><p>{DMG_TYPE[c.skill.type] || c.skill.type}ダメージ(参照: {c.skill.stat === 'mag' ? '魔力' : '攻撃力'} ×{c.skill.mult}{c.skill.add ? ` +${c.skill.add}` : ''})</p></div>
        {(c.passives || []).length === 0 && <div className="jp-empty">パッシブはありません。</div>}
        {(c.passives || []).map((p, i) => <AbilityRow key={i} head={passiveLabel(p)} tag={triggerLabel(p)} desc={passiveDesc(p)} />)}
      </div>
    )
  } else if (c && tab === 'ov' && detail === 'tr') {
    pane = (
      <div className={`jp-pane${tabGone ? ' gone' : ''}`}>
        <div className="jp-ph">特性<em>{(c.traits || []).length + (c.accelerate ? 1 : 0)}</em></div>
        {(c.traits || []).length === 0 && <div className="jp-row"><p>特性はありません。</p></div>}
        {(c.traits || []).map((t) => <AbilityRow key={t.id} head={t.name} tag={`MP${t.cost}`} desc={`${t.desc || ''}${t.repeatable ? ' ※1ターンに複数回使える' : ''}`} />)}
        {c.accelerate && (
          <>
            <div className="jp-sec">アクセラレート</div>
            <AbilityRow head={<AccelHead speed={c.accelerate.speed} name={c.accelerate.name} />} tag={`MP${c.accelerate.cost}`} desc={`${c.accelerate.desc || ''}(速度 ${c.accelerate.speed})`} />
          </>
        )}
        <div className="jp-sec">その他</div>
        <div className="jp-row"><p>{c.type ? `タイプ: ${c.type} ・ ` : ''}進化: {c.evolvable === false ? 'できない' : 'できる'}{c.countdown != null ? ` ・ カウントダウン: ${c.countdown}` : ''}{c.amulet ? ' ・ アミュレット' : ''}</p></div>
      </div>
    )
  } else if (c && tab === 'ov' && detail === 'rl') {
    pane = (
      <div className={`jp-pane${tabGone ? ' gone' : ''}`}>
        <div className="jp-ph">関連<em>{relCount}</em></div>
        {relCount === 0 && <div className="jp-empty">このキャラに関連する、召喚キャラ・スペルはありません。</div>}
        {rel.units.length > 0 && <div className="jp-sec" style={{ color: '#fff' }}>召喚・変身するキャラ</div>}
        <div className="jp-rl">
          {rel.units.map((u) => (
            <div className="jp-rc" key={u.id} style={{ '--tc': tone(u) }}>
              <div className="pl"><Emblem seed={u.id} /></div>
              <b>{u.name}</b><small>{u.class}{u.stats ? ` ・ 攻${u.stats.atk}` : ''}</small>
            </div>
          ))}
        </div>
        {rel.spells.length > 0 && <div className="jp-sec" style={{ color: '#fff' }}>使えるようになるスペル</div>}
        {rel.spells.map((s) => <AbilityRow key={s.id} head={`✦${s.name}`} tag={`MP${s.cost}`} desc={s.desc} />)}
      </div>
    )
  }

  if (pane) pane = <div className="jp-pane-wrap">{pane}<button type="button" className="jp-pane-x" onClick={() => setDetail(null)} aria-label="閉じる" data-testid="detail-close"><IconClose /></button></div>
  const pct = ALL_CHARACTERS.length ? Math.round((owned.length / ALL_CHARACTERS.length) * 100) : 0
  const cols = desktop ? 16 : 9
  const rows = desktop ? 9 : 16

  return (
    <div className={`jp theme-light${desktop ? '' : ' p'}${dark ? ' dk' : ''}${leaving ? ' leaving' : ''}`} data-testid="jinji" role="dialog" aria-label="人事">
      <style>{CSS}</style>
      <div className="jp-stage" style={{ width: sw, height: sh, transform: `translate(-50%, -50%) scale(${scale})` }}>
        <div className="jp-bg" />
        <div className="jp-dark" />

        <div className="jp-top">
          <div className="jp-crumb"><IconAgents />{c ? c.name : '人事'}<small>/ {tabDef.label === '一覧' ? '一覧' : tabDef.label}</small></div>
          <button type="button" className="jp-pill" onClick={() => setGridOpen(true)} data-testid="jp-grid-open">▦ 所持一覧</button>
          <button type="button" className="jp-x" style={desktop ? undefined : { marginLeft: 'auto' }} onClick={close} aria-label="閉じる" data-testid="jp-close"><IconClose /></button>
        </div>

        <div className="jp-list" ref={listRef}>
          {list.map((d, i) => (
            <button key={d.id} type="button" data-id={d.id} data-testid={`jp-av-${d.id}`} className={`jp-av${c && d.id === c.id ? ' on' : ''}`} style={{ '--i': Math.min(i, 8), '--rc': rarityColor(d), '--rbg': rarityBg(d), '--tc': tone(d) }} onClick={() => pick(d.id)} aria-label={d.name}>
              <span className="ring"><Emblem seed={d.id} zoom={2.2} /></span>
              {enhMap[d.id] > 0 && <span className="tag">Lv.{enhMap[d.id]}</span>}
            </button>
          ))}
        </div>

        {!c && <div className="jp-none">{owned.length === 0 ? <>所持しているキャラがいません。<br />ガチャで仲間を迎えましょう。</> : '見つかりませんでした。'}</div>}

        {c && (
          <div className="jp-fig" style={{ ...figPos, ...vars }}>
            <div className={`jp-fig-in${figOut ? ' out' : ''}`} key={`f${figKey}`}>
              <i className="slab a" /><i className="slab b" /><i className="slab c" />
              <div className="floor" />
              <div className={`plate${c.rarity === 'legend' ? ' leg' : ''}${artOf(c.id) ? ' has-art' : ''}`}><Emblem seed={c.id} /><i /></div>
            </div>
          </div>
        )}

        {c && tab === 'ov' && infoBlock}
        {c && tab === 'ov' && yel}
        {c && tab === 'tl' && talentPage}
        {c && tab === 'eq' && <EquipPage c={c} inv={relInv} relicName={relicName} relic={relic} gone={tabGone} onSwap={() => setSwapOpen(true)} />}
        {c && tab === 'pt' && <PotentialPage gone={tabGone} />}
        {pane}
        {swapOpen && c && <SwapOverlay c={c} inv={relInv} onClose={() => setSwapOpen(false)} />}
        {growOpen && c && <GrowthScreen c={c} lv={lv} promoN={promoN} expNow={expNow} materials={materials} onLevelUp={onLevelUp} onPromote={onPromote} onFarm={onFarm} onClose={() => setGrowOpen(false)} />}
        {promoInfo && c && <PromoInfo c={c} promoN={promoN} lv={lv} materials={materials} onClose={() => setPromoInfo(false)} />}
        {statOpen && c && <StatDetail c={c} sb={sb} enh={enhLv} onClose={() => setStatOpen(false)} />}

        {c && (
          <div className="jp-tabs">
            {TABS.map((t, i) => (
              <button key={t.k} type="button" className={`jp-tab${t.k === tab ? ' on' : ''}`} style={{ '--i': i }} onClick={() => goTab(t.k)} aria-label={t.label} aria-pressed={t.k === tab} data-testid={`jp-tab-${t.k}`}>
                <span aria-hidden="true">{t.glyph}</span><small>{t.label}</small>
              </button>
            ))}
          </div>
        )}
        {sweep > 0 && <><i className="jp-sweepbar" key={`s${sweep}`} /><i className="jp-sweepbar b" key={`t${sweep}`} /></>}

        <div className="jp-tools">
          <button type="button" className="jp-tool" onClick={() => setGridOpen(true)} aria-label="所持一覧">▦</button>
          <button type="button" className={`jp-tool${searchOpen ? ' on' : ''}`} onClick={() => { setSearchOpen(!searchOpen); if (searchOpen) setQuery('') }} aria-label="さがす">⌕</button>
          {searchOpen && <input className="jp-search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="名前・クラス・タグ" aria-label="さがす" />}
          <div className="jp-pct" title="所持キャラ / 全キャラ">◔ {pct}%</div>
        </div>

        {gridOpen && (
          <div className={`jp-grid${gridOut ? ' out' : ''}`} data-testid="jp-grid" role="dialog" aria-label="所持一覧">
            <h3>所持一覧 {owned.length} / {ALL_CHARACTERS.length}</h3>
            <div className="jp-gc">
              {owned.map((d, i) => (
                <button key={d.id} type="button" className={`jp-gcard${c && d.id === c.id ? ' on' : ''}`} style={{ '--i': i, '--rc': rarityColor(d), '--rbg': rarityBg(d), '--tc': tone(d) }} onClick={() => { pick(d.id); closeGrid() }}>
                  <div className="pl"><Emblem seed={d.id} />{enhMap[d.id] > 0 && <span className="ct">Lv.{enhMap[d.id]}</span>}</div>
                  <span>{d.name}</span>
                </button>
              ))}
            </div>
            <button type="button" className="jp-x" style={{ position: 'absolute', right: 56, top: 36 }} onClick={closeGrid} aria-label="一覧を閉じる"><IconClose /></button>
          </div>
        )}
      </div>
      {(opening || leaving) && !calm && <Tiles key={leaving ? 'c' : 'o'} cols={cols} rows={rows} close={leaving} />}
    </div>
  )
}
