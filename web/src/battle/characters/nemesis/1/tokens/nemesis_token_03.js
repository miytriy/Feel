// ヴィクトリア(トークン。ローテーション: ー / タイプ: 人形 / レア度: レジェンド)
export default {
  id: 'nemesis_token_03', name: 'ヴィクトリア', class: 'ネメシス', rarity: 'legend', token: true, type: '人形',
  stats: { hp: 100, atk: 600, def: 500, spd: 80 },
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'rush', // 【突進】
    {
      // 召喚物(アミュレットは含まない)への攻撃のときだけ、ターゲットにX(= これの攻撃力)ダメージ
      name: '攻撃時', trigger: 'onAttack', desc: '召喚物への攻撃なら、ターゲットにXダメージ。Xはこれの攻撃力である。', log: 'ターゲットに攻撃力と同じ値のダメージ。',
      effects: [{ type: 'damage', stat: 'atk', mult: 1, dmgType: 'physical', target: 'opponent', filter: { field: 'summon', follower: true } }],
    },
  ],
}
