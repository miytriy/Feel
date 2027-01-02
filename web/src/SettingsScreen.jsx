import { sfx, refreshSfxConfig } from './sfx.js'
import { bgmRefresh } from './bgm.js'
import { getGrowthMode, setGrowthMode } from './growthStore.js'
import { loadUnitLook, saveUnitLook } from './charArt.jsx'
import { getAllCharsToken, enableAllChars, clearAllChars } from './api.js'
import { loadSeasonOverride, saveSeasonOverride, seasonAllowed, SEASON_CLASSES } from './seasonOverride.js'
import { useEffect, useRef, useState } from 'react'
import { C, FONT, DISPLAY, useRemembered } from './ui.js'
import { IconClose, IconAgents, IconRules } from './icons.jsx'
import { KeyConfig } from './KeysUI.jsx'

// 設定画面。参考: エンドフィールドの設定
//   左に、分類のアイコンの縦列(選ぶと黄色の四角になる) → 右に、黒い行が並ぶ(左に名前、右に操作)
//   分類を切り替えると、右の行が順番にふわっと出る。閉じるときは、その場でフェードアウト。
// ★ 設定を足すときは、下の PAGES に行(rows)を足す。type: 'choice'(選ぶ)/ 'text'(文字を出す)/ 'action'(ボタン)
//   'choice' は options: [{ key, label }] と、いまの値 value、変えたときの onPick を持つ。

const IconSliders = (p) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" {...p}>
    <path d="M3 7h10M17 7h4M3 17h4M11 17h10" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="17" r="2.2" />
  </svg>
)

const IconSound = (p) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" /><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11" />
  </svg>
)

const IconKeyboard = (p) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <rect x="2.5" y="6" width="19" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
  </svg>
)

