// 破壊の継承者・アクシア(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: ー)。タグの指定はなし
export default {
  id: 'nemesis_3_02', name: '破壊の継承者・アクシア', class: 'ネメシス', rarity: 'legend',
  stats: { hp: 463, atk: 214, def: 200, spd: 83 },
  tags: [],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'guard', // 【守護】
    'noAbilityDestroy', // 能力によって破壊できない(土の印と同じ。オレンジの円が出る)
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '相手の場のキャラクターすべてにX×60ダメージ。Xは自分の場の他のユニットの数である。自分の場の他のユニットすべてを破壊。',
      log: '相手の場のキャラクターすべてにX×60ダメージ。自分の場の他のユニットすべてを破壊。',
      effects: [
        { type: 'damage', stat: 'atk', mult: 0, add: 0, perOtherUnit: 60, dmgType: 'physical', target: 'enemies' }, // ダメージの種類の指定はないので、物理(仮定)。X は破壊より先に数える
        { type: 'destroy', target: 'otherAllyField', settle: true },
      ],
    },
  ],
}
