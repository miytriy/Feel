import truth from '../basic/witch_spell_06.js' // 使えるようにする「真理の召喚」

// スペル(プレイヤー能力): 自分のキャラのターン中、MPを使って1ターンに1回まで使える。キャラの行動は消費しない
// ローテーション: アズヴォルト・レヴナント(フォルダ 9)。タイプなし(ー)
export default {
  id: 'witch_spell_11', name: '過剰反応', class: 'ウィッチ/スペル', rarity: 'bronze',
  cost: 1, // MP
  desc: '『真理の召喚』3つを加える。',
  log: '『真理の召喚』3つを加える。',
  effects: [{ type: 'enableSpell', count: 3, spell: truth }],
}
