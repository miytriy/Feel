// 絢爛なる鳳凰・ほーちゃん(ローテーション: インフィニティ・エボルヴ = フォルダ 2 / タイプ: ー)
export default {
  id: 'dragon_2_02', name: '絢爛なる鳳凰・ほーちゃん', class: 'ドラゴン', rarity: 'legend',
  stats: { hp: 417, atk: 435, def: 90, spd: 34 },
  tags: ['促進', 'サポーター'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分の場のフォロワーすべてのそれぞれ速度の半分の値分アップ。行動順20%アップ。',
      log: '自分の場のフォロワーすべての速度を、それぞれの速度の半分の値分アップ。行動順20%アップ。',
      effects: [
        { type: 'buff', stat: 'spd', pct: 50, target: 'allyFollowers' }, // それぞれの速度の半分(=+50%)
        { type: 'advance', pct: 20, target: 'allyFollowers' },
      ],
    },
  ],
}
