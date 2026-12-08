import zombie from '../tokens/nightmare_token_04.js' // 召喚する「腐臭のゾンビ」

// デッドプレゼンター・マクミラン(ローテーション: 神殺しアナテマ = フォルダ 7 / タイプ: ー)
export default {
  id: 'nightmare_7_02', name: 'デッドプレゼンター・マクミラン', class: 'ナイトメア', rarity: 'legend',
  stats: { hp: 494, atk: 460, def: 90, spd: 10 },
  tags: ['増幅', '展開'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '【ネクロマンス_10】『腐臭のゾンビ』3体を自分の場に召喚。',
      log: '『腐臭のゾンビ』3体を自分の場に召喚。',
      effects: [{ type: 'summon', count: 3, unit: zombie, graveCost: 10 }], // 【ネクロマンス_10】= graveCost: 10(墓場を10消費。足りないときは働かない)
    },
    {
      name: '常時', trigger: 'allyEnter', filter: { type: '死者', follower: true }, condition: { allyTurn: true },
      desc: '自分の死者・フォロワーが場に出たとき、味方のターンなら、それは+100/+0して【突進】と【守護】を持つ。相手のキャラクターすべてに50魔法ダメージ。',
      log: 'それは+100/+0して【突進】と【守護】を持つ。相手のキャラクターすべてに50魔法ダメージ。',
      effects: [
        { type: 'buff', stat: 'atk', flat: 100, target: 'entered' },
        { type: 'gainKeyword', keyword: 'rush', target: 'entered' },
        { type: 'gainKeyword', keyword: 'guard', target: 'entered' },
        { type: 'damage', stat: 'mag', mult: 0, add: 50, dmgType: 'magic', target: 'enemies' },
      ],
    },
  ],
}
