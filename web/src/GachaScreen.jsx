import { useEffect, useMemo, useRef, useState } from 'react'
import { C, FONT, DISPLAY, useRemembered } from './ui.js'
import { RARITY } from './CodexScreen.jsx'
import { IconClose, IconGem } from './icons.jsx'
import { showRewards } from './RewardScreen.jsx'
import { ALL_CHARACTERS } from './battle/characters/index.js'
import { fetchGachaHistory } from './api.js'

const IconCheck = (p) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
)

// ガチャ画面。参考: エンドフィールドの「人材発掘」
//   全画面のバナー: 左上に名前と説明・左下に「排出率・詳細」・右下に「1回ガチャ」「10回ガチャ」 → 引くと結果が一覧で出る(1体ずつ順番に)
// 排出率の数字は、サーバー(server/gacha.js)と同じにしておく(表示だけ。抽選はサーバーがやる)

const RATES = [['legend', '1.5%'], ['gold', '6%'], ['silver', '25%'], ['bronze', '67.5%']]

const CSS = `
.gc { position: fixed; inset: 0; z-index: 20; display: flex; flex-direction: column; color: ${C.ink}; font-family: ${FONT}; overflow: hidden; background: #0a0a0c; animation: gc-fade 0.25s ease-out backwards; }
.gc.leaving { animation: gc-fadeout 0.2s ease-in forwards; }
@keyframes gc-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes gc-fadeout { from { opacity: 1; } to { opacity: 0; } }
@keyframes gc-up { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: none; } }
@keyframes gc-left { from { opacity: 0; transform: translateX(-50px); } to { opacity: 1; transform: none; } }
@keyframes gc-right { from { opacity: 0; transform: translateX(50px); } to { opacity: 1; transform: none; } }
/* 背景の黄色い帯・マーク: 元の傾きや位置、透明度(--o / --mo)を保ったまま動かす(保たないと、動きの最中だけ、まっすぐ・まぶしくなって、終わると切り替わる) */
@keyframes gc-band { from { opacity: 0; transform: translateX(60px) skewX(-24deg); } to { opacity: var(--o, 0.5); transform: skewX(-24deg); } }
@keyframes gc-pop { from { opacity: 0; transform: scale(0.8) translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes gc-glow { 0%, 100% { box-shadow: 0 0 10px rgba(232,121,249,0.35); } 50% { box-shadow: 0 0 22px rgba(232,121,249,0.8); } }
@keyframes gc-spin { to { transform: rotate(360deg); } }

/* 背景: 暗い地に、黄色の斜めの帯と大きな文字 */
.gc-bg { position: absolute; inset: 0; pointer-events: none; overflow: hidden;
  background: radial-gradient(ellipse at 72% 38%, #2b2f18 0%, #14150d 40%, #0a0a0c 75%); }
.gc-bg i { position: absolute; background: ${C.player}; transform: skewX(-24deg); opacity: 0.9; }
.gc-bg i:nth-child(1) { right: 12%; top: -10%; width: 7vw; height: 130%; opacity: 0.16; --o: 0.16; animation: gc-band 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.gc-bg i:nth-child(2) { right: 26%; top: -10%; width: 2.2vw; height: 130%; opacity: 0.5; --o: 0.5; animation: gc-band 0.9s 0.1s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.gc-bg i:nth-child(3) { right: 3%; top: -10%; width: 14vw; height: 130%; opacity: 0.07; --o: 0.07; animation: gc-band 0.9s 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
/* 上の行と中身だけを、背景より手前に出す。確認(.gk)・演出(.gs)・報酬一覧(.gl)・排出率(.gc-back)は、自分の指定(position: fixed)のまま */
.gc > .gc-top, .gc > .gc-main { position: relative; z-index: 1; }

.gc-top { display: flex; align-items: center; gap: 14px; padding: 14px 20px 6px; padding-top: calc(14px + env(safe-area-inset-top)); }
.gc-title { white-space: nowrap; font-family: ${DISPLAY}; font-weight: 600; font-size: 18px; letter-spacing: 0.08em; color: ${C.mute}; font-style: italic; }
.gc-title b { color: ${C.ink}; font-style: normal; margin-left: 6px; }
.gc-cur { margin-left: auto; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; justify-content: flex-end; }
.gc-gems { margin-left: 0; display: inline-flex; align-items: center; gap: 8px; padding: 5px 16px; background: rgba(255,255,255,0.1); font-family: ${DISPLAY}; font-weight: 600; font-size: 17px; }
.gc-gems svg { color: ${C.player}; } .gc-gems small { font-size: 12px; font-weight: 600; color: ${C.mute}; margin-right: 2px; }
.gc-plus { width: 24px; height: 24px; min-height: 0; padding: 0; margin-left: 4px; border: 0; border-radius: 50%; background: ${C.player}; color: #111; font-weight: 800; font-size: 16px; line-height: 1; display: grid; place-items: center; cursor: pointer; } .gc-plus:disabled { opacity: 0.4; cursor: default; } .gc-plus:hover:not(:disabled), .gc-plus:focus-visible { background: #fff; outline: none; }
.gc-sidehd { align-self: center; font-size: 13px; font-weight: 800; color: ${C.mute}; letter-spacing: 0.1em; }
.gc-mtabs { display: flex; gap: 6px; padding: 10px 16px 0; background: #e3e3e6; } .gc-mtabs button { min-height: 0; padding: 8px 14px; border: 0; background: transparent; color: #55555c; font-size: 13px; font-weight: 700; cursor: pointer; } .gc-mtabs button.on { background: #f1f1f2; color: #111; box-shadow: inset 0 3px 0 ${C.player}; }
.gc-modal.wide { width: min(720px, 94vw); }
.gc-note { font-size: 12px; line-height: 1.7; color: #55555c; margin-bottom: 8px; }
.gc-hist { width: 100%; border-collapse: collapse; font-size: 13px; } .gc-hist th { text-align: left; background: #dcdcdf; padding: 6px 10px; } .gc-hist td { padding: 8px 10px; border-bottom: 1px solid #c9c9ce; } .gc-hist .empty { text-align: center; color: #77777e; padding: 24px 0; }
.gc-num { width: 100%; margin: 10px 0; padding: 10px 12px; font-size: 16px; border: 2px solid #3a3a3e; background: #fff; color: #111; }
.gc-bl { font-size: 14px; margin-bottom: 12px; } .gc-bl b { font-family: ${DISPLAY}; font-size: 17px; }
.gc-exbtns { display: flex; gap: 10px; justify-content: flex-end; } .gc-sub.dk, .gc-sub.ok { background: #2a2a2e; color: #fff; padding: 10px 22px; } .gc-sub.ok { background: ${C.player}; color: #111; } .gc-sub:disabled { opacity: 0.4; cursor: default; }
.gc-pityline { margin-top: 14px; font-size: 15px; font-weight: 700; color: #d6d6dc; } .gc-pityline em { font-style: normal; color: ${C.player}; }
.gc-info { align-self: flex-end; text-align: right; } .gc-tabs { position: absolute; left: 24px; top: 24px; flex-direction: column; gap: 8px; margin: 0; z-index: 2; animation: gc-left 0.5s 0.1s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; } .gc-lines { text-align: left; display: inline-block; }
.gc-close { width: 40px; height: 40px; border-radius: 50%; border: 0; background: #f2f2f3; color: #1c1c1f; font-size: 24px; display: grid; place-items: center; cursor: pointer; padding: 0; min-height: 0; transition: background 0.15s, transform 0.15s; }
.gc-close:hover, .gc-close:focus-visible { background: ${C.player}; transform: rotate(90deg); outline: none; }

.gc-main { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: space-between; padding: 14px 4vw calc(16px + env(safe-area-inset-bottom)) 24px; }
.gc-info { max-width: 460px; animation: gc-right 0.5s 0.1s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.gc-tabs { display: flex; gap: 6px; margin-bottom: 12px; }
.gc-tabs button { padding: 12px 22px; text-align: left; min-width: 96px; border: 1px solid ${C.line}; background: transparent; color: ${C.mute}; font-weight: 700; font-size: 14px; cursor: pointer; }
.gc-tabs button.on { background: ${C.player}; color: #111; border-color: ${C.player}; }
.gc-tabs button:disabled { opacity: 0.5; cursor: default; }
.gc-rot { margin-top: 10px; font-size: 15px; font-weight: 700; color: #fff; } .gc-rot small { display: block; margin-top: 2px; font-size: 12px; color: ${C.mute}; font-weight: 400; }
.gc-tag { display: inline-block; padding: 2px 10px; background: ${C.player}; color: #111; font-family: ${DISPLAY}; font-weight: 700; font-size: 12px; letter-spacing: 0.12em; }
.gc-name { margin: 8px 0 0; font-family: ${DISPLAY}; font-weight: 700; font-size: clamp(34px, 6vw, 64px); letter-spacing: 0.04em; line-height: 1.1; border-bottom: 4px solid ${C.player}; display: inline-block; padding-right: 24px; }
.gc-lines { margin: 14px 0 0; padding: 0; list-style: none; font-size: 14px; line-height: 1.9; color: #d6d6dc; }
.gc-lines li::before { content: '■'; color: ${C.player}; font-size: 9px; margin-right: 8px; vertical-align: 2px; }
.gc-lines em { font-style: normal; color: ${C.player}; font-weight: 700; }
.gc-bar { margin-top: 14px; width: min(100%, 340px); }
.gc-bar small { display: flex; justify-content: space-between; font-size: 11px; color: ${C.mute}; letter-spacing: 0.06em; }
.gc-bar div { margin-top: 4px; height: 6px; background: rgba(255,255,255,0.12); }
.gc-bar div i { display: block; height: 100%; background: ${C.player}; transition: width 0.5s; }

.gc-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.gc-side { display: flex; gap: 10px; animation: gc-left 0.5s 0.25s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.gc-sub { padding: 9px 18px; border: 0; background: rgba(255,255,255,0.12); color: #f1f1f2; font-family: ${FONT}; font-size: 13px; font-weight: 600; cursor: pointer; min-height: 0; transition: background 0.15s, color 0.15s; }
.gc-sub:hover, .gc-sub:focus-visible { background: #f2f2f3; color: #111; outline: none; }
.gc-btns { display: flex; gap: 10px; animation: gc-up 0.5s 0.3s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.gc-pull { display: inline-flex; align-items: center; gap: 12px; min-width: 190px; padding: 0 0 0 16px; height: 52px; border: 0; background: #f2f2f3; color: #111; font-family: ${FONT}; font-size: 16px; font-weight: 700; cursor: pointer; transition: transform 0.15s, background 0.15s; clip-path: polygon(12px 0, 100% 0, 100% 100%, 0 100%, 0 12px); }
.gc-pull .n { font-family: ${DISPLAY}; font-weight: 700; font-size: 24px; }
.gc-pull .cost { margin-left: auto; align-self: stretch; display: inline-flex; align-items: center; gap: 6px; padding: 0 16px; background: rgba(0,0,0,0.12); font-family: ${DISPLAY}; font-weight: 600; font-size: 15px; }
.gc-pull.hot { background: ${C.player}; }
.gc-pull span { white-space: nowrap; }
.gc-pull:hover:not(:disabled), .gc-pull:focus-visible { transform: translateY(-3px); outline: none; }
.gc-pull:disabled { background: #3a3a3f; color: #77777e; cursor: default; }
.gc-msg { position: absolute !important; left: 24px; right: 4vw; bottom: 82px; font-size: 13px; font-weight: 700; }

.gc-back { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; background: rgba(0,0,0,0.6); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); animation: gc-fade 0.2s ease-out backwards; }
.gc-modal { width: min(560px, 92vw); max-height: 72vh; display: flex; flex-direction: column; background: #f1f1f2; color: #1c1c1f; animation: gc-pop 0.25s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.gc-mhead { position: relative; padding: 14px 52px; text-align: center; font-weight: 700; font-size: 16px; border-bottom: 1px solid #c9c9ce; }
.gc-mhead button { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); width: 32px; height: 32px; border: 0; border-radius: 50%; background: #2a2a2e; color: #fff; font-size: 18px; display: grid; place-items: center; cursor: pointer; padding: 0; min-height: 0; }
.gc-mbody { padding: 18px 24px 22px; overflow-y: auto; font-size: 13.5px; line-height: 1.9; color: #3a3a3e; }
.gc-mbody b { color: #111; }
.gc-ul { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 14px; } .gc-ul span { padding: 5px 10px; background: #e6e6ea; color: #2a2a2e; font-size: 14px; font-weight: 600; } .gc-ul small { margin-left: 6px; color: #66666d; font-size: 11px; font-weight: 400; }
.gc-rates { width: 100%; border-collapse: collapse; margin: 6px 0 14px; }
.gc-rates td { padding: 7px 4px; border-bottom: 1px solid #d3d3d8; }
.gc-rates td:last-child { text-align: right; font-family: ${DISPLAY}; font-weight: 700; }
.gc-dot { display: inline-block; width: 10px; height: 10px; margin-right: 8px; transform: rotate(45deg); }

.gc-load { position: absolute !important; inset: 0; z-index: 8; display: grid; place-items: center; background: rgba(0,0,0,0.55); animation: gc-fade 0.2s ease-out backwards; }
.gc-load span { width: 46px; height: 46px; border: 4px solid rgba(255,255,255,0.2); border-top-color: ${C.player}; border-radius: 50%; animation: gc-spin 0.8s linear infinite; }
.gc-load p { position: absolute; top: calc(50% + 40px); margin: 0; font-size: 12px; color: #cfcfd5; }
@media (max-width: 899px) {
  .gc-info { margin-left: 112px; } .gc-tabs { left: 14px; } .gc-tabs button { min-width: 0; padding: 10px 12px; font-size: 13px; }
  .gc-top { padding: 10px 12px 4px; padding-top: calc(10px + env(safe-area-inset-top)); }
  .gc-main { padding: 10px 14px calc(14px + env(safe-area-inset-bottom)); }
  .gc-bottom { flex-direction: column-reverse; align-items: stretch; }
  .gc-btns { width: 100%; }
  .gc-pull { flex: 1; min-width: 0; height: 56px; font-size: 13px; padding-left: 10px; gap: 6px; }
  .gc-pull .n { font-size: 20px; }
  .gc-pull .cost { padding: 0 10px; font-size: 14px; }
  .gc-msg { left: 14px; right: 14px; bottom: 150px; }
}
/* ---------- ガチャ演出(参考: エンドフィールドの人材発掘) ----------
   確認 → 黒い画面に縦の帯が左から順に現れる → 1本ずつ開示(レア度の色) → 報酬一覧(ぼかした背景に、獲得したキャラ) */
@keyframes gk-open { from { opacity: 0; transform: scaleY(0.05); } to { opacity: 1; transform: none; } }
@keyframes gs-in { from { opacity: 0; transform: translateY(40px) scaleY(0.6); } to { opacity: 1; transform: none; } }
@keyframes gs-reveal { 0% { clip-path: inset(100% 0 0 0); filter: brightness(3.2); } 55% { filter: brightness(1.7); } 100% { clip-path: inset(0); filter: none; } }
@keyframes gs-flash { 0% { opacity: 0; } 18% { opacity: var(--fa, 0.5); } 100% { opacity: 0; } }
@keyframes gs-float { from { opacity: 0; transform: translateY(18px) scale(0.9); } to { opacity: 1; transform: none; } }
@keyframes gs-float-c { from { opacity: 0; transform: translateX(-50%) translateY(18px) scale(0.9); } to { opacity: 1; transform: translateX(-50%); } }

.gk { position: fixed; inset: 0; z-index: 35; display: grid; place-items: center; background: rgba(0,0,0,0.58); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); animation: gc-fade 0.2s ease-out backwards; }
.gk-band { width: 100%; padding: 24px 16px 26px; background: #f1f1f2; color: #1c1c1f; text-align: center; box-shadow: 0 0 0 1px rgba(0,0,0,0.2), 0 20px 50px rgba(0,0,0,0.5); animation: gk-open 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.gk-msg { font-size: 15px; font-weight: 700; line-height: 1.6; }
.gk-cost { display: inline-flex; flex-direction: column; align-items: center; gap: 4px; margin: 14px 0 18px; }
.gk-cost > span:first-child { display: grid; place-items: center; width: 60px; height: 60px; background: #1f1f23; color: ${C.player}; font-size: 30px; }
.gk-cost small { font-size: 11px; color: #5c5c63; }
.gk-cost b { color: #1c1c1f; font-family: ${DISPLAY}; }
.gk-btns { display: flex; justify-content: center; gap: 14px; flex-wrap: wrap; }
.gk-btn { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-width: 190px; height: 44px; padding: 0 18px; border-radius: 999px; border: 2px solid #3a3a3e; background: #3a3a3e; color: #fff; font-family: ${FONT}; font-size: 14px; font-weight: 700; cursor: pointer; min-height: 0; transition: transform 0.15s, filter 0.15s; }
.gk-btn.ok { background: ${C.player}; border-color: #2a2a2e; color: #111; }
.gk-btn:hover, .gk-btn:focus-visible { transform: translateY(-2px); filter: brightness(1.12); outline: none; }

.gs { position: fixed; inset: 0; z-index: 40; background: #000; color: #fff; font-family: ${FONT}; display: flex; flex-direction: column; align-items: center; justify-content: center; animation: gc-fade 0.25s ease-out backwards; overflow: hidden; }
.gs-top { position: absolute; left: 0; right: 0; top: 0; z-index: 4; display: flex; align-items: center; gap: 12px; padding: 12px 16px 28px; padding-top: calc(12px + env(safe-area-inset-top)); background: linear-gradient(180deg, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0) 100%); }
.gs-count { font-family: ${DISPLAY}; font-weight: 700; font-size: 18px; letter-spacing: 0.1em; }
.gs-count small { color: ${C.mute}; font-size: 13px; margin-left: 6px; }
.gs-pity { padding: 2px 10px; background: #e879f9; color: #111; font-size: 12px; font-weight: 700; letter-spacing: 0.12em; animation: gc-glow 1.6s ease-in-out infinite; }
.gs-x { margin-left: auto; min-height: 0; border: 0; cursor: pointer; transition: background 0.15s, transform 0.15s; }
.gs-x.skip { padding: 8px 20px; border-radius: 999px; background: rgba(255,255,255,0.14); color: #fff; font-family: ${DISPLAY}; font-weight: 700; font-size: 13px; letter-spacing: 0.14em; }
.gs-x.skip:hover, .gs-x.skip:focus-visible { background: #f2f2f3; color: #111; outline: none; }
.gs-x.round { width: 42px; height: 42px; padding: 0; border-radius: 50%; background: #f2f2f3; color: #1c1c1f; font-size: 26px; display: grid; place-items: center; }
.gs-x.round:hover, .gs-x.round:focus-visible { background: ${C.player}; transform: rotate(90deg); outline: none; }

.gs-row { position: absolute; inset: 0; display: flex; gap: 2px; z-index: 2; }
.gs-strip { position: relative; flex: 1; min-width: 0; overflow: hidden; background: #0a0a10; transform-origin: bottom; animation: gs-in 0.42s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; animation-delay: calc(var(--i) * 75ms); }
.gs-strip .bg { position: absolute; inset: 0; background: linear-gradient(180deg, #0a0a10 0%, #0a0a10 38%, color-mix(in srgb, var(--rc) 42%, #0a0a10) 100%); }
.gs-strip .sil { position: absolute; left: 50%; bottom: 0; height: 46%; width: 90%; transform: translateX(-50%); fill: #000; filter: drop-shadow(0 0 6px color-mix(in srgb, var(--rc) 60%, transparent)); }
.gs-strip .art { position: absolute; left: 0; right: 0; top: 0; bottom: 46%; background: linear-gradient(165deg, color-mix(in srgb, var(--rc) 55%, #fff) 0%, var(--rc) 38%, #17171d 100%); animation: gs-reveal 0.6s ease-out backwards; animation-delay: calc(var(--rv) * 1ms); }
.gs-strip .art svg { position: absolute; left: 50%; top: 12%; width: 76%; transform: translateX(-50%); opacity: 0.92; mix-blend-mode: multiply; }
.gs-strip .art .nm { position: absolute; left: 0; right: 0; bottom: 8px; text-align: center; font-size: clamp(12px, 1.9vw, 22px); font-weight: 700; line-height: 1.3; color: #111; padding: 0 3px; text-shadow: 0 0 6px rgba(255,255,255,0.6); writing-mode: vertical-rl; margin: 0 auto; max-height: 62%; overflow: hidden; }
.gs-strip .rl { position: absolute; left: 0; right: 0; bottom: 0; height: 7px; background: var(--rbg, var(--rc)); }
.gs-strip.legend .art { background: linear-gradient(180deg, rgba(23,23,29,0) 30%, rgba(23,23,29,0.78) 100%), var(--rbg); }
.gs-strip .new { position: absolute; right: 4px; top: 6px; z-index: 2; padding: 1px 5px; background: var(--c-badge); color: #fff; font-family: ${DISPLAY}; font-weight: 700; font-size: 10px; letter-spacing: 0.08em; animation: gs-reveal 0.4s ease-out backwards; animation-delay: calc(var(--rv) * 1ms); }
.gs-flash { position: absolute; inset: 0; z-index: 3; pointer-events: none; mix-blend-mode: screen; background: radial-gradient(ellipse at 50% 55%, var(--rc) 0%, transparent 62%); animation: gs-flash 1s ease-out backwards; animation-delay: calc(var(--rv) * 1ms); }
.gs-floor { position: absolute; left: 0; right: 0; bottom: 0; height: 16vh; background: linear-gradient(0deg, rgba(150,110,255,0.4) 0%, transparent 100%); z-index: 3; pointer-events: none; }
.gs-next { position: absolute; z-index: 4; left: 50%; bottom: calc(env(safe-area-inset-bottom) + 18px); transform: translateX(-50%); min-width: 190px; height: 46px; padding: 0 22px; border-radius: 999px; border: 2px solid #2a2a2e; background: ${C.player}; color: #111; font-family: ${FONT}; font-size: 14px; font-weight: 700; cursor: pointer; min-height: 0; box-shadow: 0 6px 20px rgba(0,0,0,0.6); animation: gs-float-c 0.3s ease-out backwards; display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
.gs-next:hover, .gs-next:focus-visible { filter: brightness(1.1); outline: none; }
.gs.fast .gs-strip, .gs.fast .art, .gs.fast .gs-flash, .gs.fast .new { animation-duration: 0.01s !important; animation-delay: 0s !important; }

.gl { position: fixed; inset: 0; z-index: 40; display: flex; flex-direction: column; align-items: center; background: rgba(8,8,10,0.74); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); color: #fff; font-family: ${FONT}; animation: gc-fade 0.3s ease-out backwards; }
.gl.leaving { animation: gc-fadeout 0.22s ease-in forwards; }
.gl-head { width: 100%; padding: 18px 0 10px; padding-top: calc(18px + env(safe-area-inset-top)); text-align: center; border-bottom: 1px solid rgba(255,255,255,0.35); font-weight: 700; font-size: 15px; letter-spacing: 0.1em; }
.gl-head svg { display: block; margin: 0 auto 4px; font-size: 26px; }
.gl-body { flex: 1; min-height: 0; width: min(900px, 94vw); overflow-y: auto; padding: 22px 0; }
.gl-grid { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px 10px; }
.gl-item { position: relative; width: 104px; text-align: center; animation: gs-float 0.34s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; animation-delay: calc(var(--i) * 55ms + 120ms); }
.gl-tile { position: relative; aspect-ratio: 1; overflow: hidden; background: linear-gradient(165deg, color-mix(in srgb, var(--rc) 55%, #fff) 0%, var(--rc) 40%, #17171d 100%); box-shadow: 0 3px 8px rgba(0,0,0,0.5); }
.gl-tile svg { position: absolute; inset: 14% 14% 18% 14%; width: 72%; height: 68%; mix-blend-mode: multiply; opacity: 0.92; }
.gl-tile .rl { position: absolute; left: 0; right: 0; bottom: 0; height: 5px; background: var(--rc); }
.gl-tile .ct { position: absolute; right: 4px; bottom: 8px; padding: 0 5px; background: rgba(0,0,0,0.72); font-family: ${DISPLAY}; font-weight: 700; font-size: 13px; }
.gl-tile .new { position: absolute; left: 4px; top: 4px; padding: 0 5px; background: var(--c-badge); font-family: ${DISPLAY}; font-weight: 700; font-size: 10px; letter-spacing: 0.08em; }
.gl-name { margin-top: 6px; font-size: 11px; line-height: 1.35; min-height: 2.7em; color: #e6e6ea; }
.gl-foot { padding: 6px 0 calc(22px + env(safe-area-inset-bottom)); }
.gl-ok { width: 54px; height: 54px; border-radius: 50%; border: 2px solid #2a2a2e; background: #f2f2f3; color: #1c1c1f; font-size: 28px; display: grid; place-items: center; cursor: pointer; padding: 0; min-height: 0; transition: background 0.15s, transform 0.15s; }
.gl-ok:hover, .gl-ok:focus-visible { background: ${C.player}; transform: scale(1.08); outline: none; }
@media (prefers-reduced-motion: reduce) { .gk-band, .gs-strip, .gs .art, .gs-flash, .gl-item { animation: none !important; } }
@media (max-width: 899px) {
  .gs-row { gap: 1px; }
  .gk-btn { min-width: 150px; }
  .gl-item { width: 88px; }
}

`

