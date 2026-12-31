import bat from '../tokens/nightmare_token_03.js' // 召喚する「バット」は nightmare_token_03.js のキャラです

// バニーな悪魔・リミル(ローテーション: クロニクル・オブ・デスティニー = フォルダ 8 / タイプ: ー)
// タグの指定がなかったので、「展開」「サポーター」にしている(違えば直します)
const summonBats = [{ type: 'summon', count: 2, unit: bat }]
export default {
  id: 'nightmare_8_02', name: 'バニーな悪魔・リミル', class: 'ナイトメア', rarity: 'bronze',
  stats: { hp: 149, atk: 137, def: 90, spd: 92 },
  tags: ['展開', 'サポーター'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare', condition: { allyHpTotalOver: true },
      desc: '自分のキャラクターの合計体力が相手のキャラクターの合計体力より大きいなら、『バット』2体を自分の場に召喚。',
      log: '自分のキャラクターの合計体力が相手のキャラクターの合計体力より大きいので、『バット』2体を自分の場に召喚。',
      effects: summonBats,
    },
    {
      name: '進化時', trigger: 'onEvolve', condition: { allyHpTotalOver: true },
      desc: '【ファンファーレ】と同じ能力が働く。',
      log: '自分のキャラクターの合計体力が相手のキャラクターの合計体力より大きいので、『バット』2体を自分の場に召喚。',
      effects: summonBats,
    },
  ],
}
