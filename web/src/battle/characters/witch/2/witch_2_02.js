// 暴食のアナテマ・ララアンセム(ローテーション: インフィニティ・エボルヴ = フォルダ 2 / タイプ: アナテマ)
export default {
  id: 'witch_2_02', name: '暴食のアナテマ・ララアンセム', class: 'ウィッチ', rarity: 'legend', type: 'アナテマ',
  stats: { hp: 500, atk: 541, def: 90, spd: 33 },
  tags: ['コントロール', 'メインアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'aura', // 【オーラ】相手の能力で選ばれない
    {
      // 【土の秘術_2】= earthCost: 2(土の印を2消費して働く。足りないときは働かない)。copySelf = 自分と同じキャラを召喚する
      name: 'ラストワード', trigger: 'lastWord',
      desc: '【土の秘術_2】『暴食のアナテマ・ララアンセム』1体を自分の場に召喚する。',
      log: '【土の秘術_2】『暴食のアナテマ・ララアンセム』1体を自分の場に召喚する。',
      effects: [{ type: 'summon', count: 1, copySelf: true, fresh: true, earthCost: 2 }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '相手の場のフォロワー2体を選ぶ。それに600の物理ダメージ。',
      log: '相手の場のフォロワー2体を選ぶ。それに600の物理ダメージ。',
      effects: [
        { type: 'damage', stat: 'atk', mult: 0, add: 600, dmgType: 'physical', target: 'enemyFollowerOne', choose: true },
        { type: 'damage', stat: 'atk', mult: 0, add: 600, dmgType: 'physical', target: 'enemyFollowerOne2', choose: true },
      ],
    },
  ],
}