// 背景の絵: 菱形を組み合わせた、ガチャのマーク

const IconBox = (p) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" {...p}><path d="M3 4h18l1 5H2zM3 10h18v10H3zm6 2v2h6v-2z" fillRule="evenodd" /></svg>
)

// ---- 演出に使う部品 ----
const RANK = { legend: 0, gold: 1, silver: 2, bronze: 3 }

function hash(str) {
  let h = 2166136261
  for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) }
  return h >>> 0
}
// キャラの絵(まだ画像がないので、名前から決まる左右対称のブロック模様)
function Emblem({ seed, color = '#111' }) {
  const h = hash(seed)
  const cells = []
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
    if ((h >> (y * 3 + x)) & 1) { cells.push([x, y]); if (x < 2) cells.push([4 - x, y]) }
  }
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 3l29 29-29 29L3 32z" fill="none" stroke={color} strokeOpacity="0.35" strokeWidth="1" />
      {cells.map(([x, y]) => <rect key={x + '-' + y} x={9 + x * 9.2} y={9 + y * 9.2} width="8" height="8" fill={color} opacity="0.85" />)}
    </svg>
  )
}
// 帯の下に立つ、人のシルエット(3種類)
const FIGURES = [
  <path key="a" d="M20 5a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM9 26h22l3 34h-7l-1 40h-7l-1-30-1 30h-7l-1-40h-7z" />,
  <path key="b" d="M20 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM3 24l17-5 17 5v8H3zM8 32h24l2 28h-6l-1 40h-6l-1-28-1 28h-6l-1-40h-6z" />,
  <path key="c" d="M20 3a10 9 0 1 1 0 18 10 9 0 0 1 0-18zM4 28h32l4 38-11 34H11L0 66z" />,
]
const Silhouette = ({ seed }) => <svg className="sil" viewBox="-2 0 44 100" preserveAspectRatio="xMidYMax meet" aria-hidden="true">{FIGURES[hash(seed) % FIGURES.length]}</svg>

