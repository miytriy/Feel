import newsboy from './royal_10_01.js' // 召喚する「無垢なる新聞売り」

// 安穏の好事家(ローテーション: ニーゲルヘリア神殺事件 = フォルダ 10)。ゴールド・ロイヤル。タイプ: ー
// (tags は、仕様に書かれていないので、まだ付けていない)
export default {
  id: 'royal_10_02', name: '安穏の好事家', class: 'ロイヤル', rarity: 'gold',
  stats: { hp: 141, atk: 511, def: 400, spd: 54 },
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      // 自分が【証拠】アミュレットを【アクト】したとき: 攻撃力と体力を入れ替えてから、+100/+0
      name: '常時', trigger: 'allyAmuletAct', filter: { keyword: 'evidence' },
      desc: '自分が証拠・アミュレットを【アクト】したとき、これの攻撃力と体力を入れ替える。これは+100/+0する。',
      log: 'これの攻撃力と体力を入れ替える。これは+100/+0する。',
      effects: [
        { type: 'swapStats', target: 'self' },
        { type: 'buff', stat: 'atk', flat: 100, target: 'self' }, // turns を省く = 戦闘中ずっと
      ],
    },
    {
      // 召喚する『無垢なる新聞売り』は、攻撃力X/体力Y(X/Y = これの攻撃力/体力)になる
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『無垢なる新聞売り』2体を自分の場に召喚する。それは攻撃力X/体力Yになる。X/Yはこれの攻撃力/体力である。',
      log: '『無垢なる新聞売り』2体を自分の場に召喚する。それは攻撃力X/体力Yになる。',
      effects: [{ type: 'summon', count: 2, unit: newsboy, statsFromSelf: true }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '自分の場の他のフォロワーすべては【必殺】を持つ。',
      log: '自分の場の他のフォロワーすべては【必殺】を持つ。',
      effects: [{ type: 'gainKeyword', keyword: 'finisher', target: 'otherAllies', follower: true }],
    },
  ],
}
