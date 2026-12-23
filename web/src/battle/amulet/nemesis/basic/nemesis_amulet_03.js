// 新約・白の章(ローテーション: ー / クラス: ネメシス / レア度: レジェンド / タイプ: ー)。トークンのアミュレット。『新約・黒の章』と、おたがいを召喚し合う(unitId で指す)
export default {
  id: 'nemesis_amulet_03', name: '新約・白の章', class: 'ネメシス', rarity: 'legend', token: true, amulet: true, countdown: 1, // 【カウントダウン_1】
  stats: { hp: 1, atk: 0, def: 0, spd: 80 },
  skill: { name: '-', stat: 'atk', type: 'physical', mult: 0 },
  passives: [
    {
      name: 'ラストワード', trigger: 'lastWord',
      desc: '自分のキャラクターすべてに100ヒールを割りふる。『新約・黒の章』1つを自分の場に召喚。',
      log: '自分のキャラクターすべてに100ヒールを割りふる。『新約・黒の章』1つを自分の場に召喚。',
      effects: [
        { type: 'heal', flat: 100, split: true, target: 'allies' },
        { type: 'summon', count: 1, unitId: 'nemesis_amulet_02' },
      ],
    },
  ],
}
