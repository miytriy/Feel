// 律する《正義》・イランツァ(ローテーション: 花酔遊戯 = フォルダ 5 / タイプ: ー)
export default {
  id: 'dragon_5_01', name: '律する《正義》・イランツァ', class: 'ドラゴン', rarity: 'legend',
  stats: { hp: 821, atk: 802, def: 90, spd: 18 },
  tags: ['コントロール', 'メインアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'guard', // 【守護】
    {
      name: '常時', trigger: 'turnEnd',
      desc: '自身のターン終了時、これが進化前なら、相手の場のフォロワーからランダム2体に400物理ダメージ。自分の場のキャラクターすべてに400ヒールを割り振る。進化後なら、相手の場のキャラクターすべてに400物理ダメージを割り振る。',
      log: '相手の場のフォロワーからランダム2体に400物理ダメージ。自分の場のキャラクターすべてに400ヒールを割り振る。',
      logIf: [{ condition: { evolved: true }, log: '相手の場のキャラクターすべてに400物理ダメージを割り振る。' }], // 進化後は、置き換わる
      effects: [
        { type: 'damage', stat: 'atk', mult: 0, add: 400, dmgType: 'physical', target: 'enemyFollowerRandom', count: 2, condition: { evolved: false } }, // 重ならないランダム2体
        { type: 'heal', flat: 400, split: true, target: 'allies', condition: { evolved: false } }, // 「割り振る」= 合計400を、人数で等分する
        { type: 'damage', stat: 'atk', mult: 0, add: 400, split: true, dmgType: 'physical', target: 'enemies', condition: { evolved: true } },
      ],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: 'これは【守護】を失う。これは【威圧】を持つ。',
      log: 'これは【守護】を失う。これは【威圧】を持つ。',
      effects: [
        { type: 'loseKeyword', keyword: 'guard', target: 'self' },
        { type: 'gainKeyword', keyword: 'intimidate', target: 'self' },
      ],
    },
  ],
}
