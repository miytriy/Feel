// 絶叫の拡散(ローテーション: ー / クラス: ナイトメア / レア度: レジェンド / タイプ: トークン/スペル)。ルルナイ&ヴァーナレクのファンファーレ【モード】(1)で自分に加える(token: true)
// fromOrigin: 召喚するのは、このスペルを加えた『絶叫と愛絶の顕現・ルルナイ&ヴァーナレク』(加えるときにエンジンが入れる)
export default {
  id: 'nightmare_spell_06', name: '絶叫の拡散', class: 'ナイトメア/スペル', rarity: 'legend', token: true,
  cost: 0, // MP
  desc: '『絶叫と愛絶の顕現・ルルナイ&ヴァーナレク』2体を自分の場に召喚。それは【突進】を持つ。',
  log: '『絶叫と愛絶の顕現・ルルナイ&ヴァーナレク』2体を自分の場に召喚。それは【突進】を持つ。',
  effects: [{ type: 'summon', count: 2, fromOrigin: true, unit: null, gainKeyword: 'rush' }],
}
