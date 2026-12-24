import arsMagna from '../../../spells/witch/4/witch_spell_14.js' // 手持ちに加える「アルス・マグナ」

// 天才美少女錬金術師・カリオストロ(レジェンド / ローテーション: 蒼空の六竜 = フォルダ 4)。タイプ: ー
// 【アクティブ】【奥義】(ゲージ10以上): これは進化する。【解放奥義】(ゲージ15以上で使ったとき)は、さらにクレストを持つ(効果の condition: liberation)
export default {
  id: 'witch_4_02', name: '天才美少女錬金術師・カリオストロ', class: 'ウィッチ', rarity: 'legend',
  stats: { hp: 344, atk: 543, def: 200, spd: 76 },
  skill: { name: '攻撃', stat: 'mag', type: 'magic', mult: 1.25 }, // 相手単体に魔力125%分の魔法ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分の場の土の印を+2する。『アルス・マグナ』1つを自分の手持ちに加える。',
      log: '自分の場の土の印を+2する。『アルス・マグナ』1つを自分の手持ちに加える。',
      effects: [{ type: 'earth', amount: 2 }, { type: 'enableSpell', count: 1, spell: arsMagna }],
    },
  ],
  traits: [{
    id: 'active', name: 'アクティブ', cost: 8, target: 'self', condition: { ultimate: true },
    desc: '【アクティブ】MPを8消費する。【奥義】これは進化する。【解放奥義】自分は『クレスト：天才美少女錬金術師・カリオストロ』を持つ。',
    log: 'これは進化する。【解放奥義】自分は『クレスト：天才美少女錬金術師・カリオストロ』を持つ。',
    effects: [
      { type: 'evolve' },
      {
        type: 'crest', condition: { liberation: true },
        crest: {
          name: '天才美少女錬金術師・カリオストロ',
          desc: '味方のターン開始時、【土の秘術_1】『アルス・マグナ』1つを自分の手持ちに加える。5回に1回有効。',
          passives: [{
            name: 'ターン開始時', trigger: 'allyTurnStart', everyTurns: 5,
            desc: '味方のターン開始時、【土の秘術_1】『アルス・マグナ』1つを自分の手持ちに加える。5回に1回有効。',
            log: '【土の秘術_1】『アルス・マグナ』1つを自分の手持ちに加える。',
            effects: [{ type: 'enableSpell', count: 1, spell: arsMagna, earthCost: 1 }],
          }],
        },
      },
    ],
  }],
}
