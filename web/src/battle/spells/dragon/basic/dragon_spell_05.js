// スペル(プレイヤー能力): token: true のスペルは編成(スペルセット)に入れられない。トークン/スペル
// 烈絶の滅牙(ローテーション: ー / クラス: ドラゴン / レア度: レジェンド)
export default {
  id: 'dragon_spell_05', name: '烈絶の滅牙', class: 'ドラゴン/スペル', rarity: 'legend', token: true,
  cost: 0, // MP
  desc: '場のフォロワーすべてに100物理ダメージ。',
  log: '場のフォロワーすべてに100物理ダメージ。',
  effects: [
    { type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'physical', target: 'enemies' }, // 相手の場のフォロワーすべて
    { type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'physical', target: 'allies' }, // 自分の場のフォロワーすべて
  ],
}
