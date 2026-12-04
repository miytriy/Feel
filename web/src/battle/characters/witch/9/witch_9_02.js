import jikken from './witch_9_01.js' // 召喚する「没入の実験体」

// 心酔の研究者(ローテーション: アズヴォルト・レヴナント = フォルダ 9 / タイプ: ー)
export default {
  id: 'witch_9_02', name: '心酔の研究者', class: 'ウィッチ', rarity: 'silver',
  stats: { hp: 116, atk: 194, def: 90, spd: 61 },
  tags: ['展開', 'サポーター'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『没入の実験体』2体を自分の場に召喚する。',
      log: '『没入の実験体』2体を自分の場に召喚する。',
      effects: [{ type: 'summon', count: 2, unit: jikken }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '自分の場の『没入の実験体』1体を選ぶ。それは【必殺】を持つ。',
      log: '自分の場の『没入の実験体』1体を選ぶ。それは【必殺】を持つ。',
      effects: [{ type: 'gainKeyword', keyword: 'finisher', target: 'allyFieldOne', onlyName: '没入の実験体', choose: true }],
    },
  ],
  // 【エンハンス_8】: MP8を消費すると働く特性(自分のターンに、ボタンで使う)
  traits: [{
    id: 'enhance_8', name: 'エンハンス_8', cost: 8, target: 'self',
    desc: '【エンハンス_8】『没入の実験体』3体を自分の場に召喚する。それは【守護】を持つ。',
    log: '『没入の実験体』3体を自分の場に召喚する。それは【守護】を持つ。',
    effects: [{ type: 'summon', count: 3, unit: jikken, gainKeyword: 'guard' }],
  }],
}
