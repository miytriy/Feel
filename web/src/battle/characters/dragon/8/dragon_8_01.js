// 金銀絢爛・リュミオール&アルジェンテ(ローテーション: クロニクル・オブ・デスティニー = フォルダ 8 / タイプ: ー)
export default {
  id: 'dragon_8_01', name: '金銀絢爛・リュミオール&アルジェンテ', class: 'ドラゴン', rarity: 'legend',
  stats: { hp: 618, atk: 621, def: 114, spd: 38 },
  tags: ['範囲攻撃', 'サポーター'], // 指定は「サポート」。使えるタグは「サポーター」
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '最も近い味方1体の行動順30%アップ。',
      log: '最も近い味方1体の行動順30%アップ。',
      effects: [{ type: 'advance', pct: 30, target: 'nearestAlly' }],
    },
  ],
  traits: [
    {
      id: 'active_aoe', name: 'アクティブ', cost: 2, target: 'self', // MPを2消費
      desc: 'MPを2消費する。相手の場のフォロワーすべてに400物理ダメージ。',
      log: '相手の場のフォロワーすべてに400物理ダメージ。',
      effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 400, dmgType: 'physical', target: 'enemyFollowers' }],
    },
  ],
  // 80アクセラレート: 本体とは別の速度80で番が回る。使うと、次回の行動ターンが消費される
  accelerate: {
    id: 'accel_80', name: 'アクセラレート_80', speed: 80, cost: 0, target: 'self',
    desc: '自分のMP最大値を+1する。(この技を使用した場合、次回の行動ターンが消費される)',
    effects: [{ type: 'mpMax', amount: 1 }],
  },
}
