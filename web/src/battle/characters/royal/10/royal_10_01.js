import shinsei from '../../../amulet/royal/10/royal_amulet_02.js' // 召喚する「神域の物証」

// 無垢なる新聞売り(ローテーション: ニーゲルヘリア神殺事件 = フォルダ 10)。ブロンズ・ロイヤル。タイプ: ー
// (tags は、仕様に書かれていないので、まだ付けていない)
export default {
  id: 'royal_10_01', name: '無垢なる新聞売り', class: 'ロイヤル', rarity: 'bronze',
  stats: { hp: 119, atk: 243, def: 100, spd: 93 },
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'rush', // 【突進】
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
      name: 'ラストワード', trigger: 'lastWord',
      desc: '『神域の物証』1つを自分の場に召喚する。',
      log: '『神域の物証』1つを自分の場に召喚する。',
      effects: [{ type: 'summon', count: 1, unit: shinsei }],
    },
  ],
  traits: [{
    id: 'enhance_4', name: 'エンハンス_4', cost: 4, target: 'self',
    desc: '【エンハンス_4】これのコピー1体を自分の場に召喚する。',
    log: 'これのコピー1体を自分の場に召喚する。',
    effects: [{ type: 'summon', count: 1, copySelf: true }],
  }],
}
