// 豪胆な副団長・ゲルト(ローテーション: インフィニティ・エボルヴ = フォルダ 2)。シルバー・ロイヤル。タイプ: ー
export default {
  id: 'royal_2_04', name: '豪胆な副団長・ゲルト', class: 'ロイヤル', rarity: 'silver',
  stats: { hp: 360, atk: 330, def: 90, spd: 83 },
  tags: ['強化', 'バッファー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'guard', // 【守護】
    {
      // 自分のターン終了時(turnEnd)。allyEvolved: 自分の場に、進化後のフォロワー(キャラ・召喚物)がいる
      name: '常時', trigger: 'turnEnd', condition: { allyEvolved: true },
      desc: '自分のターン終了時、自分の場に進化後のフォロワーがあるなら、自分の場のフォロワーすべては+100/+100する。',
      log: '自分の場のフォロワーすべては+100/+100する。',
      effects: [
        { type: 'buff', stat: 'atk', flat: 100, target: 'allyFollowers' },
        { type: 'maxHp', flat: 100, target: 'allyFollowers' },
      ],
    },
  ],
}
