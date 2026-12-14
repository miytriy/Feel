// 混融の継承者・シャム=ナクア(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: アサイラント)
export default {
  id: 'nightmare_3_01', name: '混融の継承者・シャム=ナクア', class: 'ナイトメア', rarity: 'legend', type: 'アサイラント',
  stats: { hp: 270, atk: 249, def: 90, spd: 88 },
  tags: [], // タグの指定なし
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  // 信仰: バトル開始時に、クレストエリアに置かれる。シャム=ナクアがいなくなっても残る
  faith: {
    name: '信仰：混融の継承者・シャム=ナクア', faith: true,
    rules: ['信仰値は0から始まる。'],
    passives: [
      { name: '信仰', trigger: 'allyMode', desc: '自分が【モード】を選んだとき、信仰値を+1する。', log: '信仰値を+1する。', effects: [{ type: 'faith', amount: 1 }] },
    ],
  },
  passives: [
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '相手の場のフォロワー1体を選ぶ。それを破壊して、同名のフォロワー1体を自分の場に召喚。',
      log: '相手の場のフォロワー1体を破壊して、同名のフォロワー1体を自分の場に召喚。',
      effects: [
        { type: 'pick', target: 'enemyFieldOne', choose: true },
        { type: 'destroy', target: 'enemyFieldOne', settle: true },
        { type: 'copyFollower', fromEnemy: true },
      ],
    },
  ],
  traits: [
    {
      id: 'active_faith', name: 'アクティブ', cost: 0, target: 'self', condition: { faith: 10 },
      desc: '信仰値を-10して、自分の信仰は「自分が選ぶ【モード】の数を+1する。」を持つ。',
      log: '信仰値を-10して、自分の信仰は「自分が選ぶ【モード】の数を+1する。」を持つ。',
      effects: [{ type: 'faith', amount: -10 }, { type: 'faithRule', rule: 'modeExtra', amount: 1 }],
    },
  ],
}