const CSS = `
.st { position: fixed; inset: 0; z-index: 20; display: flex; flex-direction: column; color: ${C.ink}; font-family: ${FONT}; overflow: hidden;
  background: radial-gradient(ellipse at 70% 0%, #1c1c20 0%, #0b0b0d 62%); animation: st-fade 0.25s ease-out backwards; }
.st.leaving { animation: st-fadeout 0.2s ease-in forwards; }
@keyframes st-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes st-fadeout { from { opacity: 1; } to { opacity: 0; } }
@keyframes st-rail { from { opacity: 0; transform: translateX(-40px); } to { opacity: 1; transform: none; } }
@keyframes st-row { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
.st-top { display: flex; align-items: center; padding: 14px 20px 6px; padding-top: calc(14px + env(safe-area-inset-top)); }
.st-title { font-family: ${DISPLAY}; font-weight: 600; font-size: 18px; letter-spacing: 0.08em; color: ${C.mute}; font-style: italic; }
.st-title b { color: ${C.ink}; font-style: normal; margin-left: 6px; }
.st-close { margin-left: auto; width: 40px; height: 40px; border-radius: 50%; border: 0; background: #f2f2f3; color: #1c1c1f; font-size: 24px; display: grid; place-items: center; cursor: pointer; padding: 0; min-height: 0; transition: background 0.15s, transform 0.15s; }
.st-close:hover, .st-close:focus-visible { background: ${C.player}; transform: rotate(90deg); outline: none; }
.st-main { flex: 1; min-height: 0; display: flex; }
.st-rail { flex: none; width: 64px; display: flex; flex-direction: column; gap: 2px; padding-top: 6px; animation: st-rail 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.st-tab { width: 64px; height: 64px; border: 0; background: transparent; color: #b9b9c0; font-size: 28px; display: grid; place-items: center; cursor: pointer; padding: 0; min-height: 0; position: relative; transition: background 0.15s, color 0.15s; }
.st-tab:hover, .st-tab:focus-visible { color: #fff; background: rgba(255,255,255,0.08); outline: none; }
.st-tab.on { background: ${C.player}; color: #111; }
.st-tab .st-lab { position: absolute; left: 100%; top: 50%; transform: translateY(-50%); margin-left: 8px; padding: 3px 10px; background: #f2f2f3; color: #111; font-size: 12px; white-space: nowrap; opacity: 0; pointer-events: none; transition: opacity 0.15s; z-index: 2; }
.st-tab:hover .st-lab { opacity: 1; }
.st-body { flex: 1; min-width: 0; overflow-y: auto; padding: 6px 4vw 40px 22px; }
.st-page { max-width: 1000px; margin: 0; }
.st-head { display: flex; align-items: center; gap: 8px; font-family: ${DISPLAY}; font-weight: 600; font-size: 14px; letter-spacing: 0.06em; color: ${C.player}; border-left: 3px solid ${C.player}; padding-left: 7px; margin: 10px 0 8px; animation: st-row 0.35s ease-out backwards; }
.st-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 46px; padding: 6px 12px 6px 16px; margin-bottom: 6px; background: linear-gradient(90deg, #2a2a2e, #212125); border-top: 1px solid rgba(255,255,255,0.07);
  font-size: 15px; animation: st-row 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; animation-delay: calc(0.08s + var(--i, 0) * 0.05s); }
.st-label { min-width: 0; overflow-wrap: anywhere; }
.st-val { color: ${C.mute}; font-size: 13px; text-align: right; overflow-wrap: anywhere; min-width: 0; }
.st-pw, .st-act { display: flex; align-items: center; justify-content: flex-end; gap: 8px; flex-wrap: wrap; min-width: 0; }
.st-pw input { width: 150px; padding: 7px 10px; border: 1px solid rgba(255,255,255,0.18); background: #141417; color: #fff; font-family: ${FONT}; font-size: 14px; letter-spacing: 0.12em; outline: none; min-height: 0; }
.st-pw input:focus { border-color: ${C.player}; }
.st-bad { color: ${C.bad}; font-size: 12px; }
.st-note { margin: 4px 2px 0; font-size: 12px; color: ${C.mute}; animation: st-row 0.4s ease-out backwards; animation-delay: 0.3s; }
.st-seg { display: flex; flex: none; background: #141417; border: 1px solid rgba(255,255,255,0.1); }
.st-seg button { border: 0; background: transparent; color: #8d8d95; font-family: ${DISPLAY}; font-weight: 600; font-size: 13px; letter-spacing: 0.06em; padding: 7px 16px; cursor: pointer; min-height: 0; transition: background 0.15s, color 0.15s; }
.st-seg button:hover { color: #fff; }
.st-seg button.on { background: #f2f2f3; color: #111; }
.st-check { display: inline-flex; align-items: center; gap: 10px; flex: none; border: 0; background: transparent; color: #f1f1f2; font-family: ${DISPLAY}; font-weight: 600; font-size: 13px; letter-spacing: 0.06em; cursor: pointer; padding: 4px 2px; min-height: 0; }
.st-box { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; background: #141417; border: 1px solid rgba(255,255,255,0.22); color: #111; transition: background 0.15s, border-color 0.15s; }
.st-check.on .st-box { background: #f2f2f3; border-color: #f2f2f3; }
.st-check:hover .st-box, .st-check:focus-visible .st-box { border-color: ${C.player}; }
.st-check:focus-visible { outline: none; }
.st-slider { display: flex; align-items: center; gap: 12px; flex: none; }
.st-slider.dis { opacity: 0.4; }
.st-slider input[type=range] { -webkit-appearance: none; appearance: none; width: 200px; height: 22px; margin: 0; padding: 0; background: transparent; cursor: pointer; min-height: 0; }
.st-slider input[type=range]:disabled { cursor: not-allowed; }
.st-slider input[type=range]::-webkit-slider-runnable-track { height: 4px; background: linear-gradient(90deg, #f2f2f3 var(--p), #3a3a3f var(--p)); }
.st-slider input[type=range]::-moz-range-track { height: 4px; background: #3a3a3f; }
.st-slider input[type=range]::-moz-range-progress { height: 4px; background: #f2f2f3; }
.st-slider input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 14px; height: 14px; margin-top: -5px; border-radius: 0; background: #f2f2f3; border: 0; transform: rotate(45deg) scale(0.9); }
.st-slider input[type=range]::-moz-range-thumb { width: 12px; height: 12px; border-radius: 0; background: #f2f2f3; border: 0; transform: rotate(45deg); }
.st-slider input[type=range]:focus-visible::-webkit-slider-thumb { background: ${C.player}; }
.st-pct { min-width: 32px; text-align: right; font-family: ${DISPLAY}; font-weight: 600; font-size: 13px; color: #cfcfd4; }
.st-go { flex: none; display: inline-flex; align-items: center; gap: 14px; padding: 7px 14px 7px 18px; border: 0; background: #f2f2f3; color: #111; font-family: ${FONT}; font-size: 13px; font-weight: 600; cursor: pointer; min-height: 0; transition: background 0.15s; }
.st-go:hover, .st-go:focus-visible { background: ${C.player}; outline: none; }
.st-go.dark { background: #3a3a3f; color: #f1f1f2; }
.st-go.dark:hover { background: #4a4a50; }
.st-foot { flex: none; padding: 6px 20px calc(8px + env(safe-area-inset-bottom)); font-size: 11px; color: #6b6b73; font-family: ${DISPLAY}; letter-spacing: 0.06em; }
@media (max-width: 899px) {
  .st-top { padding: 10px 12px 4px; padding-top: calc(10px + env(safe-area-inset-top)); }
  .st-rail { width: 52px; }
  .st-tab { width: 52px; height: 56px; font-size: 24px; }
  .st-tab .st-lab { display: none; }
  .st-body { padding: 4px 12px 30px 10px; }
  .st-row { flex-wrap: wrap; font-size: 14px; }
  .st-seg button { padding: 7px 12px; }
}
`

