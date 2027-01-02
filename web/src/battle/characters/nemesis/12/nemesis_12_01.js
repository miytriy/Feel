import lloyd from '../1/tokens/nemesis_token_04.js' // 召喚する『ロイド』
import victoria from '../1/tokens/nemesis_token_03.js' // 召喚する『ヴィクトリア』
import improved from '../1/tokens/nemesis_token_02.js' // 召喚する『改良型・操り人形』
import puppet from '../1/tokens/nemesis_token_01.js' // 召喚する『操り人形』

// ウィンターハート・オーキス&ツヴァイ(ローテーション: トゥインクル・スノーフェスタ = フォルダ 12 / タイプ: ー / レジェンド)
// 【ファンファーレ】でクレストを持ち、『ロイド』と『ヴィクトリア』を召喚(クレストのあとなので、この2体にも効く)。クレストは、人形・フォロワーが出るたびに【疾走】と【守護】。
const crestDesc = '自分の人形・フォロワーが場に出たとき、それは【疾走】と【守護】を持つ。'
const crest = {
  name: 'ウィンターハート・オーキス&ツヴァイ',
  desc: crestDesc,
  passives: [{
    name: 'クレスト', trigger: 'allyEnter', enterType: '人形', enterFollower: true,
    desc: crestDesc,
    log: 'それは【疾走】と【守護】を持つ。',
    effects: [{ type: 'gainKeyword', keyword: 'dash', target: 'entered' }, { type: 'gainKeyword', keyword: 'guard', target: 'entered' }],
  }],
}
export default {
  id: 'nemesis_12_01', name: 'ウィンターハート・オーキス&ツヴァイ', class: 'ネメシス', rarity: 'legend',
  stats: { hp: 534, atk: 541, def: 90, spd: 19 },
  tags: ['展開', 'サブアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分は『クレスト：ウィンターハート・オーキス&ツヴァイ』を持つ。『ロイド』1体と『ヴィクトリア』1体を召喚。',
      log: '自分は『クレスト：ウィンターハート・オーキス&ツヴァイ』を持つ。『ロイド』1体と『ヴィクトリア』1体を召喚。',
      effects: [{ type: 'crest', crest }, { type: 'summon', count: 1, unit: lloyd }, { type: 'summon', count: 1, unit: victoria }],
    },
    {
      name: '超進化時', trigger: 'onSuperEvolve',
      desc: '『改良型・操り人形』1体と『操り人形』1体を召喚。それは【必殺】を持つ。',
      log: '『改良型・操り人形』1体と『操り人形』1体を召喚。それは【必殺】を持つ。',
      effects: [{ type: 'summon', count: 1, unit: improved, gainKeyword: 'finisher' }, { type: 'summon', count: 1, unit: puppet, gainKeyword: 'finisher' }],
    },
  ],
}
