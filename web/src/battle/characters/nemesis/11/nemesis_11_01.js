import puppet from '../1/tokens/nemesis_token_01.js' // 召喚する『操り人形』

// 驚愕の召喚士・ヌビア(ローテーション: 未知なる境域 = フォルダ 11 / タイプ: ー / レジェンド)
// 常時: 自分のフォロワー(キャラ・召喚物どちらも。アミュレットは除く)が場に出たとき、それに【疾走】と、【ラストワード】(相手の場の召喚物すべてに100物理ダメージ)を持たせる
const lastWord = {
  name: 'ラストワード', trigger: 'lastWord',
  desc: '相手の場の召喚物すべてに100物理ダメージ。',
  log: '相手の場の召喚物すべてに100物理ダメージ。',
  effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'physical', target: 'enemySummons' }],
}
export default {
  id: 'nemesis_11_01', name: '驚愕の召喚士・ヌビア', class: 'ネメシス', rarity: 'legend',
  stats: { hp: 388, atk: 276, def: 100, spd: 64 },
  tags: ['展開', 'サブアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『操り人形』2体を召喚。',
      log: '『操り人形』2体を召喚。',
      effects: [{ type: 'summon', count: 2, unit: puppet }],
    },
    {
      name: '常時', trigger: 'allyEnter', enterFollower: true,
      desc: '自分のフォロワーが場に出たとき、それは【疾走】と、「【ラストワード】相手の場の召喚物すべてに100物理ダメージ。」を持つ。',
      log: 'それは【疾走】と、「【ラストワード】相手の場の召喚物すべてに100物理ダメージ。」を持つ。',
      effects: [
        { type: 'gainKeyword', keyword: 'dash', target: 'entered' },
        { type: 'gainPassive', target: 'entered', passive: lastWord },
      ],
    },
    {
      name: '超進化時', trigger: 'onSuperEvolve',
      desc: '自分の場の人形・フォロワーすべてを破壊。相手の場のキャラクターすべてに500物理ダメージ。',
      log: '自分の場の人形・フォロワーすべてを破壊。相手の場のキャラクターすべてに500物理ダメージ。',
      effects: [
        { type: 'destroy', target: 'allyFollowers', onlyType: '人形', settle: true }, // 先に破壊の処理(ラストワード)を済ませる
        { type: 'damage', stat: 'atk', mult: 0, add: 500, dmgType: 'physical', target: 'enemies' },
      ],
    },
  ],
}
