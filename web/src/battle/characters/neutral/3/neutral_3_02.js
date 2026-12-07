import proof from '../../../spells/neutral/basic/neutral_spell_06.js' // 加えるスペル「絶大の証明」

// 絶大の顕現・マゼルベイン(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: ー)
// 【マゼルベイン編成】= 「絶傑の継承者」のユニットからなる編成。クレストの「ランダムなユニットを配置する」は、この編成(絶傑の継承者のキャラ)からランダムに選ぶ
// 死神ユニット・勝利ユニットは、エンジンの state.fate(プレイヤーごとに1つ。行動値3000。迎えたプレイヤーが敗北 / 勝利)
const CREST = {
  name: '絶大の顕現・マゼルベイン',
  desc: 'これを持ったとき、自分の編成を【マゼルベイン編成】にする。自分のタイムラインにある死神のユニットを勝利のユニットに変身させる。味方のターン終了時、自分の場の『絶大の顕現・マゼルベイン』以外のユニットすべてを破壊。破壊した数だけランダムなユニットを配置する。3回に1回有効。',
  formation: { name: 'マゼルベイン編成', rotation: '絶傑の継承者' }, // これを持ったとき、自分の編成を【マゼルベイン編成】にする
  fateVictory: true, // これを持ったとき、自分のタイムラインの死神ユニットを勝利ユニットに変身させる
  passives: [{
    name: '味方のターン終了時', trigger: 'allyTurnEnd', everyTurns: 3,
    desc: '味方のターン終了時、自分の場の『絶大の顕現・マゼルベイン』以外のユニットすべてを破壊。破壊した数だけランダムなユニットを配置する。3回に1回有効。',
    log: '味方のターン終了時、自分の場の『絶大の顕現・マゼルベイン』以外のユニットすべてを破壊。破壊した数だけランダムなユニットを配置する。3回に1回有効。',
    effects: [
      { type: 'destroy', target: 'allyField', filter: { notName: '絶大の顕現・マゼルベイン' }, settle: true }, // アミュレットも含む(土の印は、能力で破壊できない)
      { type: 'summon', randomPool: { formation: true }, count: 'destroyed' }, // マゼルベイン編成のユニットから、破壊した数だけランダムに
    ],
  }],
}

export default {
  id: 'neutral_3_02', name: '絶大の顕現・マゼルベイン', class: 'ニュートラル', rarity: 'legend',
  stats: { hp: 320, atk: 300, def: 90, spd: 73 },
  tags: ['奇策'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『絶大の証明』1つを加える。',
      log: '『絶大の証明』1つを加える。',
      effects: [{ type: 'enableSpell', count: 1, spell: proof }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '自分は『クレスト：絶大の顕現・マゼルベイン』を持つ。',
      log: '自分は『クレスト：絶大の顕現・マゼルベイン』を持つ。',
      effects: [{ type: 'crest', crest: CREST }],
    },
  ],
}
