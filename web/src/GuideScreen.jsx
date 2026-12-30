import { FARM_STAGES, FARM_LEVELS, FARM_COST, SANITY_MAX, MATERIAL_ITEMS, itemName } from './farm.js'
import { useEffect, useRef, useState } from 'react'
import { C, FONT, DISPLAY, useRemembered } from './ui.js'
import { ScreenHeader, Chip } from './chrome.jsx'
import { IconPlay, IconAgents, IconRules, IconGem, IconCareer, IconEvent, IconParty, IconStore } from './icons.jsx'

// 案内所(PLAYを押したあとの画面)。参考: エンドフィールドの「案内所」
//   上のタブ(デイリー / 周回 / バトル / 訓練 / 常時。Q・E で左右に移る)→ 左に分類 → 右に項目(報酬のしるし + 「移動」ボタン)
//   「移動」を押すと、その項目の画面へ進む。CPU戦 → レベルを選ぶ画面 → チーム → 対戦
// ★ 新しい対戦の種類を足すときは、TABS に1つ足す(soon: true なら、準備中として出る)
//   props: gems(あれば、右上に出す) onCpu() onRules() onExit()

const CSS = `
.gd { min-height: 100vh; min-height: 100dvh; color: ${C.ink}; font-family: ${FONT}; display: flex; flex-direction: column; background: radial-gradient(ellipse 80% 60% at 70% 30%, #26281c 0%, #121214 55%, #08080a 100%); }
@keyframes gd-up { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
@keyframes gd-left { from { opacity: 0; transform: translateX(-28px); } to { opacity: 1; transform: none; } }
.gd-tabs { display: flex; justify-content: center; gap: 4px; padding: 14px 16px 0; animation: gd-up 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.gd-tab { position: relative; display: inline-flex; align-items: center; gap: 8px; min-width: 120px; justify-content: center; padding: 12px 22px; border: 0; background: rgba(255,255,255,0.1); color: #e8e8ea; font-family: ${DISPLAY}; font-weight: 600; font-size: 17px; letter-spacing: 0.08em; cursor: pointer; min-height: 0;
  clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%); transition: background 0.15s, color 0.15s; }
.gd-tab svg { font-size: 20px; }
.gd-tab:hover, .gd-tab:focus-visible { background: rgba(255,255,255,0.2); outline: none; }
.gd-tab.on { background: ${C.player}; color: #111; }
.gd-tab.soon { opacity: 0.55; }
.gd-tab .sm { font-size: 10px; letter-spacing: 0.1em; }
.gd-body { flex: 1; display: flex; justify-content: center; align-items: flex-start; padding: 0 16px 40px; }
.gd-panel { width: min(1080px, 100%); display: grid; grid-template-columns: 240px 1fr; background: #ececee; color: #1c1c1f; box-shadow: 0 10px 40px rgba(0,0,0,0.5); min-height: min(62vh, 520px); animation: gd-up 0.45s 0.08s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.gd-cats { display: flex; flex-direction: column; gap: 4px; padding: 14px 0 14px 14px; background: #dcdcdf; }
.gd-cat { display: flex; align-items: center; gap: 10px; padding: 0 14px; height: 54px; border: 0; background: none; border-bottom: 1px solid rgba(0,0,0,0.12); color: #3a3a3e; font-size: 16px; font-weight: 600; font-family: ${FONT}; text-align: left; cursor: pointer; min-height: 0; transition: background 0.15s; animation: gd-left 0.35s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.gd-cat svg { font-size: 20px; color: #6e6e76; }
.gd-cat:hover, .gd-cat:focus-visible { background: rgba(255,255,255,0.55); outline: none; }
.gd-cat.on { background: ${C.player}; color: #111; font-weight: 700; } .gd-cat.on svg { color: #111; }
.gd-list { padding: 14px; display: flex; flex-direction: column; gap: 12px; }
.gd-entry { background: #f7f7f8; border: 1px solid #c9c9ce; animation: gd-up 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; animation-delay: calc(var(--i) * 70ms + 120ms); }
.gd-eh { display: flex; align-items: center; gap: 10px; padding: 7px 14px; background: #2a2a2e; color: #fff; font-weight: 700; font-size: 15px; letter-spacing: 0.04em; }
.gd-eh .sub { margin-left: auto; font-size: 12px; font-weight: 500; color: #c9c9ce; }
.gd-eb { display: flex; align-items: center; gap: 12px; padding: 14px; flex-wrap: wrap; }
.gd-desc { flex: 1; min-width: 160px; font-size: 13px; line-height: 1.7; color: #4a4a50; }
.gd-chips { display: flex; gap: 8px; flex-wrap: wrap; }
.gd-chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; background: #1f1f23; color: #fff; font-family: ${DISPLAY}; font-weight: 700; font-size: 14px; }
.gd-chip svg { color: ${C.player}; }
.gd-go { display: inline-flex; align-items: center; gap: 12px; min-width: 130px; justify-content: space-between; height: 40px; padding: 0 8px 0 20px; border: 2px solid #3a3a3e; border-radius: 999px; background: #f2f2f3; color: #1c1c1f; font-weight: 700; font-size: 14px; font-family: ${FONT}; cursor: pointer; min-height: 0; transition: background 0.15s, transform 0.15s; }
.gd-go i { width: 24px; height: 24px; border-radius: 50%; background: #2a2a2e; color: #fff; display: grid; place-items: center; font-style: normal; font-size: 12px; }
.gd-go:hover, .gd-go:focus-visible { background: ${C.player}; transform: translateY(-2px); outline: none; }
.gd-go.off { opacity: 0.45; pointer-events: none; }
/* デイリー */
.gd-daily { padding: 16px; display: flex; flex-direction: column; gap: 14px; }
.gd-act { background: #f7f7f8; border: 1px solid #c9c9ce; padding: 14px 16px 16px; }
.gd-act h4 { margin: 0 0 12px; font-size: 15px; letter-spacing: 0.04em; display: flex; align-items: baseline; gap: 10px; } .gd-act h4 b { font-family: ${DISPLAY}; font-size: 22px; }
.gd-nodes { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.gd-node { background: #1f1f23; color: #fff; padding: 8px 4px 10px; text-align: center; }
.gd-node small { display: block; font-size: 11px; color: #c9c9ce; margin-bottom: 4px; }
.gd-node span { display: inline-flex; align-items: center; gap: 4px; font-family: ${DISPLAY}; font-weight: 700; font-size: 15px; } .gd-node svg { color: ${C.player}; }
.gd-ms { display: flex; flex-direction: column; gap: 6px; }
.gd-m { display: flex; align-items: center; gap: 12px; background: #f7f7f8; border: 1px solid #c9c9ce; padding: 10px 14px; font-size: 14px; font-weight: 600; }
.gd-m em { white-space: nowrap; margin-left: auto; font-style: normal; font-size: 12px; color: #6e6e76; font-weight: 500; }
.gd-m b { font-family: ${DISPLAY}; background: #2a2a2e; color: #fff; padding: 3px 10px; font-size: 13px; }
.gd-soon { padding: 40px 20px; text-align: center; color: #6e6e76; font-size: 15px; letter-spacing: 0.1em; }
/* 閉じる動き: 出てきたときの逆向き(タブは上へ・パネルは下へ沈む) */
@keyframes gd-out { to { opacity: 0; } }
@keyframes gd-up-out { to { opacity: 0; translate: 0 -24px; } }
@keyframes gd-down-out { to { opacity: 0; translate: 0 30px; } }
.gd.leaving { animation: gd-out 0.3s 0.06s ease-in forwards; pointer-events: none; }
.gd.leaving .gd-tabs { animation: gd-up-out 0.26s ease-in forwards; }
.gd.leaving .gd-panel { animation: gd-down-out 0.26s ease-in forwards; }
@media (prefers-reduced-motion: reduce) { .gd-tabs, .gd-panel, .gd-cat, .gd-entry, .gd.leaving, .gd.leaving * { animation: none !important; } }
@media (max-width: 899px) {
  .gd-tab { min-width: 0; flex: 1; padding: 11px 2px; font-size: 13px; gap: 3px; white-space: nowrap; } .gd-tab svg { font-size: 15px; }
  .gd-tabs { gap: 2px; padding-left: 8px; padding-right: 8px; }
  .gd-body { padding: 0 10px 28px; }
  .gd-panel { grid-template-columns: 1fr; }
  .gd-cats { flex-direction: row; padding: 10px 10px 0; overflow-x: auto; background: #dcdcdf; }
  .gd-cat { flex: none; height: 44px; border-bottom: 0; }
  .gd-eb { align-items: stretch; flex-direction: column; }
  .gd-go { width: 100%; }
}
`

