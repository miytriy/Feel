import jikken from '../../../characters/witch/9/witch_9_01.js' // 召喚する「没入の実験体」

// スペル(プレイヤー能力): 烏ノ涅(ローテーション: アズヴォルト・レヴナント = フォルダ 9 / タイプ: ー)
export default {
  id: 'witch_spell_13', name: '烏ノ涅', class: 'ウィッチ/スペル', rarity: 'gold',
  cost: 5, // MP
  desc: '『没入の実験体』1体を自分の場に召喚する。「相手の場のフォロワーからランダム1体に400の物理ダメージ。」を2回行う。',
  log: '『没入の実験体』1体を自分の場に召喚する。「相手の場のフォロワーからランダム1体に400の物理ダメージ。」を2回行う。',
  effects: [
    { type: 'summon', count: 1, unit: jikken },
    { type: 'damage', stat: 'atk', mult: 0, add: 400, dmgType: 'physical', target: 'enemyFollowerRandom', repeat: 2 },
  ],
}
