// 天の守護神・アイテール(ローテーション: インフィニティ・エボルヴ = フォルダ 2 / タイプ: ー)
export default {
  id: 'bishop_2_02', name: '天の守護神・アイテール', class: 'ビショップ', rarity: 'legend',
  stats: { hp: 459, atk: 201, def: 200, spd: 46 },
  tags: ['タンク'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'guard', // 【守護】
    {
      // 速度70以上の自分のフォロワーから、名前の違うものを3種類ランダムに選び、それぞれと同じものを召喚する(いまのステータスを引き継ぐ)
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分の場の速度70以上のフォロワーからランダム3種類を自分の場に召喚する。',
      log: '自分の場の速度70以上のフォロワーからランダム3種類を自分の場に召喚する。',
      effects: [{ type: 'copyFollowersRandom', count: 3, filter: { minSpd: 70 } }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '自分の場の他のフォロワーすべては+0/+200して【オーラ】を持つ。',
      log: '自分の場の他のフォロワーすべては+0/+200して【オーラ】を持つ。',
      effects: [
        { type: 'maxHp', flat: 200, target: 'otherAllies' },
        { type: 'gainKeyword', keyword: 'aura', target: 'otherAllies' },
      ],
    },
  ],
}
