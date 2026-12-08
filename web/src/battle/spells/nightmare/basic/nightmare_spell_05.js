import shinsei from '../../../amulet/royal/10/royal_amulet_02.js' // 召喚する「神域の物証」

// 遺言の聴取(ローテーション: ー / クラス: ナイトメア / レア度: シルバー / タイプ: ー)。残思探偵・ノクターンが進化時に自分に加える(token: true)
// 【エンハンス_N】: MPが足りるとき、Nを払って使うと、ふつうの効果のあとに追加の効果が働く(「1つではなく2つ」= 1つ多く召喚して、合計2つ)
// ※ カードはコストMP1・エンハンス_1 だが、エンハンスはコストより大きくする決まりなので、エンハンスは2にしている(仮定)
export default {
  id: 'nightmare_spell_05', name: '遺言の聴取', class: 'ナイトメア/スペル', rarity: 'silver', token: true,
  cost: 1, // MP
  desc: '『神域の物証』1つを召喚。【エンハンス_2】1つではなく2つ。',
  log: '『神域の物証』1つを召喚。',
  effects: [{ type: 'summon', count: 1, unit: shinsei }],
  enhance: {
    cost: 2,
    desc: '', // desc にまとめて書いてあるので、ここは空
    log: '『神域の物証』をもう1つ召喚(合計2つ)。',
    effects: [{ type: 'summon', count: 1, unit: shinsei }],
  },
}
