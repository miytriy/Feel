// スペル(プレイヤー能力): token: true のスペルは編成(スペルセット)に入れられない。トークン/スペル
// 絶命の痛撃(ローテーション: 絶傑の継承者 / クラス: エルフ / レア度: レジェンド)
export default {
  id: 'elf_spell_06', name: '絶命の痛撃', class: 'エルフ/スペル', rarity: 'legend', token: true,
  cost: 6, // MP
  desc: '相手のフォロワーすべてに600物理ダメージを割り振る。自分の場に『絶命の顕現・エズディア』があるなら、600物理ダメージではなく2000物理ダメージ。',
  log: '相手のフォロワーすべてに600物理ダメージを割り振る。自分の場に『絶命の顕現・エズディア』があるなら、600物理ダメージではなく2000物理ダメージ。',
  effects: [
    { type: 'damage', stat: 'atk', mult: 0, add: 600, split: true, dmgType: 'physical', target: 'enemies', condition: { noFieldHasName: '絶命の顕現・エズディア' } },
    { type: 'damage', stat: 'atk', mult: 0, add: 2000, split: true, dmgType: 'physical', target: 'enemies', condition: { fieldHasName: '絶命の顕現・エズディア' } },
  ],
}
