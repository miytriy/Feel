import newsboy from './royal_10_01.js' // 進化時に召喚する「無垢なる新聞売り」
import shinsei from '../../../amulet/royal/10/royal_amulet_02.js' // ファンファーレで召喚する「神域の物証」

// チーキーデザイナー(ローテーション: ニーゲルヘリア神殺事件 = フォルダ 10)。シルバー・ロイヤル。タイプ: ー
// (tags は、仕様に書かれていないので、まだ付けていない)
export default {
  id: 'royal_10_04', name: 'チーキーデザイナー', class: 'ロイヤル', rarity: 'silver',
  stats: { hp: 414, atk: 104, def: 300, spd: 83 },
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
      // 相手の場のフォロワー1体を選び、これの攻撃力ぶんの物理ダメージ(X = これの攻撃力)。そのあと『神域の物証』1つを召喚する
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '相手の場のフォロワー1体を選ぶ。それにXの物理ダメージ。Xはこれの攻撃力である。『神域の物証』1枚を自分の場に召喚する。',
      effects: [
        { type: 'damage', stat: 'atk', mult: 1, dmgType: 'physical', target: 'enemyFollowerOne', choose: true },
        { type: 'summon', count: 1, unit: shinsei },
      ],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '『無垢なる新聞売り』1体を自分の場に召喚する。',
      log: '『無垢なる新聞売り』1体を自分の場に召喚する。',
      effects: [{ type: 'summon', count: 1, unit: newsboy }],
    },
  ],
}
