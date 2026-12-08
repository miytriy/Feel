// 焦灰のアナテマ・バーンドナイト(ローテーション: 神殺しアナテマ = フォルダ 7 / タイプ: アナテマ)
export default {
  id: 'dragon_7_01', name: '焦灰のアナテマ・バーンドナイト', class: 'ドラゴン', rarity: 'legend', type: 'アナテマ',
  stats: { hp: 912, atk: 903, def: 90, spd: 29 },
  tags: ['範囲攻撃', '弱体化', 'メインアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '相手の場のフォロワーすべてに450物理ダメージ。',
      log: '相手の場のフォロワーすべてに450物理ダメージ。',
      effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 450, dmgType: 'physical', target: 'enemyFollowers' }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '相手は『クレスト：焦灰のアナテマ・バーンドナイト』を持つ。',
      log: '相手は『クレスト：焦灰のアナテマ・バーンドナイト』を持つ。',
      effects: [{
        type: 'crest', onEnemy: true, // 相手が持つクレスト(そのため「自分の」は、クレストを持つ相手側のこと)
        crest: {
          name: '焦灰のアナテマ・バーンドナイト',
          desc: '自分のターン開始時、自分の場のキャラクターすべてに200物理ダメージを割り振る。3回に1回有効。自分の場のキャラクターが回復した時、味方のキャラクターのターン3回ごとに1回、自分の場のキャラクターすべてに100物理ダメージを割り振る。',
          passives: [
            {
              name: 'ターン開始時', trigger: 'allyTurnStart', everyTurns: 3,
              desc: '自分のターン開始時、自分の場のキャラクターすべてに200物理ダメージを割り振る。3回に1回有効。',
              log: '自分の場のキャラクターすべてに200物理ダメージを割り振る。',
              effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 200, split: true, dmgType: 'physical', target: 'allies' }],
            },
            {
              name: '回復したとき', trigger: 'allyHeal', cooldownTurns: 3,
              desc: '自分の場のキャラクターが回復した時、味方のキャラクターのターン3回ごとに1回、自分の場のキャラクターすべてに100物理ダメージを割り振る。',
              log: '自分の場のキャラクターすべてに100物理ダメージを割り振る。',
              effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 100, split: true, dmgType: 'physical', target: 'allies' }],
            },
          ],
        },
      }],
    },
  ],
}
