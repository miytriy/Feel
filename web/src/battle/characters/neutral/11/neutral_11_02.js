// 多才な発明家・ルミ(ローテーション: 未知なる境域 = フォルダ 11 / タイプ: ー)
// 【支援】= 支援フィールドで働く。自分のフォロワーが召喚された回数が10回以上になったら【直接召喚】され、そのとき効果が働く(engine.js の checkSupport / directSummon)
// 【ファンファーレ】と【進化時】は、同じ【モード】(進化時は「同じ能力が働く」ので、もう一度選ぶ)
const MODE_EFFECT = {
  type: 'mode', prompt: 'モードを1つ選んでください',
  modes: [
    { name: '全体ヒール', desc: '自分の場のフォロワーすべてを100ヒール。', log: '自分の場のフォロワーすべてを100ヒール。', effects: [{ type: 'heal', flat: 100, target: 'allyFollowers' }] },
    { name: '全体確定ダメージ', desc: '相手の場のフォロワーすべてに200確定ダメージ。', log: '相手の場のフォロワーすべてに200確定ダメージ。', effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 200, dmgType: 'true', target: 'enemyFollowers' }] },
    { name: 'ランダム確定ダメージ', desc: '「自分の場と相手の場のフォロワーからランダム1体に500確定ダメージ。」を5回行う。', log: '「自分の場と相手の場のフォロワーからランダム1体に500確定ダメージ。」を5回行う。', effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 500, dmgType: 'true', target: 'fieldFollowerRandom', repeat: 5 }] },
  ],
}
export default {
  id: 'neutral_11_02', name: '多才な発明家・ルミ', class: 'ニュートラル', rarity: 'legend',
  stats: { hp: 504, atk: 318, def: 200, spd: 71 },
  tags: ['コントロール'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'noAttackChar', // これは、キャラクターを攻撃できない。
    {
      name: '支援', trigger: 'support', when: 'summoned', condition: { summonedAtLeast: 10 },
      desc: '支援フィールドで働く。自分のフォロワーが召喚された回数が10回以上になったとき、これは【直接召喚】される。自分の場の生存キャラクターそれぞれのHPが50%未満なら、キャラクターすべてを120ヒール。50%以上なら、相手の場のキャラクターすべてに120確定ダメージ。',
      log: '自分の場の生存キャラクターそれぞれのHPが50%未満なら、キャラクターすべてを120ヒール。50%以上なら、相手の場のキャラクターすべてに120確定ダメージ。',
      effects: [
        { type: 'heal', flat: 120, target: 'allyFollowers', onlyField: 'main', condition: { allCharsHpBelow: 50 } },
        { type: 'damage', stat: 'atk', mult: 0, add: 120, dmgType: 'true', target: 'enemyFollowers', onlyField: 'main', condition: { notAllCharsHpBelow: 50 } },
      ],
    },
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '【モード】1つ選んでその能力が働く。(1)自分の場のフォロワーすべてを100ヒール。(2)相手の場のフォロワーすべてに200確定ダメージ。(3)「自分の場と相手の場のフォロワーからランダム1体に500確定ダメージ。」を5回行う。',
      effects: [MODE_EFFECT],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '【ファンファーレ】と同じ能力が働く。',
      log: '【ファンファーレ】と同じ能力が働く。',
      effects: [MODE_EFFECT],
    },
  ],
}