// デイリー(形だけ。進み具合・受け取りは、まだ動かない)
const DAILY_MISSIONS = [
  { label: '理性の消費', sub: '60 / 120', pt: 20, n: 2 },
  { label: '相手を10倒す', pt: 20 },
  { label: '遺物の製造', pt: 40 },
  { label: 'キャラクター・武器のレベルアップ 1', pt: 20 },
  { label: 'ゲームログイン', pt: 20 },
]
function DailyView() {
  return (
    <div className="gd-daily">
      <div className="gd-act">
        <h4>活躍度 <b>0</b><span style={{ color: '#6e6e76', fontWeight: 500, fontSize: 13 }}>/ 100</span></h4>
        <div className="gd-nodes">
          {[20, 40, 60, 80, 100].map((n) => <div key={n} className="gd-node"><small>{n}</small><span><IconGem />40</span></div>)}
        </div>
      </div>
      <div className="gd-ms">
        {DAILY_MISSIONS.map((m) => <div key={m.label} className="gd-m">{m.label}{m.sub && <em>{m.sub}</em>}<em style={{ marginLeft: m.sub ? 0 : 'auto' }}>未達成</em><b>+{m.pt}</b></div>)}
      </div>
    </div>
  )
}

// 所持素材(周回でもらった素材の一覧)
function MaterialsView({ me }) {
  return (
    <div className="gd-daily" data-testid="gd-materials">
      <div className="gd-ms">
        {MATERIAL_ITEMS.map((m) => <div key={m.id} className="gd-m">{m.name}<em style={{ marginLeft: 'auto' }}>{me && me.materials ? me.materials[m.id] || 0 : '-'}</em></div>)}
      </div>
      {!me && <p style={{ color: '#6e6e76', fontSize: 13, margin: 0 }}>ログインすると、周回でもらった素材が貯まります。</p>}
    </div>
  )
}

