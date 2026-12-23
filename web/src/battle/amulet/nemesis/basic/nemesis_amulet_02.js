// 新約・黒の章(ローテーション: ー / クラス: ネメシス / レア度: レジェンド / タイプ: ー)。トークンのアミュレット(ガチャ・編成には入らない)
// 『新約・白の章』と、おたがいを召喚し合うので、読み込みの循環を避けるため、召喚は id(unitId)で指す
export default {
  id: 'nemesis_amulet_02', name: '新約・黒の章', class: 'ネメシス', rarity: 'legend', token: true, amulet: true, countdown: 1, // 【カウントダウン_1】
  stats: { hp: 1, atk: 0, def: 0, spd: 80 }, // アミュレットには体力の概念がない(数字は使われません)
  skill: { name: '-', stat: 'atk', type: 'physical', mult: 0 },
  passives: [
    {
      name: 'ラストワード', trigger: 'lastWord',
      desc: '相手のキャラクターすべてに100物理ダメージを割りふる。『新約・白の章』1つを自分の場に召喚。',
      log: '相手のキャラクターすべてに100物理ダメージを割りふる。『新約・白の章』1つを自分の場に召喚。',
      effects: [
        { type: 'damage', stat: 'atk', mult: 0, add: 100, split: true, dmgType: 'physical', target: 'enemies' }, // 「割りふる」= 合計100を、人数で等分する
        { type: 'summon', count: 1, unitId: 'nemesis_amulet_03' },
      ],
    },
  ],
}
