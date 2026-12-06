// マインドアーツ・カルラ(ローテーション: インフィニティ・エボルヴ = フォルダ 2 / タイプ: ー)
export default {
  id: 'nemesis_2_02', name: 'マインドアーツ・カルラ', class: 'ネメシス', rarity: 'legend',
  stats: { hp: 473, atk: 541, def: 100, spd: 64 },
  tags: ['メインアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分の手札のコスト5以下のアーティファクト・フォロワー1枚を選ぶ。そのコピー1体を自分の場に召喚する。',
      log: '自分の手札のコスト5以下のアーティファクト・フォロワー1枚を選ぶ。そのコピー1体を自分の場に召喚する。',
      effects: [{ type: 'copyPick', max: 1, maxCost: 5, handOnly: true }], // 手札(手持ちのアーティファクト)だけから選ぶ
    },
    {
      // 2回目のスキルは、MPを2消費する
      name: '進化時', trigger: 'onEvolve',
      desc: 'これは「【アクティブ】MPを2消費する。1ターンに2回スキルを発動できる。」を持つ。',
      log: 'これは「【アクティブ】MPを2消費する。1ターンに2回スキルを発動できる。」を持つ。',
      effects: [{ type: 'gainDoubleSkill', mpCost: 2, target: 'self' }],
    },
  ],
}
