// 傍死のアナテマ・徒姫(ローテーション: 神殺しアナテマ = フォルダ 7 / タイプ: アナテマ)
export default {
  id: 'nightmare_7_01', name: '傍死のアナテマ・徒姫', class: 'ナイトメア', rarity: 'legend', type: 'アナテマ',
  stats: { hp: 405, atk: 510, def: 90, spd: 56 },
  tags: ['増幅', 'サポーター'], // 指定は「サポート」。使えるタグは「サポーター」
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      // 速度90以上の自分のナイトメア・フォロワーから、名前の違うものを2種類ランダムに選び、それぞれと同じものを召喚する(いまのステータスを引き継ぐ)
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分の場の速度90以上のナイトメア・フォロワーからランダム2種類を自分の場に召喚する。',
      log: '自分の場の速度90以上のナイトメア・フォロワーからランダム2種類を自分の場に召喚する。',
      effects: [{ type: 'copyFollowersRandom', count: 2, filter: { class: 'ナイトメア', minSpd: 90 } }],
    },
    {
      name: '常時', trigger: 'allyEnter', filter: { class: 'ナイトメア', follower: true },
      desc: '自分の他のナイトメア・フォロワーが場に出たとき、それは【突進】を持つ。',
      log: 'それは【突進】を持つ。',
      effects: [{ type: 'gainKeyword', keyword: 'rush', target: 'entered' }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '自分の場の他のナイトメア・フォロワーすべては+200/+200する。',
      log: '自分の場の他のナイトメア・フォロワーすべては+200/+200する。',
      effects: [
        { type: 'buff', stat: 'atk', flat: 200, target: 'otherAllyField', filter: { class: 'ナイトメア', follower: true } },
        { type: 'maxHp', flat: 200, target: 'otherAllyField', filter: { class: 'ナイトメア', follower: true } },
      ],
    },
  ],
}
