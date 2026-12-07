// 侮蔑の継承者・アジュラフリート(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: ー)
// 「場のフォロワーすべてに200物理ダメージ。」を3回 = 相手・自分の場のフォロワーに、1回ずつ順番に3回
const AOE200 = Array.from({ length: 3 }, () => [
  { type: 'damage', stat: 'atk', mult: 0, add: 200, dmgType: 'physical', target: 'enemies' },
  { type: 'damage', stat: 'atk', mult: 0, add: 200, dmgType: 'physical', target: 'allies' },
]).flat()

export default {
  id: 'dragon_3_02', name: '侮蔑の継承者・アジュラフリート', class: 'ドラゴン', rarity: 'legend',
  stats: { hp: 706, atk: 503, def: 200, spd: 27 },
  tags: ['継続ダメージ', 'メインアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'guard', // 【守護】
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '「場のフォロワーすべてに200物理ダメージ。」を3回行う。',
      log: '「場のフォロワーすべてに200物理ダメージ。」を3回行う。',
      effects: AOE200,
    },
    {
      name: '常時', trigger: 'onSurvive', condition: { selfTurn: true },
      desc: 'これがダメージを受けて破壊されなかったとき、自身のターンなら、相手のフォロワーすべてに100物理ダメージを割り振る。',
      log: 'これがダメージを受けて破壊されなかったとき、自身のターンなら、相手のフォロワーすべてに100物理ダメージを割り振る。',
      effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 100, split: true, dmgType: 'physical', target: 'enemies' }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: 'これを上限までヒールし、「自身のターン終了まで受けるダメージを0にする」を持つ。「場のフォロワーすべてに200物理ダメージ。」を3回行う。',
      log: 'これを上限までヒールし、「自身のターン終了まで受けるダメージを0にする」を持つ。「場のフォロワーすべてに200物理ダメージ。」を3回行う。',
      effects: [
        { type: 'heal', pctMax: 100, target: 'self' },
        { type: 'gainKeyword', keyword: 'noDamage', target: 'self', untilTurnEnd: true },
        ...AOE200,
      ],
    },
  ],
}
