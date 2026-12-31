import bat from '../tokens/nightmare_token_03.js' // 召喚する「バット」は nightmare_token_03.js のキャラです

// キュートな悪魔・リリム(ローテーション: クロニクル・オブ・デスティニー = フォルダ 8 / タイプ: ー)
// 指定のタグ「全体攻撃・自傷」: 使えるタグに「自傷」がないので、「範囲攻撃」だけ付けている(タグ一覧 tags.js に足すなら言ってください)
export default {
  id: 'nightmare_8_01', name: 'キュートな悪魔・リリム', class: 'ナイトメア', rarity: 'bronze',
  stats: { hp: 176, atk: 143, def: 90, spd: 100 },
  tags: ['範囲攻撃', 'サブアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: '攻撃時', trigger: 'onAttack',
      desc: 'キャラクターすべてに100物理ダメージ。',
      log: 'キャラクターすべてに100物理ダメージ。',
      effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'physical', target: 'fieldChars' }],
    },
    {
      name: 'ラストワード', trigger: 'lastWord',
      desc: '『バット』1体を自分の場に召喚。',
      log: '『バット』1体を自分の場に召喚。',
      effects: [{ type: 'summon', count: 1, unit: bat }],
    },
  ],
}