// 結果を、演出用に整える: 各キャラが「初めて出たか(NEW)」・全体の獲得一覧(ダブりは数にまとめる)
function buildShow(results, ownedBefore) {
  const seen = new Set()
  const pulls = results.map((pull) => ({
    pity: !!pull.pity,
    items: pull.characters.map((c) => {
      const isNew = !ownedBefore[c.id] && !seen.has(c.id)
      seen.add(c.id)
      return { ...c, isNew, isSig: !isNew } // 持っているキャラが出たら、キャラの代わりに「〇〇の署名」
    }),
  }))
  const map = new Map()
  for (const pull of pulls) for (const c of pull.items) {
    const key = c.isSig ? c.id + '|sig' : c.id
    const e = map.get(key) || { ...c, name: c.isSig ? `${c.name}の署名` : c.name, count: 0 }
    e.count += 1
    map.set(key, e)
  }
  const list = [...map.values()].sort((a, b) => (RANK[a.rarity] ?? 9) - (RANK[b.rarity] ?? 9) || b.count - a.count || a.name.localeCompare(b.name, 'ja'))
  return { pulls, list }
}
// 帯の開示のタイミング(ms)。左から順に、間隔をあけて。高いレアは、少し間をためる
const revealAt = (items) => {
  let t = items.length * 75 + 380
  return items.map((c) => { const at = t; t += 120 + (c.rarity === 'legend' ? 520 : c.rarity === 'gold' ? 260 : 0); return at })
}

