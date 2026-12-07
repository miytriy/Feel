import onion from '../1/tokens/witch_token_03.js' // 召喚する「オニオン軍団」

// 否定の詠唱・バーゼント(ローテーション: インフィニティ・エボルヴ = フォルダ 2 / タイプ: ー)
export default {
  id: 'witch_2_03', name: '否定の詠唱・バーゼント', class: 'ウィッチ', rarity: 'silver',
  stats: { hp: 430, atk: 400, def: 90, spd: 65 },
  tags: ['サポーター'], // 指定は「サポート」。使えるタグは「サポーター」,
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『オニオン軍団』2体を自分の場に召喚する。',
      log: '『オニオン軍団』2体を自分の場に召喚する。',
      effects: [{ type: 'summon', count: 2, unit: onion }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '自分は『クレスト：否定の詠唱・バーゼント』を持つ。',
      log: '自分は『クレスト：否定の詠唱・バーゼント』を持つ。',
      effects: [{
        type: 'crest',
        crest: {
          name: '否定の詠唱・バーゼント',
          desc: '味方のターン開始時、『オニオン軍団』1枚を自分の場に出す。3回に1回有効。',
          passives: [{
            name: 'ターン開始時', trigger: 'allyTurnStart', everyTurns: 3,
            desc: '味方のターン開始時、『オニオン軍団』1枚を自分の場に出す。3回に1回有効。',
            log: '味方のターン開始時、『オニオン軍団』1枚を自分の場に出す。3回に1回有効。',
            effects: [{ type: 'summon', count: 1, unit: onion }],
          }],
        },
      }],
    },
  ],
}
