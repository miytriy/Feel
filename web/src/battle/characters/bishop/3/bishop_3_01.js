import torrent from '../../../spells/bishop/3/bishop_spell_02.js' // 加える「絶望の奔流」

// 絶望の顕現・マーウィン(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: ー)
export default {
  id: 'bishop_3_01', name: '絶望の顕現・マーウィン', class: 'ビショップ', rarity: 'legend',
  stats: { hp: 470, atk: 416, def: 90, spd: 74 },
  tags: [], // タグの指定なし
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『絶望の奔流』1つを自分に加える。',
      log: '『絶望の奔流』1つを自分に加える。',
      effects: [{ type: 'enableSpell', count: 1, spell: torrent }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '自分は『クレスト：絶望の顕現・マーウィン』を持つ。',
      log: '自分は『クレスト：絶望の顕現・マーウィン』を持つ。',
      effects: [{
        type: 'crest',
        crest: {
          name: '絶望の顕現・マーウィン',
          desc: '味方のターン終了時、このターン中に自分のフォロワーが攻撃していないなら、相手の場のフォロワーすべてにX×80物理ダメージを割りふる。Xは自分のクレストの数である。',
          passives: [{
            name: '味方のターン終了時', trigger: 'allyTurnEnd', condition: { noAttack: true },
            desc: '味方のターン終了時、このターン中に自分のフォロワーが攻撃していないなら、相手の場のフォロワーすべてにX×80物理ダメージを割りふる。Xは自分のクレストの数である。',
            log: '相手の場のフォロワーすべてにX×80物理ダメージを割りふる。Xは自分のクレストの数である。',
            effects: [{ type: 'damage', stat: 'atk', mult: 0, perCrest: 80, split: true, dmgType: 'physical', target: 'enemyFollowers' }],
          }],
        },
      }],
    },
  ],
}
