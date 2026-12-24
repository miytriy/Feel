// 真紅と群青・ゼタ&ベアトリクス(レジェンド / ローテーション: 蒼空の六竜 = フォルダ 4)。タイプ: ー
// 『真紅と群青・ゼタ＆ベアトリクス』を召喚する(名前で指定された召喚 = そのキャラの初期ステータス。copySelf + fresh)。
// 「それは【ファンファーレ】を失う」= 召喚されたほうは【ファンファーレ】を発動しない(noFanfare)。(発動すると、場が埋まるまで召喚し続けてしまうため、能力の文にも書く)
// 【エンハンス_6】は、ファンファーレのときにMPが6以上あれば、ファンファーレのあとに自動で働く。「それ」= 場の同名の召喚物、「これ」= 自分
const NAME = '真紅と群青・ゼタ&ベアトリクス'
export default {
  id: 'royal_4_01', name: NAME, class: 'ロイヤル', rarity: 'legend',
  stats: { hp: 261, atk: 341, def: 100, spd: 74 },
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'rush', // 【突進】
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『真紅と群青・ゼタ＆ベアトリクス』1体を自分の場に召喚する。それは【ファンファーレ】を失う。',
      log: '『真紅と群青・ゼタ＆ベアトリクス』1体を自分の場に召喚する。それは【ファンファーレ】を失う。',
      effects: [{ type: 'summon', count: 1, copySelf: true, fresh: true, noFanfare: true }],
    },
  ],
  traits: [{
    id: 'enhance_6', name: 'エンハンス_6', cost: 6, target: 'self',
    desc: '【エンハンス_6】それは【必殺】を持つ。これは【疾走】を持つ。',
    log: 'それは【必殺】を持つ。これは【疾走】を持つ。',
    effects: [
      { type: 'gainKeyword', keyword: 'finisher', target: 'summons', onlyName: NAME },
      { type: 'gainKeyword', keyword: 'dash', target: 'self' },
    ],
  }],
}
