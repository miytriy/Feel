import crushFang from '../../../spells/dragon/basic/dragon_spell_05.js' // 加えるスペル「烈絶の滅牙」

// 烈絶の顕現・ガルミーユ(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: ー)
const CREST = {
  name: '烈絶の顕現・ガルミーユ',
  desc: '自分のフォロワーがダメージを受けて破壊されなかったとき、味方のターンごとに1回、『烈絶の滅牙』1つを加える。3回に1回有効。',
  passives: [{
    name: '烈絶の顕現・ガルミーユ', trigger: 'allySurvive', oncePerTurn: true, everyTurns: 3,
    desc: '自分のフォロワーがダメージを受けて破壊されなかったとき、味方のターンごとに1回、『烈絶の滅牙』1つを加える。3回に1回有効。',
    log: '自分のフォロワーがダメージを受けて破壊されなかったとき、味方のターンごとに1回、『烈絶の滅牙』1つを加える。3回に1回有効。',
    effects: [{ type: 'enableSpell', count: 1, spell: crushFang }],
  }],
}

export default {
  id: 'dragon_3_01', name: '烈絶の顕現・ガルミーユ', class: 'ドラゴン', rarity: 'legend',
  stats: { hp: 520, atk: 504, def: 90, spd: 65 },
  tags: [],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分は『クレスト：烈絶の顕現・ガルミーユ』を持つ。',
      log: '自分は『クレスト：烈絶の顕現・ガルミーユ』を持つ。',
      effects: [{ type: 'crest', crest: CREST }],
    },
    {
      name: '常時', trigger: 'onSurvive', oncePerTurn: true,
      desc: 'これがダメージを受けて破壊されなかったとき、自分のターンごとに1回、相手の場のフォロワーからランダム1体に300物理ダメージ。',
      log: 'これがダメージを受けて破壊されなかったとき、自分のターンごとに1回、相手の場のフォロワーからランダム1体に300物理ダメージ。',
      effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 300, dmgType: 'physical', target: 'enemyFollowerRandom' }],
    },
  ],
  traits: [
    {
      id: 'enhance_7', name: 'エンハンス_7', cost: 7, target: 'self',
      desc: '【エンハンス_7】これは【疾走】を持つ。',
      log: 'これは【疾走】を持つ。',
      effects: [{ type: 'gainKeyword', keyword: 'dash', target: 'self' }],
    },
  ],
}
