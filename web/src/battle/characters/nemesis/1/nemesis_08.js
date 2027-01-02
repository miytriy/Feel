import lloyd from './tokens/nemesis_token_04.js' // 召喚する『ロイド』
import improved from './tokens/nemesis_token_02.js' // 召喚する『改良型・操り人形』

// プロシードハート・オーキス(ローテーション: 伝説の幕開け = フォルダ 1 / タイプ: ー / レジェンド)
export default {
  id: 'nemesis_08', name: 'プロシードハート・オーキス', class: 'ネメシス', rarity: 'legend',
  stats: { hp: 586, atk: 538, def: 90, spd: 35 },
  tags: ['展開', 'メインアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    { name: 'ファンファーレ', trigger: 'fanfare', desc: '『ロイド』1体を召喚する。', log: '『ロイド』1体を召喚する。', effects: [{ type: 'summon', count: 1, unit: lloyd }] },
    {
      name: '常時', trigger: 'allyEnter', enterType: '人形', enterFollower: true,
      desc: '自分の人形・フォロワーが場に出たとき、それは【疾走】【必殺】を持つ。',
      log: 'それは【疾走】【必殺】を持つ。',
      effects: [{ type: 'gainKeyword', keyword: 'dash', target: 'entered' }, { type: 'gainKeyword', keyword: 'finisher', target: 'entered' }],
    },
    { name: '超進化時', trigger: 'onSuperEvolve', desc: '『改良型・操り人形』2体を召喚。', log: '『改良型・操り人形』2体を召喚。', effects: [{ type: 'summon', count: 2, unit: improved }] },
  ],
}