export default function GuideScreen({ gems = null, me = null, onCpu, onRandom = null, onFarm = null, onHard = null, onGrandPrix = null, onRules, onExit }) {
  // 閉じる: すぐ消さずに、閉じる動き(出てきたときの逆向き)を見せてから、onExit を呼ぶ
  const [leaving, setLeaving] = useState(false)
  const leaveTimer = useRef(null)
  useEffect(() => () => clearTimeout(leaveTimer.current), [])
  const close = () => {
    if (leaving || !onExit) return
    const calm = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (calm) { onExit(); return }
    setLeaving(true)
    leaveTimer.current = setTimeout(onExit, 320)
  }
  // ★ ここに足す: { key, label, Icon, soon?, cats: [{ key, label, Icon, entries: [{ key, title, sub?, desc, rewards?: [{ label }], go }] }] }
  const soonEntry = (key, title, sub, desc) => ({ key, title, sub, desc })
  // 周回(試験空間): web/src/farm.js のステージから作る。もらえる素材は、レベル(難易度)で変わる
  const farmEntries = (cat) => FARM_STAGES.filter((st) => st.cat === cat).map((st) => ({
    key: `f-${st.id}`, title: st.name, sub: `Lv.${FARM_LEVELS[0]}〜${FARM_LEVELS[FARM_LEVELS.length - 1]} ・ 理性 ${FARM_COST[FARM_LEVELS[0]]}〜${FARM_COST[FARM_LEVELS[FARM_LEVELS.length - 1]]}`,
    desc: `${st.desc} CPU戦と同じ形で戦い、勝つともらえます(ログイン中のみ・挑戦回数の制限なし。始めるときに理性を使います)。`,
    rewards: [...new Set(Object.values(st.drops).flatMap((d) => Object.keys(d)))].map((id) => ({ label: itemName(id), icon: false })),
    go: onFarm ? () => onFarm(st.id) : undefined,
  }))
  const TABS = [
    { key: 'daily', label: 'デイリー', Icon: IconEvent, cats: [{ key: 'daily', label: 'デイリー', Icon: IconEvent, view: <DailyView /> }] },
    {
      key: 'farm', label: '周回', Icon: IconStore,
      cats: [
        { key: 'agent', label: '人材育成', Icon: IconAgents, entries: farmEntries('agent') },
        { key: 'weapon', label: '武器強化', Icon: IconPlay, entries: farmEntries('weapon') },
        { key: 'recreate', label: '危境再現', Icon: IconCareer, entries: [soonEntry('f-recreate', '危境再現', null, '育成素材を獲得できます。')] },
        { key: 'drill', label: '危境演習', Icon: IconRules, entries: [soonEntry('f-drill', '危境演習', null, '育成素材を獲得できます。')] },
        { key: 'point', label: '超域活性点', Icon: IconEvent, entries: [soonEntry('f-point', '超域活性点', null, '育成素材を獲得できます。')] },
        { key: 'mats', label: '所持素材', Icon: IconStore, view: <MaterialsView me={me} /> },
      ],
    },
    {
      key: 'battle', label: 'バトル', Icon: IconPlay,
      cats: [
        { key: 'cpu', label: 'CPU戦', Icon: IconPlay, entries: [{ key: 'cpu', title: 'CPU戦', sub: 'Lv.1〜4', desc: 'CPUの強さを選んで対戦します。勝つと、交易石がもらえます(ログイン中のみ・1日5回まで)。', rewards: [{ label: '10〜40' }], go: onCpu }] },
        onRandom
          ? { key: 'random', label: 'ランダムマッチ', Icon: IconAgents, entries: [{ key: 'pvp-random', title: 'ランダムマッチ', sub: 'ランク / カジュアル', desc: '知らない相手と、1対1で対戦します。ランクマッチでは、勝つとBPが増えます。', go: onRandom }] }
          : { key: 'random', label: 'ランダムマッチ', Icon: IconAgents, entries: [soonEntry('pvp-random', 'ランダムマッチ', null, '知らない相手と、1対1で対戦します。')] },
        { key: 'rules', label: 'ルール', Icon: IconRules, entries: [{ key: 'rules', title: 'ルール説明', desc: '対戦のルール(行動順・MP・進化など)を、順に読めます。', go: onRules }] },
      ],
    },
    {
      key: 'training', label: '訓練', Icon: IconParty,
      cats: [
        { key: 'basic', label: '基礎訓練', Icon: IconRules, entries: [soonEntry('t-basic', '基礎訓練', 'バトル共通', 'バトルに共通する内容を、訓練できます。')] },
        { key: 'char', label: 'キャラクター訓練', Icon: IconAgents, entries: [soonEntry('t-char', 'キャラクター訓練', 'キャラクター毎', 'キャラクターごとの内容を、訓練できます。')] },
      ],
    },
    { key: 'always', label: '常時', Icon: IconCareer, cats: [{ key: 'always-gp', label: 'グランプリ', Icon: IconCareer, entries: [{ key: 'a-gp', title: 'グランプリ', sub: '8人トーナメント', desc: '30分ごとに開かれる、8人の勝ち抜き戦です。参加は無料で、順位に応じて交易石がもらえます(ログイン中)。', go: onGrandPrix || undefined }] }, { key: 'always', label: '高難易度', Icon: IconCareer, entries: [{ key: 'a-hard-ai', title: '最強のCPU', sub: 'Lv.6', desc: '時間いっぱい先読みして、こちらの編成を見極めて戦う、最強のCPUです。能力値の上乗せはありません(読みだけが強い)。報酬はまだありません。', go: onHard || undefined }, soonEntry('a-hard', '高難易度コンテンツ', '一覧', '各種の高難易度戦闘コンテンツが、ここに並びます。')] }] },
  ]
  const [tab, setTab] = useRemembered('guide.tab', 'battle')
  const [cat, setCat] = useRemembered('guide.cat', null)
  const t = TABS.find((x) => x.key === tab) || TABS.find((x) => x.key === 'battle')
  const c = t.cats.find((x) => x.key === cat) || t.cats[0] || null
  const pick = (key) => { setTab(key); setCat(null) }
  return (
    <div className={`gd theme-dark${leaving ? ' leaving' : ''}`}>
      <style>{CSS}</style>
      <ScreenHeader title="案内所" onClose={close} right={<>{t.key === 'farm' && <Chip><span style={{ whiteSpace: 'nowrap' }}>理性 {me && me.sanity ? me.sanity.v : '-'}/{me && me.sanity ? me.sanity.max : SANITY_MAX}</span></Chip>}{gems != null && <Chip><IconGem style={{ color: '#ffe600' }} />{gems}</Chip>}</>} />
      <div className="gd-tabs" role="tablist">
        {TABS.map((x) => (
          <button key={x.key} type="button" role="tab" aria-selected={tab === x.key} data-testid={`gd-tab-${x.key}`} className={`gd-tab${tab === x.key ? ' on' : ''}${x.soon ? ' soon' : ''}`} onClick={() => pick(x.key)}>
            <x.Icon />{x.label}{x.soon && <span className="sm">準備中</span>}
          </button>
        ))}
      </div>
      <div className="gd-body">
        <div className="gd-panel theme-light">
          {c ? (
            <>
              <div className="gd-cats">
                {t.cats.map((k, i) => (
                  <button key={k.key} type="button" className={`gd-cat${c.key === k.key ? ' on' : ''}`} style={{ animationDelay: `${i * 60 + 100}ms` }} onClick={() => setCat(k.key)}><k.Icon />{k.label}</button>
                ))}
              </div>
              {c.view ? c.view : <div className="gd-list">
                {c.entries.map((e, i) => (
                  <div key={e.key} className="gd-entry" style={{ '--i': i }}>
                    <div className="gd-eh">{e.title}{e.sub && <span className="sub">{e.sub}</span>}</div>
                    <div className="gd-eb">
                      <div className="gd-desc">{e.desc}</div>
                      {e.rewards && <div className="gd-chips">{e.rewards.map((r, j) => <span key={j} className="gd-chip">{r.icon === false ? null : <IconGem />}{r.label}</span>)}</div>}
                      <button type="button" className={`gd-go${e.go ? '' : ' off'}`} data-testid={`gd-go-${e.key}`} onClick={e.go} disabled={!e.go}>{e.go ? '移動' : '準備中'}<i>▶</i></button>
                    </div>
                  </div>
                ))}
              </div>}
            </>
          ) : (
            <div className="gd-soon" style={{ gridColumn: '1 / -1' }}>準備中です</div>
          )}
        </div>
      </div>
    </div>
  )
}
