import knight from '../1/tokens/bishop_token_01.js' // 召喚する「聖騎兵」

// 嗚咽の聖騎士・ウィルバート(ローテーション: インフィニティ・エボルヴ = フォルダ 2 / タイプ: ー)
export default {
  id: 'bishop_2_01', name: '嗚咽の聖騎士・ウィルバート', class: 'ビショップ', rarity: 'legend',
  stats: { hp: 600, atk: 409, def: 200, spd: 56 },
  tags: ['タンク'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'guard', // 【守護】
    {
      name: 'ラストワード', trigger: 'lastWord',
      desc: '『聖騎兵』2体を自分の場に召喚する。',
      log: '『聖騎兵』2体を自分の場に召喚する。',
      effects: [{ type: 'summon', count: 2, unit: knight }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '自分は『クレスト：嗚咽の聖騎士・ウィルバート』を持つ。',
      log: '自分は『クレスト：嗚咽の聖騎士・ウィルバート』を持つ。',
      effects: [{
        type: 'crest',
        crest: {
          name: '嗚咽の聖騎士・ウィルバート',
          desc: '自分の【守護】を持つフォロワーが場に出たとき、それは+100/+200する。',
          passives: [{
            name: '常時', trigger: 'allyEnter', filter: { follower: true, keyword: 'guard' },
            desc: '自分の【守護】を持つフォロワーが場に出たとき、それは+100/+200する。', log: 'それは+100/+200する。',
            effects: [
              { type: 'buff', stat: 'atk', flat: 100, target: 'entered' },
              { type: 'maxHp', flat: 200, target: 'entered' },
            ],
          }],
        },
      }],
    },
  ],
}
