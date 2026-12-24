// 十天衆の頭目・シエテ(レジェンド / ローテーション: 蒼空の六竜 = フォルダ 4)。タイプ: ー
// 【アクティブ】【奥義】: MPを10消費(奥義ゲージ10以上のときだけ使える)。自分の場の進化前のフォロワーすべては進化する(EPは使わない)。
// 【解放奥義】(ゲージ15以上で使ったとき)は、進化するのではなく超進化する(SEPは使わない)。engine の evolve 効果(target: 'allies', superIfLiberation)
export default {
  id: 'royal_4_02', name: '十天衆の頭目・シエテ', class: 'ロイヤル', rarity: 'legend',
  stats: { hp: 341, atk: 461, def: 100, spd: 70 },
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [],
  traits: [{
    id: 'active', name: 'アクティブ', cost: 10, target: 'self', condition: { ultimate: true },
    desc: '【アクティブ】【奥義】MPを10消費する。自分の場の進化前のフォロワーすべては進化する。【解放奥義】進化するのではなく超進化する。',
    log: '自分の場の進化前のフォロワーすべては進化する。【解放奥義】進化するのではなく超進化する。',
    effects: [{ type: 'evolve', target: 'allies', superIfLiberation: true }],
  }],
}
