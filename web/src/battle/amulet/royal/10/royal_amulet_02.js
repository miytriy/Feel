// 神域の物証(ローテーション: ニーゲルヘリア神殺事件 = フォルダ 10)。タイプなし(ー)
// 【証拠】は、仕様を後で受け取る(未実装)。いまは「最も近い味方1体の行動順10%アップ」だけが働く。証拠の数を減らす効果は、仕様が決まったら足す
export default {
  id: 'royal_amulet_02', name: '神域の物証', class: 'ロイヤル', rarity: 'bronze', amulet: true,
  stats: { hp: 1, atk: 0, def: 0, spd: 100 }, // アミュレットには体力の概念がない(数字は使われません)
  skill: { name: '-', stat: 'atk', type: 'physical', mult: 0 },
  passives: [],
  traits: [{
    id: 'act', name: 'アクト', cost: 1, target: 'self', // repeatable を付けない = 1ターンに1回まで
    desc: '【アクト】最も近い味方1体の行動順10%アップ。自分の場の証拠を-1する。',
    log: '最も近い味方1体の行動順10%アップ。',
    effects: [
      { type: 'advance', pct: 10, target: 'nearestAlly' },
      // 自分の場の証拠を-1する: 【証拠】の仕様待ち(未実装)
    ],
  }],
}
