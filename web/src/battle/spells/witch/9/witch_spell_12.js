import jikken from '../../../characters/witch/9/witch_9_01.js' // 召喚する「没入の実験体」

// スペル(プレイヤー能力): 人らしい愛(ローテーション: アズヴォルト・レヴナント = フォルダ 9 / タイプ: ー)
export default {
  id: 'witch_spell_12', name: '人らしい愛', class: 'ウィッチ/スペル', rarity: 'silver',
  cost: 5, // MP
  desc: '『没入の実験体』2体を自分の場に召喚する。それは+50/+0する。',
  log: '『没入の実験体』2体を自分の場に召喚する。それは+50/+0する。',
  effects: [{ type: 'summon', count: 2, unit: jikken, plusAtk: 50, plusHp: 0 }],
}
