// 愛絶の飛翔(ローテーション: ー / クラス: ナイトメア / レア度: レジェンド / タイプ: トークン/スペル)。ルルナイ&ヴァーナレクのファンファーレ【モード】(2)で自分に加える(token: true)
export default {
  id: 'nightmare_spell_07', name: '愛絶の飛翔', class: 'ナイトメア/スペル', rarity: 'legend', token: true,
  cost: 0, // MP
  desc: '自分の場の『絶叫と愛絶の顕現・ルルナイ&ヴァーナレク』1体を選ぶ。それは【疾走】を持つ。',
  log: '自分の場の『絶叫と愛絶の顕現・ルルナイ&ヴァーナレク』1体を選んで、それは【疾走】を持つ。',
  effects: [{ type: 'gainKeyword', keyword: 'dash', target: 'allyFollowerOne', onlyName: '絶叫と愛絶の顕現・ルルナイ&ヴァーナレク', choose: true }],
}
