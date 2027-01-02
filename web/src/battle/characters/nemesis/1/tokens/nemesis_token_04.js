// ロイド(トークン。ローテーション: ー / タイプ: 人形 / レア度: レジェンド)
export default {
  id: 'nemesis_token_04', name: 'ロイド', class: 'ネメシス', rarity: 'legend', token: true, type: '人形',
  stats: { hp: 101, atk: 638, def: 500, spd: 81 },
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'guard', // 【守護】
    'abilityLure', // 【常時】相手は能力でこれしか選べない(単体指定の能力の対象に、これしかならない)
  ],
}
