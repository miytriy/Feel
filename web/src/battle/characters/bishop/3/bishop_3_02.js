// 安息の継承者・ヒメカ(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: ー)
const HIMEKA = '安息の継承者・ヒメカ'
export default {
  id: 'bishop_3_02', name: HIMEKA, class: 'ビショップ', rarity: 'legend',
  stats: { hp: 464, atk: 0, def: 400, spd: 56 },
  tags: [], // タグの指定なし
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分は『クレスト：安息の継承者・ヒメカ』を持つ。',
      log: '自分は『クレスト：安息の継承者・ヒメカ』を持つ。',
      effects: [{
        type: 'crest',
        crest: {
          name: HIMEKA, countdown: 4, // 【カウントダウン_4】
          desc: '【カウントダウン_4】自分の場の元の速度最小のキャラクターのターン終了時、自分の場に『安息の継承者・ヒメカ』があるなら、相手の場の攻撃力400以下のフォロワーからランダムX体は「フォロワーを攻撃できない。」と「自分のターン終了時、これを消滅。」を持つ。Xは自分のクレストの数である。',
          passives: [{
            name: '味方のターン終了時', trigger: 'allyTurnEnd', condition: { lowestBaseSpd: true, fieldHasName: HIMEKA },
            desc: '自分の場の元の速度最小のキャラクターのターン終了時、自分の場に『安息の継承者・ヒメカ』があるなら、相手の場の攻撃力400以下のフォロワーからランダムX体は「フォロワーを攻撃できない。」と「自分のターン終了時、これを消滅。」を持つ。Xは自分のクレストの数である。',
            log: '相手の場の攻撃力400以下のフォロワーからランダムX体は「フォロワーを攻撃できない。」と「自分のターン終了時、これを消滅。」を持つ。Xは自分のクレストの数である。',
            effects: [
              { type: 'gainKeyword', keyword: 'noAttackFollower', target: 'enemyFollowerRandom', countCrests: true, filter: { maxAtk: 400 } },
              { type: 'gainPassive', target: 'enemyFollowerRandom', samePrev: true, passive: { name: 'ターン終了時', trigger: 'turnEnd', desc: '自分のターン終了時、これを消滅。', effects: [{ type: 'vanish', target: 'self' }] } },
            ],
          }],
        },
      }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '相手の場のフォロワーすべては攻撃力400になる。',
      log: '相手の場のフォロワーすべては攻撃力400になる。',
      effects: [{ type: 'setAtk', value: 400, target: 'enemyFollowers' }],
    },
  ],
}
