// スペル(プレイヤー能力): 絶大の証明(トークン / ローテーション: ー / レア度: レジェンド / タイプ: ー)。マゼルベインのファンファーレで加わる
export default {
  id: 'neutral_spell_06', name: '絶大の証明', class: 'ニュートラル/スペル', rarity: 'legend', token: true,
  cost: 4, // MP
  desc: '相手の場のフォロワー1体を選ぶ。それを破壊。',
  log: '相手の場のフォロワー1体を選ぶ。それを破壊。',
  effects: [{ type: 'destroy', target: 'enemyFollowerOne', choose: true }],
}
