// スペル(プレイヤー能力): 自分のキャラのターン中、MPを使って1ターンに1回まで使える。キャラの行動は消費しない
// 残虐の炸裂(ローテーション: 花酔遊戯 = フォルダ 5 / クラス: ナイトメア / レア度: シルバー / タイプ: ー)
// ルール: 体力が同じなら、同じ体力のキャラクターすべてが対象。(例: 自分190・相手200 → 自分だけ300ダメージ / お互い200 → お互いに300ダメージ)
export default {
  id: 'nightmare_spell_08', name: '残虐の炸裂', class: 'ナイトメア/スペル', rarity: 'silver',
  cost: 2, // MP
  desc: '体力最小のキャラクターすべてに300物理ダメージ。',
  effects: [
    { type: 'damage', stat: 'atk', mult: 0, add: 300, dmgType: 'physical', target: 'fieldMinHp' },
  ],
}
