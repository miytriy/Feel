import bat from '../tokens/nightmare_token_03.js' // 召喚する「バット」は nightmare_token_03.js のキャラです

// 月夜の吸血姫・ヴァンピィ(ローテーション: トゥインクル・スノーフェスタ = フォルダ 12 / タイプ: ー)
// 【ファンファーレ】でクレストを持ち、キャラクターすべて(敵味方・自分も)に100物理ダメージ。クレストは、自分のキャラクターがダメージを受けるたびに『バット』を呼ぶ。
const crestEffects = [{ type: 'summon', count: 1, unit: { ...bat, passives: [...bat.passives, 'rush'] } }] // 『バット』は【突進】を持つ
const crest = {
  name: '月夜の吸血姫・ヴァンピィ',
  desc: '【カウントダウン_3】自分のキャラクターがダメージを受けたとき、味方のターンなら、『バット』1体を自分の場に召喚。それは【突進】を持つ。',
  countdown: 3,
  passives: [{
    name: 'クレスト', trigger: 'allyDamaged', condition: { allyTurn: true },
    desc: '自分のキャラクターがダメージを受けたとき、味方のターンなら、『バット』1体を自分の場に召喚。それは【突進】を持つ。',
    log: '『バット』1体を自分の場に召喚。それは【突進】を持つ。',
    effects: crestEffects,
  }],
}
const dmgAll = { type: 'damage', stat: 'atk', mult: 0, add: 100, dmgType: 'physical', target: 'fieldChars' } // キャラクターすべてに100物理ダメージ

export default {
  id: 'nightmare_12_01', name: '月夜の吸血姫・ヴァンピィ', class: 'ナイトメア', rarity: 'legend',
  stats: { hp: 481, atk: 446, def: 90, spd: 65 },
  tags: ['範囲攻撃', '展開', 'サブアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分は『クレスト：月夜の吸血姫・ヴァンピィ』を持つ。キャラクターすべてに100物理ダメージ。',
      log: '自分は『クレスト：月夜の吸血姫・ヴァンピィ』を持つ。キャラクターすべてに100物理ダメージ。',
      effects: [{ type: 'crest', crest }, dmgAll],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '「キャラクターすべてに100物理ダメージ。」を1回行う。',
      log: '「キャラクターすべてに100物理ダメージ。」を1回行う。',
      effects: [dmgAll],
    },
    {
      name: '超進化時', trigger: 'onSuperEvolve',
      desc: '1回ではなく2回。',
      log: '「キャラクターすべてに100物理ダメージ。」をもう1回行う(進化時と合わせて2回)。',
      effects: [dmgAll],
    },
  ],
}