export default function SettingsScreen({ user, settings, onChange, onLogin, onLogout, unlockLevel = 0, onUnlock, onRelock, onOpenRules, onExit }) {
  const [tab, setTab] = useRemembered('settings.tab', 'battle')
  const [pw, setPw] = useState('')
  const [pwMsg, setPwMsg] = useState('')
  const submitPw = async () => {
    if (!pw.trim() || !onUnlock) return
    const ok = await onUnlock(pw)
    setPw('')
    setPwMsg(ok ? '' : 'パスワードがちがいます')
  }
  // マスターパスワードの機能: カジュアルマッチで全キャラを使う(サーバーが確認する)
  const [allOn, setAllOn] = useState(() => !!getAllCharsToken())
  const [apw, setApw] = useState('')
  const [apwMsg, setApwMsg] = useState('')
  const [apwBusy, setApwBusy] = useState(false)
  const submitAll = async () => {
    if (!apw.trim() || apwBusy) return
    setApwBusy(true); setApwMsg('')
    try { await enableAllChars(apw.trim()); setAllOn(true); setApw('') } catch (e) { setApwMsg(e.message || 'うまくいきませんでした') }
    setApwBusy(false)
  }
  // マスターパスワードの機能: シーズン補正の付け替え(自分・相手)。null=編成から自動
  const [seasonOv, setSeasonOv] = useState(loadSeasonOverride)
  const toggleSeason = (who, c) => setSeasonOv((o) => { const cur = o[who] || []; const next = { ...o, [who]: cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c] }; saveSeasonOverride(next); return next })
  const setSeasonList = (who, list) => setSeasonOv((o) => { const next = { ...o, [who]: list }; saveSeasonOverride(next); return next }) // null=自動 / []=無効(補正なし) / [クラス…]=そのクラスだけ有効
  const [gmode, setGmode] = useState(getGrowthMode)
  const pickGmode = (m) => { setGrowthMode(m); setGmode(m) }
  const [leaving, setLeaving] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const close = () => {
    if (leaving) return
    setLeaving(true)
    timer.current = setTimeout(onExit, 200)
  }

  const [, setLookTick] = useState(0) // 見た目の設定を押したとき、選択の表示を更新する
  const PAGES = [
    {
      key: 'battle', label: '対戦', Icon: IconSliders, head: '対戦',
      rows: [
        { type: 'choice', label: '操作パネルで盤面が隠れるとき、フィールドのユニットを小さくして画面に収める(スマホ・小さいPC)', options: [{ key: 'on', label: 'オン' }, { key: 'off', label: 'オフ' }], value: settings.fitField === false ? 'off' : 'on', onPick: (k) => onChange({ ...settings, fitField: k === 'on' }) },
        { type: 'choice', label: '盤面の表示(PC・イラストモードのみ): 3D(斜め上から見下ろす)/ 2D(平ら)', options: [{ key: 'on', label: '3D' }, { key: 'off', label: '2D' }], value: settings.board3d === false ? 'off' : 'on', onPick: (k) => onChange({ ...settings, board3d: k === 'on' }) },
        { type: 'choice', label: '盤面のカメラの角度(3D): 低いほど斜め(奥行きが出る)、高いほど真上から(平らで見やすい)', options: [{ key: '35', label: '35°' }, { key: '45', label: '45°' }, { key: '50', label: '50°(標準)' }, { key: '60', label: '60°' }, { key: '70', label: '70°' }, { key: '80', label: '80°' }, { key: '89', label: '真上' }], value: String([35, 45, 50, 60, 70, 80, 89].reduce((p, c) => (Math.abs(c - (settings.boardAngle ?? 50)) < Math.abs(p - (settings.boardAngle ?? 50)) ? c : p), 50)), onPick: (k) => onChange({ ...settings, boardAngle: Number(k) }) },
        { type: 'choice', label: '盤面に立つカードの傾き(3D): 平置き=盤面にそのまま置く(標準)、立つ=垂直に立てる', options: [{ key: '90', label: '平置き(標準)' }, { key: '76', label: 'ほぼ平ら' }, { key: '60', label: '少し起こす' }, { key: '45', label: '半分起こす' }, { key: '14', label: '立つ' }], value: String([14, 45, 60, 76, 90].reduce((p, c) => (Math.abs(c - (settings.cardLean ?? 90)) < Math.abs(p - (settings.cardLean ?? 90)) ? c : p), 90)), onPick: (k) => onChange({ ...settings, cardLean: Number(k) }) },
        { type: 'choice', label: '盤面のユニットの揃え: 向かって左・中央・右(相手側は左右が逆)。中央は、2体なら中央線をはさんで、3体なら真ん中のユニットを中央に、数に応じて並ぶ', options: [{ key: 'left', label: '左揃え' }, { key: 'center', label: '中央揃え' }, { key: 'right', label: '右揃え' }], value: settings.boardAlign || 'left', onPick: (k) => onChange({ ...settings, boardAlign: k }) },
        { type: 'choice', label: '画面の配置: 自動=画面の広さで決める / スマホ用=縦長の配置 / パソコン用=横長の配置(スマホの横向きでも使える)', options: [{ key: 'auto', label: '自動' }, { key: 'phone', label: 'スマホ用' }, { key: 'pc', label: 'パソコン用' }], value: settings.layoutMode ?? 'auto', onPick: (k) => onChange({ ...settings, layoutMode: k }) },
        { type: 'choice', label: 'ユニットの行動手段がひとつも無いとき、自動でターンを終了する', options: [{ key: 'on', label: 'オン' }, { key: 'off', label: 'オフ' }], value: settings.autoEnd === false ? 'off' : 'on', onPick: (k) => onChange({ ...settings, autoEnd: k === 'on' }) },
        { type: 'choice', label: '軽い演出(回復・強化・カウントダウンなど)は、終わるのを待たずに次の演出を流す(試験)', options: [{ key: 'on', label: 'オン' }, { key: 'off', label: 'オフ' }], value: settings.overlap === false ? 'off' : 'on', onPick: (k) => onChange({ ...settings, overlap: k === 'on' }) },
        { type: 'allchars', label: 'カジュアルで全キャラを使う(マスターパスワード)' },
        ...(unlockLevel >= 2 ? [
          { type: 'choice', label: '自分のユニットのレベル(最高権限)', options: [{ key: 'normal', label: '育てたレベル' }, { key: 'max', label: '最高レベル(Lv50)に合わせる' }], value: gmode.maxMine ? 'max' : 'normal', onPick: (k) => pickGmode({ ...gmode, maxMine: k === 'max' }) },
          { type: 'choice', label: '相手(CPU)のユニットのレベル(最高権限)', options: [{ key: 'normal', label: '推奨レベル' }, { key: 'match', label: '味方のレベルに合わせる' }], value: gmode.matchEnemy ? 'match' : 'normal', onPick: (k) => pickGmode({ ...gmode, matchEnemy: k === 'match' }) },
          { type: 'choice', label: '盤面のユニットの見た目(最高権限)', options: [{ key: 'art', label: 'イラスト(枠つき)' }, { key: 'text', label: '文章(旧デザイン)' }], value: loadUnitLook(), onPick: (k) => { saveUnitLook(k); setLookTick((n) => n + 1) } },
        ] : []),
        ...(unlockLevel >= 1 || allOn || seasonAllowed() ? [{ type: 'season', who: 'mine', label: 'シーズン補正の付け替え: 自分(マスターパスワード)' }, { type: 'season', who: 'enemy', label: 'シーズン補正の付け替え: 相手(CPU戦・テスト戦のみ)' }] : []),
      ],
      note: 'この端末のブラウザに保存されます。',
    },
    {
      key: 'sound', label: '音量', Icon: IconSound, head: '音量',
      rows: [
        // 「音量」のチェックを外すと、BGMもSEもすべて無音。もう一度つけると、外す前の大きさに戻る(大きさは消さずに残す)
        { type: 'check', label: '音量', checked: settings.sound !== false, onToggle: (on) => { onChange({ ...settings, sound: on }); refreshSfxConfig(); bgmRefresh(); if (on) setTimeout(() => sfx('hit'), 250) } },
        { type: 'slider', label: 'BGM(0〜100)', value: settings.bgmVolume ?? 0.5, disabled: settings.sound === false, onSet: (v) => { onChange({ ...settings, bgmVolume: v }); bgmRefresh() } },
        { type: 'slider', label: 'SE(効果音)', value: settings.volume ?? 0.6, disabled: settings.sound === false, onSet: (v) => { onChange({ ...settings, volume: v }); refreshSfxConfig() }, onDone: () => sfx('hit') },
        // 立体音響: ヘッドホンで、音が盤面のユニットの位置(左右・手前奥・距離)から聞こえる。攻撃は、攻撃した側から相手へ音が動く
        { type: 'check', label: '立体音響(ヘッドホン推奨)', checked: settings.spatial !== false, onToggle: (on) => { onChange({ ...settings, spatial: on }); refreshSfxConfig(); setTimeout(() => sfx('hit', 0, 1, { x: -3, y: 0.2, z: -3.5 }), 250) } },
      ],
      note: 'チェックを外すと、すべての音が消えます。もう一度つけると、BGMとSEの大きさは外す前のままです。BGMは、対戦の中で流れます。「立体音響」は、ヘッドホンやイヤホンで、音が盤面のユニットの位置から聞こえます(スピーカーでは効果が小さいです)。この端末のブラウザに保存されます。',
    },
    {
      key: 'account', label: 'アカウント', Icon: IconAgents, head: 'アカウント',
      rows: [
        { type: 'text', label: '名前', value: user ? user.displayName || user.email || 'PLAYER' : 'GUEST(ログインしていません)' },
        { type: 'text', label: 'UID', value: user ? user.uid : '-' },
        user
          ? { type: 'action', label: 'ログアウト', button: 'ログアウト', dark: true, onClick: onLogout }
          : { type: 'action', label: 'ログイン', button: 'ログイン', onClick: onLogin },
        ...(unlockLevel < 2 ? [{ type: 'secret', label: unlockLevel === 1 ? 'マスターパスワード(さらに上の権限)' : 'マスターパスワード(機能解放)' }] : []),
        ...(unlockLevel >= 1 ? [{ type: 'action', label: '解放の状態', button: 'もとに戻す', dark: true, onClick: onRelock, hint: unlockLevel >= 2 ? '最高権限: 人事・編成・足跡・ガチャ・メール' : '解放中: 人事・編成・足跡' }] : []),
      ],
      note: unlockLevel >= 2
        ? 'ガチャとメールの交易石・キャラは、この端末の中だけの体験用です(アカウントには入りません)。ページを読み込み直すと消えます。購買部は、ログインが必要なままです。'
        : unlockLevel === 1 ? 'ガチャ・購買部・メールは、サーバーにあるデータを使うため、ログインが必要なままです。' : null,
    },
    {
      key: 'keys', label: 'コンフィグ', Icon: IconKeyboard, head: 'コンフィグ(キーボード)', custom: true,
      rows: [],
      note: user ? 'キーの割り当ては、アカウントに保存されます(別の端末でも同じになります)。' : 'ログインしていないので、この端末のブラウザだけに保存されます。ログインすると、アカウントに保存されます。',
    },
    {
      key: 'rules', label: 'ルール', Icon: IconRules, head: 'ルール',
      rows: [
        { type: 'action', label: 'ルール説明', button: '移動', arrow: true, onClick: onOpenRules },
      ],
    },
  ]
  const page = PAGES.find((p) => p.key === tab) || PAGES[0]

  return (
    <div className={`st theme-dark${leaving ? ' leaving' : ''}`} data-testid="settings">
      <style>{CSS}</style>
      <div className="st-top">
        <div className="st-title">//<b>設定</b></div>
        <button type="button" className="st-close" onClick={close} aria-label="閉じる"><IconClose /></button>
      </div>
      <div className="st-main">
        <nav className="st-rail" aria-label="設定の分類">
          {PAGES.map((p) => (
            <button key={p.key} type="button" className={`st-tab${tab === p.key ? ' on' : ''}`} aria-label={p.label} aria-current={tab === p.key} onClick={() => setTab(p.key)}>
              <p.Icon />
              <span className="st-lab">{p.label}</span>
            </button>
          ))}
        </nav>
        <div className="st-body">
          <div className="st-page" key={page.key}>
            <div className="st-head">{page.head}</div>
            {page.custom && <KeyConfig />}
            {page.rows.map((r, i) => (
              <div className="st-row" key={r.label} style={{ '--i': i }}>
                <span className="st-label">{r.label}</span>
                {r.type === 'text' && <span className="st-val">{r.value}</span>}
                {r.type === 'secret' && (
                  <span className="st-pw">
                    <input type="password" inputMode="numeric" autoComplete="off" value={pw} placeholder="パスワード" aria-label="マスターパスワード" onChange={(e) => { setPw(e.target.value); setPwMsg('') }} onKeyDown={(e) => { if (e.key === 'Enter') submitPw() }} />
                    <button type="button" className="st-go" onClick={submitPw}>解放</button>
                    {pwMsg && <span className="st-bad">{pwMsg}</span>}
                  </span>
                )}
                {r.type === 'allchars' && (allOn ? (
                  <span className="st-act">
                    <span className="st-val">オン(ランクでは使えません)</span>
                    <button type="button" className="st-go dark" data-testid="allchars-off" onClick={() => { clearAllChars(); setAllOn(false) }}>オフにする</button>
                  </span>
                ) : (
                  <span className="st-pw">
                    <input type="password" autoComplete="off" value={apw} placeholder="マスターパスワード" aria-label="マスターパスワード(全キャラ)" data-testid="allchars-pw" onChange={(e) => { setApw(e.target.value); setApwMsg('') }} onKeyDown={(e) => { if (e.key === 'Enter') submitAll() }} />
                    <button type="button" className="st-go" data-testid="allchars-on" onClick={submitAll} disabled={apwBusy}>オンにする</button>
                    {apwMsg && <span className="st-bad">{apwMsg}</span>}
                  </span>
                ))}
                {r.type === 'season' && (
                  <span className="st-seg" role="group" aria-label={r.label}>
                    <button type="button" aria-pressed={!seasonOv[r.who]} className={!seasonOv[r.who] ? 'on' : ''} onClick={() => setSeasonList(r.who, null)}>自動</button>
                    <button type="button" aria-pressed={!!seasonOv[r.who] && !seasonOv[r.who].length} className={seasonOv[r.who] && !seasonOv[r.who].length ? 'on' : ''} onClick={() => setSeasonList(r.who, [])}>無効</button>
                    {SEASON_CLASSES.map((c) => { const on = !!seasonOv[r.who]?.includes(c); return <button key={c} type="button" aria-pressed={on} className={on ? 'on' : ''} onClick={() => toggleSeason(r.who, c)}>{c}</button> })}
                  </span>
                )}
                {r.type === 'choice' && (
                  <span className="st-seg" role="radiogroup" aria-label={r.label}>
                    {r.options.map((o) => (
                      <button key={o.key} type="button" role="radio" aria-checked={r.value === o.key} className={r.value === o.key ? 'on' : ''} onClick={() => r.onPick(o.key)}>{o.label}</button>
                    ))}
                  </span>
                )}
                {r.type === 'check' && (
                  <button type="button" role="checkbox" aria-checked={r.checked} aria-label={r.label} className={`st-check${r.checked ? ' on' : ''}`} onClick={() => r.onToggle(!r.checked)}>
                    <span className="st-box" aria-hidden="true">{r.checked && <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</span>
                    <span className="st-checktxt">{r.checked ? 'オン' : 'オフ'}</span>
                  </button>
                )}
                {r.type === 'slider' && (
                  <span className={`st-slider${r.disabled ? ' dis' : ''}`}>
                    <input type="range" min={r.min ?? 0} max="100" step="1" value={Math.max(r.min ?? 0, Math.round(r.value * 100))} disabled={r.disabled} aria-label={r.label} style={{ '--p': `${Math.round(r.value * 100)}%` }}
                      onChange={(e) => r.onSet(Number(e.target.value) / 100)} onPointerUp={() => r.onDone && r.onDone()} onKeyUp={() => r.onDone && r.onDone()} />
                    <span className="st-pct">{Math.round(r.value * 100)}</span>
                  </span>
                )}
                {r.type === 'action' && (
                  <span className="st-act">
                    {r.hint && <span className="st-val">{r.hint}</span>}
                    <button type="button" className={`st-go${r.dark ? ' dark' : ''}`} onClick={r.onClick}>{r.button}{r.arrow && <span aria-hidden="true">»</span>}</button>
                  </span>
                )}
              </div>
            ))}
            {page.note && <div className="st-note">{page.note}</div>}
          </div>
        </div>
      </div>
      <div className="st-foot">{user ? `UID: ${user.uid}` : 'GUEST'} · ビルド {typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev'}</div>
    </div>
  )
}
