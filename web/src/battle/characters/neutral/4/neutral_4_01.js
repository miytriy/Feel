// 天司長の後継・サンダルフォン(ローテーション: 蒼空の六竜 = フォルダ 4 / タイプ: ー)
// 【支援】= 支援フィールドで働く。場には出ず、条件を満たすと【直接召喚】される(召喚フィールドに配置され、勝利条件に含まれる)(engine.js の checkSupport / directSummon)
const BLAST = { type: 'damage', stat: 'atk', mult: 0, add: 200, dmgType: 'physical', target: 'enemyFollowerRandom' }
export default {
  id: 'neutral_4_01', name: '天司長の後継・サンダルフォン', class: 'ニュートラル', rarity: 'legend',
  stats: { hp: 661, atk: 701, def: 100, spd: 55 },
  tags: ['奇策'], // 「特殊」は使えるタグにないので、外しました
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: '支援', trigger: 'support', when: 'slowestTurnStart', condition: { evolveTotal: 6 },
      desc: '支援フィールドで働く。自分の場の元の速度最小のキャラクターのターン開始時、このバトル中に自分のフォロワーが進化した回数が6以上なら、これを【直接召喚】する。',
      log: '【直接召喚】された。',
      effects: [],
    },
    {
      name: '直接召喚されたとき', trigger: 'directSummon',
      desc: 'これが【直接召喚】されたとき、自分は『クレスト：天司長の後継・サンダルフォン』を持つ。',
      log: '自分は『クレスト：天司長の後継・サンダルフォン』を持つ。',
      effects: [{
        type: 'crest',
        crest: {
          name: '天司長の後継・サンダルフォン',
          desc: '【カウントダウン_2】味方のターン終了時、自分の場のフォロワーすべてを100回復。3回に1回有効。',
          countdown: 2,
          passives: [
            { name: 'ターン終了時', trigger: 'allyTurnEnd', everyTurns: 3, desc: '味方のターン終了時、自分の場のフォロワーすべてを100回復。3回に1回有効。', log: '自分の場のフォロワーすべてを100回復。', effects: [{ type: 'heal', flat: 100, target: 'allyFollowers' }] },
          ],
        },
      }],
    },
    {
      name: 'ファンファーレ', trigger: 'fanfare', condition: { liberation: true }, // 【解放奥義】= 奥義ゲージ15以上のときに働く
      desc: '【解放奥義】「相手の場のフォロワーからランダム1体に200物理ダメージ。」を5回行う。',
      log: '「相手の場のフォロワーからランダム1体に200物理ダメージ。」を5回行う。',
      effects: [BLAST, BLAST, BLAST, BLAST, BLAST],
    },
  ],
}
