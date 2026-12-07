import jikken from './witch_9_01.js' // 召喚する「没入の実験体」

// 万術の咎人・セフィー(ローテーション: アズヴォルト・レヴナント = フォルダ 9 / タイプ: ー)
// 【融合】: 自分の場のユニット、または手札のスペルを素材にして融合する(特性のボタン。素材は消える)。
export default {
  id: 'witch_9_03', name: '万術の咎人・セフィー', class: 'ウィッチ', rarity: 'legend',
  stats: { hp: 478, atk: 431, def: 90, spd: 44 },
  tags: ['展開', 'サポーター'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: '融合したとき', trigger: 'onFuse',
      desc: 'これに【融合】したとき、自分のMPを2消費して、『没入の実験体』1体を自分の場に召喚する。',
      log: 'これに【融合】したとき、自分のMPを2消費して、『没入の実験体』1体を自分の場に召喚する。',
      effects: [{ type: 'summon', count: 1, unit: jikken, mpCost: 2 }], // MPが2未満なら、融合はしても召喚はしない
    },
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『没入の実験体』2体を自分の場に召喚する。',
      log: '『没入の実験体』2体を自分の場に召喚する。',
      effects: [{ type: 'summon', count: 2, unit: jikken }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '自分は『クレスト：万術の咎人・セフィー』を持つ。',
      log: '自分は『クレスト：万術の咎人・セフィー』を持つ。',
      effects: [{
        type: 'crest',
        crest: {
          name: '万術の咎人・セフィー',
          desc: '自分の『没入の実験体』が場に出たとき、味方のターンごとに1回、それは【疾走】を持つ。',
          passives: [{
            name: 'クレスト', trigger: 'allyEnter', enterName: '没入の実験体', oncePerTurn: true,
            desc: '自分の『没入の実験体』が場に出たとき、味方のターンごとに1回、それは【疾走】を持つ。',
            log: '自分の『没入の実験体』が場に出たとき、味方のターンごとに1回、それは【疾走】を持つ。',
            effects: [{ type: 'gainKeyword', keyword: 'dash', target: 'entered' }],
          }],
        },
      }],
    },
  ],
  // 【融合】自分の場のユニット(他のフォロワー)か、手札のスペルを選んで融合する。元は消える。1ターンに1回
  traits: [{
    id: 'fusion', name: '融合', cost: 0, target: 'otherAllyOne', fusion: true,
    desc: '【融合】自分の場のユニットもしくは、スペルを選択して融合すること。元は消える。',
    log: '自分の場のユニットもしくは、スペルを選択して融合する。元は消える。',
    effects: [],
  }],
}
