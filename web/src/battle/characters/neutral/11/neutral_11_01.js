// 天弓の賦・サヴェル(ローテーション: 未知なる境域)
export default {
  id: 'neutral_11_01', name: '天弓の賦・サヴェル', class: 'ニュートラル', rarity: 'legend',
  stats: { hp: 267, atk: 421, def: 197, spd: 42 },
  tags: [],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // カードは「スキル ー」。フォロワーを攻撃できないので実質攻撃しない(検証用の形だけ)
  passives: [
    'noAttackFollower',
    {
      name: 'ファンファーレ', trigger: 'fanfare', desc: '自分は『クレスト:天弓の賦・サヴェル』を持つ。',
      effects: [{
        type: 'crest',
        crest: {
          name: '天弓の賦・サヴェル',
          desc: '自分の場の元の速度最小のキャラクターのターン終了時、相手の場のフォロワーすべてに必殺ダメージを割り振る。',
          passives: [{
            name: 'ターン終了時', trigger: 'allyTurnEnd', condition: { lowestBaseSpd: true },
            desc: '相手の場のフォロワーすべてに必殺ダメージを割り振る。',
            effects: [{ type: 'finisherSpread', target: 'enemyFollowers' }],
          }],
        },
      }],
    },
    {
      name: '常時', trigger: 'turnStart', condition: { crests: 1 }, desc: '自身のターン開始時、自分の場にクレストがあるとき、相手の場の召喚物1体を消滅させる。',
      effects: [{ type: 'vanish', target: 'enemySummonRandom' }],
    },
  ],
}