// 終了の日時(UTC+8 で表示)
const fmtEnd = (iso) => { const d = new Date(new Date(iso).getTime() + 8 * 3600 * 1000); const z = (n) => String(n).padStart(2, '0'); return `${z(d.getUTCMonth() + 1)}/${z(d.getUTCDate())} ${z(d.getUTCHours())}:${z(d.getUTCMinutes())}` }
const HIST_BANNER = { limited: 'pickup', reprint: 'reprint', normal: 'normal' } // 履歴のタブ → ガチャの種類
const HIST_NAME = { pickup: '限定ガチャ', reprint: '復刻ガチャ', normal: '通常ガチャ' }
const pad2 = (n) => String(n).padStart(2, '0')
const fmtUtc8 = (ms) => { const d = new Date(ms + 8 * 3600 * 1000); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}` }
const HIST_TABS = [['limited', '限定ガチャ'], ['reprint', '復刻ガチャ'], ['normal', '通常ガチャ']]
const DETAIL_TABS = [['pickup', 'ピックアップユニット'], ['units', 'ユニット一覧'], ['about', '限定ガチャについて']]

export default function GachaScreen({ me, busy, error, results, cost, pityCount, onPull, onCloseResults, onExit, onCrystal = null }) {
  const [dialog, setDialog] = useState(null) // 'detail'(排出詳細) / 'history'(ガチャ履歴) / 'exchange'(盟晶→交易石) / null
  const [hist, setHist] = useState({ rows: null, error: '' }) // ガチャ履歴(排出率の画面の「ガチャ履歴」を開いたとき、サーバーから読む)
  const [rateTab, setRateTab] = useRemembered('gacha.rateTab', 'detail') // 排出率の画面: 排出詳細 / ガチャ履歴
  const [detailTab, setDetailTab] = useRemembered('gacha.detailTab', 'pickup')
  const [histTab, setHistTab] = useRemembered('gacha.histTab', 'limited')
  const [exAmt, setExAmt] = useState('')
  const [banner, setBanner] = useState('normal') // 'normal'(通常ガチャ) / 'pickup'(ピックアップガチャ) / 'reprint'(復刻ピックアップガチャ)
  const [leaving, setLeaving] = useState(false)
  const [confirm, setConfirm] = useState(0) // 確認ダイアログ(回数。0=出していない)
  const [phase, setPhase] = useState(null) // null / 'wait'(通信中) / 'strips'(帯の演出) / 'list'(報酬一覧)
  const [pi, setPi] = useState(0) // 何回目の演出か(10回ガチャは、1回ずつ順に見せる)
  const [fast, setFast] = useState(false) // SKIP: いまの回を、すぐ最後まで進める
  const [done, setDone] = useState(false) // いまの回の開示が終わった
  const timer = useRef(null)
  const ownedBefore = useRef({})
  useEffect(() => () => clearTimeout(timer.current), [])
  const close = () => {
    if (leaving) return
    setLeaving(true)
    timer.current = setTimeout(onExit, 200)
  }
  useEffect(() => {
    if (!dialog && !confirm) return undefined
    const h = (e) => { if (e.key === 'Escape') { setDialog(null); setConfirm(0) } }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [dialog, confirm])

  // 引く: 確認 →「確定」でサーバーに送る → 結果が届いたら、演出を始める
  const start = (times) => {
    ownedBefore.current = { ...((me && me.owned) || {}) } // 「NEW」の判定用(引く前の持ち物)
    setConfirm(0)
    setPhase('wait')
    setPi(0); setFast(false); setDone(false)
    onPull(times, banner, needOf(times).c)
  }
  useEffect(() => {
    if (phase !== 'wait') return
    if (results) setPhase('strips')
    else if (error) setPhase(null) // 失敗したときは、バナーに戻る(エラーはバナーに出る)
  }, [phase, results, error])

  const show = useMemo(() => (results ? buildShow(results, ownedBefore.current) : null), [results])
  const pull = phase === 'strips' && show ? show.pulls[pi] : null
  const at = useMemo(() => (pull ? revealAt(pull.items) : []), [pull])
  // 開示が終わる時刻(最後の帯が開いてから、少し待つ)
  useEffect(() => {
    if (phase !== 'strips' || !pull) return undefined
    setDone(false)
    const total = fast ? 120 : at[at.length - 1] + 700
    const t = setTimeout(() => setDone(true), total)
    return () => clearTimeout(t)
  }, [phase, pi, fast, pull, at])

  const nextPull = () => {
    if (!show) return
    setFast(false)
    if (pi < show.pulls.length - 1) setPi(pi + 1)
    else setPhase('list')
  }
  // 最後は、共通の「報酬一覧」を出す。閉じたらバナーに戻る
  useEffect(() => {
    if (phase !== 'list' || !show) return
    showRewards(
      show.list.map((c) => ({ name: c.name, count: c.count > 1 ? '×' + c.count : '', color: RARITY[c.rarity].color, bg: c.rarity === 'legend' ? RARITY.legend.bg : undefined, isNew: c.isNew, art: <Emblem seed={c.id} /> })),
      () => { setPhase(null); onCloseResults() },
    )
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  const gems = me ? me.gems : 0
  const bn = me && me.banners ? me.banners : null
  const isReprint = banner === 'reprint'
  useEffect(() => {
    if (dialog !== 'rates' || rateTab !== 'history' || !me) return undefined
    let off = false
    setHist((h) => ({ ...h, error: '' }))
    fetchGachaHistory().then((r) => { if (!off) setHist({ rows: r.rows || [], error: '' }) }).catch((e) => { if (!off) setHist({ rows: null, error: e.message || '履歴を読み込めませんでした' }) })
    return () => { off = true }
  }, [dialog, rateTab, me]) // eslint-disable-line react-hooks/exhaustive-deps
  const nameOf = useMemo(() => Object.fromEntries(ALL_CHARACTERS.map((c) => [c.id, c])), [])
  const isPickup = banner === 'pickup' || isReprint // ピックアップ系(天井が、バナーごとに別)
  const bInfo = bn ? bn[banner] : null
  const pickupOk = !!(bInfo && bInfo.available)
  const bName = isReprint ? '復刻ピックアップガチャ' : isPickup ? 'ピックアップガチャ' : '通常ガチャ'
  const bRot = bInfo ? bInfo.rotationName : null
  const poolUnits = useMemo(() => ALL_CHARACTERS.filter((c) => c.rotation === bRot && !c.token && !String(c.id).startsWith('test_') && RATES.some(([k]) => k === c.rarity)), [bRot]) // 今のバナーの排出ユニット(表示用。抽選はサーバーがやる)
  const have = me ? (isReprint ? me.reprintPity || 0 : isPickup ? me.pickupPity || 0 : me.pityCount || 0) : 0
  // 残り日数と終了日時(ピックアップだけ。復刻・通常は常設)
  const endsAt = isPickup && !isReprint && bn && bn.pickup.endsAt ? bn.pickup.endsAt : null
  const endText = (() => {
    if (!endsAt) return ''
    const ms = new Date(endsAt).getTime() - Date.now()
    if (!(ms > 0)) return ''
    const d = Math.floor(ms / 86400000); const h = Math.floor((ms % 86400000) / 3600000)
    return `${d > 0 ? `残り${d}日` : `残り${h}時間`}　終了：${fmtEnd(endsAt)} (UTC+8)`
  })()
  const crystals = me ? me.crystals || 0 : 0
  const exN = Math.max(0, Math.floor(Number(exAmt) || 0))
  const left = Math.max(0, pityCount - have)
  // 採用券(通常=通常ガチャ / 限定=ピックアップ・復刻ガチャ)は、1枚で1回。先に券を使い、足りない分を交易石で払う
  const kind = isPickup ? 'limited' : 'normal'
  const kindName = isPickup ? '限定採用券' : '通常採用券'
  const tk = me && me.tickets ? me.tickets[kind] || 0 : 0
  // 交易石では直接引けない。券が足りない分(c枚)は、交易石(tc 1枚あたり)を券に変換してから引く
  const tc = (me && me.ticketCost) || cost
  const needOf = (n) => { const t = Math.min(tk, n); const c = n - t; return { t, c, g: c * tc } }
  const can1 = !busy && !!me && gems >= needOf(1).g && !phase && (!isPickup || pickupOk)
  const can10 = !busy && !!me && gems >= needOf(10).g && !phase && (!isPickup || pickupOk)

  return (
    <div className={`gc theme-dark${leaving ? ' leaving' : ''}`} data-testid="gacha">
      <style>{CSS}</style>
      <div className="gc-bg" aria-hidden="true"><i /><i /><i /></div>
      <div className="gc-top">
        <div className="gc-title">//<b>人材発掘</b></div>
        <div className="gc-cur">
          <div className="gc-gems" data-testid="gc-tickets" aria-label={`${kindName} ${tk}枚`}><small>{kindName}</small>{tk}</div>
          <div className="gc-gems" data-testid="gc-crystals" aria-label={`盟晶 ${crystals}`}><small>盟晶</small>{crystals}</div>
          <div className="gc-gems" data-testid="gc-gems" aria-label={`交易石 ${me ? me.gems : '-'}`}><IconGem />{me ? me.gems : '-'}<button type="button" className="gc-plus" data-testid="gc-exchange" aria-label="盟晶を交易石に交換する" disabled={!me || !!phase} onClick={() => { setExAmt(''); setDialog('exchange') }}>+</button></div>
        </div>
        <button type="button" className="gc-close" onClick={close} aria-label="閉じる"><IconClose /></button>
      </div>
      <div className="gc-main">
        <div className="gc-tabs" role="tablist" aria-orientation="vertical" aria-label="ガチャの種類">
          {[['pickup', '限定ガチャ'], ['reprint', '復刻ガチャ'], ['normal', '通常ガチャ']].map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={banner === k} data-testid={`gc-tab-${k}`} className={banner === k ? 'on' : ''} disabled={!!phase} onClick={() => setBanner(k)}>{label}</button>
          ))}
        </div>
        <div className="gc-info">
          <h2 className="gc-name" data-testid="gc-name">{isPickup && bRot ? bRot : bName}</h2>
          <div className="gc-rot">{isReprint ? '対象ユニット復刻ピックアップ' : isPickup ? '対象ユニットピックアップ' : '通常排出'}<small data-testid="gc-end">{endText ? `⏱ ${endText}` : '⏱ 常設(終了なし)'}</small></div>
          <div className="gc-pityline" data-testid="gc-pityline"><em>{left}回</em>以内にレジェンドユニット確定./</div>
          <div className="gc-bar" aria-label="天井まで">
            <small><span>天井まで</span><span>あと {left} 回</span></small>
            <div><i style={{ width: `${Math.min(100, (have / pityCount) * 100)}%` }} /></div>
          </div>
        </div>
        {(error || (me && gems < needOf(1).g && !busy && !phase)) && (
          <div className="gc-msg" style={{ color: error ? C.bad : C.warn }}>{error || `${kindName}も、変換に必要な交易石も足りません`}</div>
        )}
        <div className="gc-bottom">
          <div className="gc-side">
            <button type="button" className="gc-sub" data-testid="gc-units" onClick={() => setDialog('rates')}>排出率</button>
          </div>
          <div className="gc-btns">
            <button type="button" className="gc-pull" data-testid="pull-1" disabled={!can1} onClick={() => setConfirm(1)}>
              <span><span className="n">1</span> 回ガチャ</span><span className="cost">券×1{needOf(1).c > 0 && <small style={{ opacity: 0.7 }}>(不足)</small>}</span>
            </button>
            <button type="button" className="gc-pull hot" data-testid="pull-10" disabled={!can10} onClick={() => setConfirm(10)}>
              <span><span className="n">10</span> 回ガチャ</span><span className="cost">券×10{needOf(10).c > 0 && <small style={{ opacity: 0.7 }}>(不足{needOf(10).c})</small>}</span>
            </button>
          </div>
        </div>
        {busy && phase !== 'strips' && phase !== 'list' && <div className="gc-load"><span /><p>通信中...(最初の1回は1分ほどかかることがあります)</p></div>}
      </div>

      {dialog === 'rates' && (
        <div className="gc-back" onClick={() => setDialog(null)}>
          <div className="gc-modal wide" role="dialog" aria-label="排出率" data-testid="gc-rates-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="gc-mhead">排出率<button type="button" onClick={() => setDialog(null)} aria-label="閉じる"><IconClose /></button></div>
            <div className="gc-mtabs main" role="tablist" aria-label="排出率">
              {[['detail', '排出詳細'], ['history', 'ガチャ履歴']].map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={rateTab === k} data-testid={`gc-rtab-${k}`} className={rateTab === k ? 'on' : ''} onClick={() => setRateTab(k)}>{label}</button>)}
            </div>
            {rateTab === 'detail' && (
              <>
            <div className="gc-mtabs" role="tablist" aria-label="排出詳細">
              {DETAIL_TABS.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={detailTab === k} data-testid={`gc-dtab-${k}`} className={detailTab === k ? 'on' : ''} onClick={() => setDetailTab(k)}>{label}</button>)}
            </div>
            <div className="gc-mbody" data-testid="gc-units-list">
              {detailTab === 'pickup' && (
                <>
                  <b>ピックアップユニット{bRot ? `(${bRot})` : ''}</b>
                  {isPickup ? (
                    <div className="gc-ul">{poolUnits.filter((c) => c.rarity === 'legend').map((c) => <span key={c.id}>{c.name}<small>{c.amulet ? 'アミュレット' : c.class}</small></span>)}{poolUnits.filter((c) => c.rarity === 'legend').length === 0 && <span>準備中です</span>}</div>
                  ) : <div>通常ガチャには、ピックアップはありません。</div>}
                </>
              )}
              {detailTab === 'units' && (
                <>
                  {RATES.map(([k]) => {
                    const list = poolUnits.filter((c) => c.rarity === k)
                    return list.length === 0 ? null : (
                      <div key={k}>
                        <b><i className="gc-dot" style={{ background: RARITY[k].color }} />{RARITY[k].label}({list.length}体)</b>
                        <div className="gc-ul">{list.map((c) => <span key={c.id}>{c.name}<small>{c.amulet ? 'アミュレット' : c.class}</small></span>)}</div>
                      </div>
                    )
                  })}
                  {poolUnits.length === 0 && <div>排出ユニットが見つかりません。</div>}
                </>
              )}
              {detailTab === 'about' && (
                <>
                  <b>{isPickup ? '限定ガチャについて' : '通常ガチャについて'} ・ 排出率(1体ごと)</b>
                  <table className="gc-rates"><tbody>
                    {RATES.map(([k, v]) => (
                      <tr key={k}><td><i className="gc-dot" style={{ background: RARITY[k].color }} />{RARITY[k].label}</td><td>{v}</td></tr>
                    ))}
                  </tbody></table>
                  ・1回のガチャで、8体が出ます。<br />
                  ・8体のうち最後の1体は、シルバー以上が確定です(レジェンド 1.5% / ゴールド 6% / シルバー 92.5%)。<br />
                  ・{pityCount}回目までにレジェンドが出ていないときは、{pityCount}回目で、レジェンドが1体追加されます(天井)。10回ガチャの途中で天井になっても、その回は1回だけです。<br />
                  ・ガチャは{kindName}(1枚で1回、10枚で10回)で引きます。交易石では直接引けません。券が足りないときは、交易石 {tc} 個 = 券1枚 で変換してから引けます。
                </>
              )}
            </div>
              </>
            )}
            {rateTab === 'history' && (
              <>
            <div className="gc-mtabs" role="tablist" aria-label="ガチャの種類">
              {HIST_TABS.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={histTab === k} data-testid={`gc-htab-${k}`} className={histTab === k ? 'on' : ''} onClick={() => setHistTab(k)}>{label}</button>)}
            </div>
            <div className="gc-mbody" data-testid="gc-history-body">
              <div className="gc-note">※ 過去90日以内のガチャ履歴を確認できます。データ反映には最大30分ほどのタイムラグがあります。表示時刻は所属するサーバーのタイムゾーンに準拠しています。</div>
              {histTab === 'limited' && <div className="gc-note">※「限定ガチャ」の報酬履歴は、履歴の記録を始めたバージョンアップデート以降の記録のみ確認できます。</div>}
              <table className="gc-hist"><thead><tr><th>ガチャ</th><th>名称</th><th>時間 (UTC+8)</th></tr></thead>
                <tbody>
                  {(() => {
                    const rows = (hist.rows || []).filter((r) => r.banner === HIST_BANNER[histTab])
                    if (!me) return <tr><td colSpan={3} className="empty">ログインすると、履歴を確認できます</td></tr>
                    if (hist.error) return <tr><td colSpan={3} className="empty" style={{ color: C.bad }}>{hist.error}</td></tr>
                    if (!hist.rows) return <tr><td colSpan={3} className="empty">読み込み中...</td></tr>
                    if (!rows.length) return <tr><td colSpan={3} className="empty">履歴はありません</td></tr>
                    return rows.map((r, i) => { const c = nameOf[r.id]; return <tr key={`${r.at}-${i}`}><td>{HIST_NAME[r.banner]}</td><td>{c ? <><i className="gc-dot" style={{ background: RARITY[c.rarity]?.color }} />{c.name}</> : r.id}</td><td>{fmtUtc8(r.at)}</td></tr> })
                  })()}
                </tbody>
              </table>
            </div>
              </>
            )}
          </div>
        </div>
      )}

      {dialog === 'exchange' && (
        <div className="gc-back" onClick={() => setDialog(null)}>
          <div className="gc-modal" role="dialog" aria-label="盟晶を交易石に交換" data-testid="gc-exchange-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="gc-mhead">盟晶を交易石に交換<button type="button" onClick={() => setDialog(null)} aria-label="閉じる"><IconClose /></button></div>
            <div className="gc-mbody">
              <div>盟晶 1個 = 交易石 1個 で交換します。</div>
              <input className="gc-num" type="number" inputMode="numeric" min="1" value={exAmt} placeholder="交換する盟晶の数" aria-label="交換する盟晶の数" data-testid="gc-exchange-amount" onChange={(e) => setExAmt(e.target.value)} />
              <div className="gc-bl">盟晶 <b>{crystals}</b> → <b>{Math.max(0, crystals - exN)}</b>　/　交易石 <b>{gems}</b> → <b>{gems + Math.min(exN, crystals)}</b></div>
              <div className="gc-exbtns">
                <button type="button" className="gc-sub dk" onClick={() => setDialog(null)}>キャンセル</button>
                <button type="button" className="gc-sub ok" data-testid="gc-exchange-ok" disabled={busy || !onCrystal || exN < 1 || exN > crystals} onClick={async () => { try { await onCrystal('back', exN) } finally { setDialog(null) } }}>交換する</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 確認: ぼかした背景に、白い帯がまん中からひらく */}
      {confirm > 0 && (
        <div className="gk" onClick={() => setConfirm(0)}>
          <div className="gk-band" role="dialog" aria-label="ガチャの確認" onClick={(e) => e.stopPropagation()}>
            <div className="gk-msg">{needOf(confirm).c > 0
              ? <>{kindName}が {needOf(confirm).c} 枚足りません。交易石 ×{needOf(confirm).g} を {kindName} ×{needOf(confirm).c} に変換して、「{bName}」を {confirm}回 引きますか?</>
              : <>「{bName}」 {kindName}×{confirm} を消費して、{confirm}回ガチャをしますか?</>}</div>
            <div className="gk-cost"><span><IconGem /></span><small>{needOf(confirm).c > 0 && <>交易石 <b>{gems}</b> → <b>{Math.max(0, gems - needOf(confirm).g)}</b> ・ </>}{kindName} <b>{tk}</b> → <b>{tk + needOf(confirm).c - confirm}</b>枚</small></div>
            <div className="gk-btns">
              <button type="button" className="gk-btn" onClick={() => setConfirm(0)}>キャンセル<IconClose /></button>
              <button type="button" className="gk-btn ok" data-testid="pull-ok" onClick={() => start(confirm)}>{needOf(confirm).c > 0 ? '変換して引く' : '確定'}<IconCheck /></button>
            </div>
          </div>
        </div>
      )}

      {/* 演出: 黒い画面に、縦の帯が左から順に現れて、1本ずつ開く */}
      {pull && (
        <div className={`gs${fast ? ' fast' : ''}`} data-testid="gacha-show" role="dialog" aria-label="ガチャの演出">
          <div className="gs-top">
            <span className="gs-count">{pi + 1}<small>/ {show.pulls.length} 回目</small></span>
            {pull.pity && <span className="gs-pity">天井!</span>}
            {done
              ? <button type="button" className="gs-x round" onClick={() => setPhase('list')} aria-label="報酬一覧へ"><IconClose /></button>
              : <button type="button" className="gs-x skip" data-testid="gs-skip" onClick={() => setFast(true)}>SKIP</button>}
          </div>
          <div className="gs-row" key={pi}>
            {pull.items.map((c, i) => (
              <div key={i} className={`gs-strip ${c.rarity}`} style={{ '--rc': RARITY[c.rarity].color, '--rbg': RARITY[c.rarity].bg, '--i': i, '--rv': at[i], '--fa': c.rarity === 'legend' ? 0.7 : 0.4 }}>
                <div className="bg" />
                <Silhouette seed={c.id + i} />
                <div className="art">
                  <Emblem seed={c.id} />
                  <span className="nm">{c.isSig ? `${c.name}の署名` : c.name}</span>
                </div>
                {c.isNew && <span className="new">NEW</span>}
                {c.isSig && <span className="new" style={{ background: '#5b6b8c' }}>署名</span>}
                <i className="rl" />
                {(c.rarity === 'legend' || c.rarity === 'gold') && <i className="gs-flash" />}
              </div>
            ))}
          </div>
          <div className="gs-floor" aria-hidden="true" />
          {done && <button type="button" className="gs-next" data-testid="gs-next" onClick={nextPull}>{pi < show.pulls.length - 1 ? '次へ' : '報酬一覧へ'}</button>}
        </div>
      )}

    </div>
  )
}
