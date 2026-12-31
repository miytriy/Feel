// 演出の再発チェック用の画面。本物の BattleScreen に、シナリオ(?s=名前)の編成を渡して流す。
import { createRoot } from 'react-dom/client'
import BattleScreen, { UnitCard } from '../../src/BattleScreen.jsx'
import { createBattle } from '../../src/battle/engine.js'
import baz from '../../src/battle/characters/witch/2/witch_2_03.js' // バーゼント: オニオン軍団を2体召喚
import { ALL_CHARACTERS } from '../../src/battle/characters/index.js'
import wil from '../../src/battle/characters/witch/1/witch_11.js'   // ウィリアム: ファンファーレで全体攻撃

const dummy = { id: 'dum', name: 'ダミー', class: 'ウィッチ', rarity: 'bronze', stats: { hp: 99999, atk: 10, def: 90, spd: 10 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
// 全体攻撃のファンファーレ(ウィリアムのXを100固定にしたもの)。遅く動く(後から出す)
const aoe = { ...wil, stats: { ...wil.stats, spd: 5 }, passives: wil.passives.map((p) => (p.name === 'ファンファーレ' ? { ...p, effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'magic', target: 'enemyFollowers' }] } : p)) }
const fastBaz = { ...baz, stats: { ...baz.stats, spd: 999 } }
const SCENARIOS = {
  summon2: { mine: [baz], foe: [dummy] },       // 2体召喚: 召喚の演出は、1体につき1回
  aoe_on_summons: { mine: [fastBaz], foe: [aoe] }, // 召喚のあとの全体攻撃: ダメージの演出は、当たった1体につき1回
}
// 全キャラ用: ?s=team&ids=a,b,c の3体を自分のチームにして、HPの多いダミー3体と戦う(全体攻撃・複数召喚・味方への効果、どれも起きる)
const q = new URLSearchParams(location.search)
const byId = (id) => ALL_CHARACTERS.find((c) => c.id === id)
SCENARIOS.team = { mine: (q.get('ids') || '').split(',').map(byId).filter(Boolean), foe: [dummy, { ...dummy, id: 'dum2' }, { ...dummy, id: 'dum3' }] }
window.__feelIds = ALL_CHARACTERS.filter((c) => !c.token).map((c) => c.id) // check.mjs が全キャラを3体ずつに分けるための一覧
SCENARIOS.hint = { mine: [{ ...dummy, id: 'me', name: 'ミー', stats: { hp: 999, atk: 10, def: 10, spd: 999 } }], foe: [{ ...dummy, id: 'gd', name: 'ガード', passives: ['guard'] }, { ...dummy, id: 'pl', name: 'ふつう' }] } // 攻撃できない操作のヒントを確かめる
const w9 = ALL_CHARACTERS.find((c) => c.id === 'witch_9_03')
SCENARIOS.crest = { mine: [{ ...w9, stats: { ...w9.stats, spd: 999 }, passives: [...w9.passives.filter((p) => p.trigger === 'onEvolve').map((p) => ({ ...p, trigger: 'fanfare' })), ...w9.passives.filter((p) => p.trigger !== 'onEvolve')] }], foe: [dummy] } // クレストを置く(置いたときの演出を確かめる。ファンファーレで置くように変えたもの)
const odin = ALL_CHARACTERS.find((c) => c.id === 'neutral_2_06')
SCENARIOS.odin = { mine: [{ ...dummy, id: 'dm1', name: 'ダミー1' }, { ...dummy, id: 'dm2', name: 'ダミー2' }], foe: [{ ...odin, stats: { ...odin.stats, spd: 999 } }] } // オーディン(相手側・CPUが自動で対象を選ぶ): 消滅の専用演出
const sc = SCENARIOS[q.get('s')] || SCENARIOS.summon2
if (q.get('s') === 'frames') { // 枠の見た目の確認用: 進化前と進化後(イラストあり・なし)を並べる
  const st = createBattle([baz, wil, ALL_CHARACTERS.find((c) => c.id === 'witch_08') || wil], [dummy], {})
  const us = st.units.filter((u) => u.team === 'A')
  const cards = [...us.map((u) => ({ ...u })), ...us.map((u) => ({ ...u, evolved: true, atk: u.atk + 200, hp: u.hp + 200 }))]
  createRoot(document.getElementById('r')).render(<div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: 16, background: '#0b1018', width: 420 }}>{cards.map((u, i) => <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><UnitCard unit={u} big={i % 2 === 1} /></div>)}</div>)
} else
createRoot(document.getElementById('r')).render(<BattleScreen format="rotation" cpuDelay={700} levelInit={1} teamInit={sc.mine} spellsInit={[]} testInit={{ team: sc.foe, spells: [] }} onExit={() => {}} />)
