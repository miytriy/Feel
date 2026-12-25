import orca from '../1/tokens/dragon_token_02.js' // 召喚する「大海のオルカ」

// 波揺花・ユウベ(ローテーション: 花酔遊戯 = フォルダ 5 / タイプ: ー)
export default {
  id: 'dragon_5_02', name: '波揺花・ユウベ', class: 'ドラゴン', rarity: 'legend',
  stats: { hp: 233, atk: 112, def: 100, spd: 84 },
  tags: ['展開', '強化', 'サポーター'], // 最後の1つは役割系
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『大海のオルカ』1体を自分の場に召喚。',
      log: '『大海のオルカ』1体を自分の場に召喚。',
      effects: [{ type: 'summon', count: 1, unit: orca }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '自分の場・手持ちのユニット1つを選ぶ。それを捨てる。自分のMP最大値を+1する。自分は『クレスト：波揺花・ユウベ』を持つ。',
      log: '自分の場・手持ちのユニット1つを選ぶ。それを捨てる。自分のMP最大値を+1する。自分は『クレスト：波揺花・ユウベ』を持つ。',
      effects: [
        { type: 'discardPick' },
        { type: 'mpMax', amount: 1 },
        {
          type: 'crest',
          crest: {
            name: '波揺花・ユウベ',
            desc: '自分の海洋・フォロワーが攻撃するとき、ターン終了まで、それは+100/+0する。味方のターンごとに1回、『大海のオルカ』1体を自分の場に召喚。2回に1回有効。',
            passives: [
              {
                name: 'クレスト', trigger: 'allyAttack', enterType: '海洋', enterFollower: true,
                desc: '自分の海洋・フォロワーが攻撃するとき、ターン終了まで、それは+100/+0する。',
                log: 'ターン終了まで、それは+100/+0する。',
                effects: [{ type: 'buff', stat: 'atk', flat: 100, turns: 1, target: 'entered' }],
              },
              {
                name: 'クレスト', trigger: 'allyTurnStart', everyTurns: 2,
                desc: '味方のターンごとに1回、『大海のオルカ』1体を自分の場に召喚。2回に1回有効。',
                log: '『大海のオルカ』1体を自分の場に召喚。',
                effects: [{ type: 'summon', count: 1, unit: orca }],
              },
            ],
          },
        },
      ],
    },
  ],
}
