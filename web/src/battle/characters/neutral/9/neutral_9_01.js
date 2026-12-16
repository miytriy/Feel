// 途絶した輪廻・ゼラエル(ローテーション: アズヴォルト・レヴナント = フォルダ 9 / タイプ: ー)
// 【支援】= 支援フィールドで働く。場には出ず、条件を満たすと【直接召喚】される(召喚フィールドに配置され、勝利条件に含まれる)(engine.js の checkSupport / directSummon)
export default {
  id: 'neutral_9_01', name: '途絶した輪廻・ゼラエル', class: 'ニュートラル', rarity: 'legend',
  stats: { hp: 900, atk: 900, def: 90, spd: 20 },
  tags: ['奇策'], // 「特殊」は使えるタグにないので、外しました
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      // このバトル中に自分の場に存在したユニットの元の速度に、30・40・50…100(10きざみ)の帯が、すべて含まれていれば。帯 = 速度を10で切り捨てた値(35 は 30)
      name: '支援', trigger: 'support', when: 'allyTurnEnd', condition: { speedsSeen: { min: 30, max: 100, step: 10 } },
      desc: '支援フィールドで働く。味方のターン終了時、このバトル中に自分の場に存在したユニットの元の速度100〜30すべてが含まれているなら、これを【直接召喚】する。',
      log: '【直接召喚】された。',
      effects: [],
    },
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '相手の場のフォロワー1体を選ぶ。それに900物理ダメージ。',
      log: '相手の場のフォロワー1体を選ぶ。それに900物理ダメージ。',
      effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 900, dmgType: 'physical', target: 'enemyFollowerOne', choose: true }],
    },
    'intimidate', // 【威圧】
  ],
}
