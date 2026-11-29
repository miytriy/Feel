import noonya from '../basic/tokens/royal_token_03.js' // 召喚する「静かなるメイド・ノーニャ」

// 休日の王女・プリム(ローテーション: インフィニティ・エボルヴ = フォルダ 2)。ゴールド・ロイヤル。タイプ: ー
export default {
  id: 'royal_2_03', name: '休日の王女・プリム', class: 'ロイヤル', rarity: 'gold',
  stats: { hp: 123, atk: 110, def: 90, spd: 94 },
  tags: ['展開', 'バッファー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'stealth', // 【潜伏】
    {
      name: 'ファンファーレ', trigger: 'fanfare', desc: '『静かなるメイド・ノーニャ』1体を召喚する。', log: '『静かなるメイド・ノーニャ』1体を召喚する。',
      effects: [{ type: 'summon', count: 1, unit: noonya }],
    },
    {
      name: '進化時', trigger: 'onEvolve', desc: '自分の場の他のフォロワーすべては+100/+100する。', log: '自分の場の他のフォロワーすべては+100/+100する。',
      effects: [
        { type: 'buff', stat: 'atk', flat: 100, target: 'otherAllies' },
        { type: 'maxHp', flat: 100, target: 'otherAllies' },
      ],
    },
  ],
}
