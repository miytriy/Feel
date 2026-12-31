// 闇の賞金稼ぎ・バルト(ローテーション: 伝説の幕開け = フォルダ 1 / タイプ: ー)
// 【ファンファーレ】でクレストを持つ。クレストは、味方のターンが終わるたびに数えて、4回に1回、キャラクターすべて(敵味方)に100物理ダメージ。
export default {
  id: 'nightmare_17', name: '闇の賞金稼ぎ・バルト', class: 'ナイトメア', rarity: 'gold',
  stats: { hp: 151, atk: 320, def: 200, spd: 74 },
  tags: ['範囲攻撃', 'サブアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分は「クレスト：闇の賞金稼ぎ・バルト」を持つ。',
      log: '自分は「クレスト：闇の賞金稼ぎ・バルト」を持つ。',
      effects: [{
        type: 'crest',
        crest: {
          name: '闇の賞金稼ぎ・バルト',
          desc: '【カウントダウン_4】味方のターン終了時、キャラクターすべてに100物理ダメージ。4回に1回有効。',
          countdown: 4,
          passives: [{
            name: 'クレスト', trigger: 'allyTurnEnd', everyTurns: 4,
            desc: '味方のターン終了時、キャラクターすべてに100物理ダメージ。4回に1回有効。',
            log: 'キャラクターすべてに100物理ダメージ。',
            effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'physical', target: 'fieldChars' }],
          }],
        },
      }],
    },
  ],
}
