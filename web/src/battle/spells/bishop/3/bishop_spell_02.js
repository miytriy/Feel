// 絶望の奔流(ローテーション: ー / クラス: ビショップ / レア度: レジェンド / タイプ: ー)。絶望の顕現・マーウィンのファンファーレで自分に加える(token: true)
export default {
  id: 'bishop_spell_02', name: '絶望の奔流', class: 'ビショップ/スペル', rarity: 'legend', token: true,
  cost: 2, // MP
  desc: '相手の場のフォロワーからランダム1枚を消滅。自分のクレストすべてのカウントを+1する。',
  log: '相手の場のフォロワーからランダム1枚を消滅。自分のクレストすべてのカウントを+1する。',
  effects: [
    { type: 'vanish', target: 'enemyFollowerRandom' },
    { type: 'crestCount', amount: 1 }, // カウントダウンを持つクレストだけが動く
  ],
}
