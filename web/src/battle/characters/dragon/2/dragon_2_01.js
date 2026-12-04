import breath from '../../../spells/dragon/1/tokens/dragon_spell_token_01.js' // 加える「銀氷の吐息」

// 銀氷の竜少女・フィルレイン(ローテーション: インフィニティ・エボルヴ = フォルダ 2 / タイプ: ー)
export default {
  id: 'dragon_2_01', name: '銀氷の竜少女・フィルレイン', class: 'ドラゴン', rarity: 'legend',
  stats: { hp: 232, atk: 246, def: 90, spd: 82 },
  tags: ['範囲攻撃', 'メインアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'finisher', // 【必殺】
    {
      // 【覚醒】= condition: { awaken: true }(自分のMP最大値が7以上)。enableSpell = 自分のスペルとして、1回分使えるようにする
      name: 'ファンファーレ', trigger: 'fanfare', condition: { awaken: true },
      desc: '【覚醒】なら、『銀氷の吐息』1つを自分に加える。',
      log: '『銀氷の吐息』1つを自分に加える。',
      effects: [{ type: 'enableSpell', count: 1, spell: breath }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '相手の場のフォロワーすべてに100の物理ダメージ。',
      log: '相手の場のフォロワーすべてに100の物理ダメージ。',
      effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'physical', target: 'enemyFollowers' }],
    },
  ],
}
