import victoria from '../1/tokens/nemesis_token_03.js' // 召喚する「ヴィクトリア」
import puppet from '../1/tokens/nemesis_token_02.js' // 召喚する「改良型・操り人形」

// シンフォニアハート・ツヴァイ(ローテーション: インフィニティ・エボルヴ = フォルダ 2 / タイプ: ー)
export default {
  id: 'nemesis_2_01', name: 'シンフォニアハート・ツヴァイ', class: 'ネメシス', rarity: 'legend',
  stats: { hp: 317, atk: 349, def: 90, spd: 63 },
  tags: ['展開', 'サブアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『ヴィクトリア』1体を自分の場に召喚する。',
      log: '『ヴィクトリア』1体を自分の場に召喚する。',
      effects: [{ type: 'summon', count: 1, unit: victoria }],
    },
    {
      name: '常時', trigger: 'allyEnter', enterType: '人形', enterFollower: true,
      desc: '自分の人形・フォロワーが場に出たとき、それは【守護】を持つ。',
      log: '自分の人形・フォロワーが場に出たとき、それは【守護】を持つ。',
      effects: [{ type: 'gainKeyword', keyword: 'guard', target: 'entered' }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '『改良型・操り人形』1体を自分の場に召喚する。',
      log: '『改良型・操り人形』1体を自分の場に召喚する。',
      effects: [{ type: 'summon', count: 1, unit: puppet }],
    },
  ],
}
