// スペル(プレイヤー能力): 干絶の甘露(トークン / ローテーション: ー / レア度: レジェンド / タイプ: ー)
export default {
  id: 'neutral_spell_04', name: '干絶の甘露', class: 'ニュートラル/スペル', rarity: 'legend', token: true,
  cost: 5, // MP
  desc: '相手の場のフォロワーからランダム2体に500確定ダメージ。',
  log: '相手の場のフォロワーからランダム2体に500確定ダメージ。',
  effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 500, dmgType: 'true', target: 'enemyFollowerRandom', count: 2 }],
}
