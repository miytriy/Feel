// 神域の物証(ローテーション: ニーゲルヘリア神殺事件 = フォルダ 10)。タイプなし(ー)
// 【証拠】(11/30 仕様): 証拠を持つアミュレットをアクトすることで、最も近い味方1体の行動順が10%アップする。自分の場の証拠の数は合算され、これは相手の能力で選ばれない。
// 証拠の数は、最初は1(仕様に数字が無いので仮)。アクトで自分の場の証拠が-1され、0になったアミュレットは消える
export default {
  id: 'royal_amulet_02', name: '神域の物証', class: 'ニュートラル', rarity: 'bronze', amulet: true,
  stats: { hp: 1, atk: 0, def: 0, spd: 100 }, // アミュレットには体力の概念がない(数字は使われません)
  skill: { name: '-', stat: 'atk', type: 'physical', mult: 0 },
  passives: ['evidence'], // 【証拠】
  traits: [{
    id: 'act', name: 'アクト', cost: 1, target: 'self', // repeatable を付けない = 1ターンに1回まで
    desc: '【アクト】最も近い味方1体の行動順10%アップ。自分の場の証拠を-1する。',
    log: '最も近い味方1体の行動順10%アップ。',
    effects: [
      { type: 'advance', pct: 10, target: 'nearestAlly' },
      { type: 'evidence', amount: -1 }, // 自分の場の証拠を-1する
    ],
  }],
}
