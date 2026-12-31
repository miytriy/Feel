export default {
  id: 'nightmare_07', name: '闇の賞金稼ぎ・バルト', class: 'ナイトメア', rarity: 'gold',
  stats: { hp: 151, atk: 320, def: 200, spd: 74 },
  tags: ['自己強化', 'メインアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 敵単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分は『クレスト:闇の賞金稼ぎ・バルト』を持つ。',
      log: '自分は『クレスト:闇の賞金稼ぎ・バルト』を持つ。',
      effects: [{
        type: 'crest',
        crest: {
          name: '闇の賞金稼ぎ・バルト',
          desc: '【カウントダウン_4】味方のターン終了時、キャラクターすべてに100物理ダメージ。4回に1回有効。',
          countdown: 4,
          passives: [
            // 「キャラクターすべて」= 両チームの場のキャラクター(fieldChars。召喚物・アミュレットは含まない)。ダメージを出すのは、味方のターンが終わったキャラ。4回に1回(最初の1回目から)
            { name: '味方のターン終了時', trigger: 'allyTurnEnd', everyTurns: 4, desc: '味方のターン終了時、キャラクターすべてに100物理ダメージ。4回に1回有効。', log: 'キャラクターすべてに100物理ダメージ。', effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'physical', target: 'fieldChars' }] },
          ],
        },
      }],
    },
  ],
}
