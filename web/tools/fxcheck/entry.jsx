// 演出の再発チェック用の画面。本物の BattleScreen に、シナリオ(?s=名前)の編成を渡して流す。
import { createRoot } from 'react-dom/client'
import BattleScreen from '../../src/BattleScreen.jsx'
import baz from '../../src/battle/characters/witch/2/witch_2_03.js' // バーゼント: オニオン軍団を2体召喚
import wil from '../../src/battle/characters/witch/1/witch_11.js'   // ウィリアム: ファンファーレで全体攻撃

const dummy = { id: 'dum', name: 'ダミー', class: 'ウィッチ', rarity: 'bronze', stats: { hp: 99999, atk: 10, def: 90, spd: 10 }, skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }, passives: [] }
// 全体攻撃のファンファーレ(ウィリアムのXを100固定にしたもの)。遅く動く(後から出す)
const aoe = { ...wil, stats: { ...wil.stats, spd: 5 }, passives: wil.passives.map((p) => (p.name === 'ファンファーレ' ? { ...p, effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'magic', target: 'enemyFollowers' }] } : p)) }
const fastBaz = { ...baz, stats: { ...baz.stats, spd: 999 } }
const SCENARIOS = {
  summon2: { mine: [baz], foe: [dummy] },       // 2体召喚: 召喚の演出は、1体につき1回
  aoe_on_summons: { mine: [fastBaz], foe: [aoe] }, // 召喚のあとの全体攻撃: ダメージの演出は、当たった1体につき1回
}
const sc = SCENARIOS[new URLSearchParams(location.search).get('s')] || SCENARIOS.summon2
createRoot(document.getElementById('r')).render(<BattleScreen format="rotation" cpuDelay={700} levelInit={1} teamInit={sc.mine} spellsInit={[]} testInit={{ team: sc.foe, spells: [] }} onExit={() => {}} />)
