// 没入の実験体(ローテーション: アズヴォルト・レヴナント = フォルダ 9 / タイプ: ー)
export default {
  id: 'witch_9_01', name: '没入の実験体', class: 'ウィッチ', rarity: 'bronze',
  stats: { hp: 200, atk: 200, def: 90, spd: 90 },
  tags: ['自己強化', 'サブアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'rush', // 【突進】
    {
      name: 'ファンファーレ', trigger: 'fanfare', condition: { enteredOthers: { name: '没入の実験体', atLeast: 5 } },
      desc: 'このバトル中に場に出た自分の他の『没入の実験体』の枚数が5以上なら、これは+300/+300する。',
      log: 'これは+300/+300する。',
      effects: [
        { type: 'buff', stat: 'atk', flat: 300, target: 'self' },
        { type: 'maxHp', flat: 300, target: 'self' },
      ],
    },
  ],
}
