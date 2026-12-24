// アルス・マグナ(ローテーション: ー / クラス: ウィッチ / レア度: レジェンド / タイプ: トークン/スペル)。カリオストロのファンファーレ・クレストで自分の手持ちに加える(token: true)
// スペル(プレイヤー能力): 自分のキャラのターン中、MPを使って1ターンに1回まで使える
export default {
  id: 'witch_spell_14', name: 'アルス・マグナ', class: 'ウィッチ/スペル', rarity: 'legend', token: true,
  cost: 1, // MP
  desc: '相手の場のフォロワー1体を選ぶ。それに200魔法ダメージ。自分のキャラクターを100割りふり回復。',
  log: '相手の場のフォロワー1体を選ぶ。それに200魔法ダメージ。自分のキャラクターを100割りふり回復。',
  effects: [
    { type: 'damage', stat: 'mag', mult: 0, add: 200, dmgType: 'magic', target: 'enemyOne', choose: true },
    { type: 'heal', flat: 100, split: true, target: 'allyField' }, // 「割りふる」= 合計100を、自分の場のキャラクターの人数で等分する
  ],
}
