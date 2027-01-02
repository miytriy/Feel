// ロイド(トークン。タイプ: 人形)。※能力値・能力は、まだ教えてもらっていないので、仮(操り人形と同じ)。教えてもらったら直す
export default {
  id: 'nemesis_token_04', name: 'ロイド', class: 'ネメシス', rarity: 'bronze', token: true, type: '人形',
  stats: { hp: 100, atk: 100, def: 90, spd: 110 },
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'rush', // 【突進】
    { name: '相手のターン終了時', trigger: 'enemyTurnEnd', condition: { acted: true }, desc: '自身の行動終了後の相手のターン終了時、これを破壊。', effects: [{ type: 'destroy', target: 'self' }] },
  ],
}
