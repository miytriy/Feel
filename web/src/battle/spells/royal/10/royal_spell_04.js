import shinsei from '../../../amulet/royal/10/royal_amulet_02.js' // 召喚する「神域の物証」

// 理想の食卓(ローテーション: ニーゲルヘリア神殺事件 = フォルダ 10)。ゴールド・ロイヤルのスペル。タイプ: ー
// 【エンハンス_8】: MPが8あるとき、8を払って使うと、ふつうの効果のあとに、クレストも持つ(スペルの enhance)
export default {
  id: 'royal_spell_04', name: '理想の食卓', class: 'ロイヤル/スペル', rarity: 'gold',
  cost: 5, // MP
  desc: '『神域の物証』3つを自分の場に召喚する。【エンハンス_8】自分は『クレスト：理想の食卓』を持つ。',
  log: '『神域の物証』3つを自分の場に召喚する。',
  effects: [{ type: 'summon', count: 3, unit: shinsei }],
  enhance: {
    cost: 8,
    desc: '', // desc にまとめて書いてあるので、ここは空
    log: '自分は『クレスト：理想の食卓』を持つ。',
    effects: [{
      type: 'crest',
      crest: {
        name: '理想の食卓',
        desc: '証拠・アミュレットを【アクト】したとき、『神域の物証』1つを自分の場に召喚する。',
        passives: [{
          name: 'アクトしたとき', trigger: 'allyAmuletAct', filter: { keyword: 'evidence' },
          desc: '証拠・アミュレットを【アクト】したとき、『神域の物証』1つを自分の場に召喚する。',
          log: '『神域の物証』1つを自分の場に召喚する。',
          effects: [{ type: 'summon', count: 1, unit: shinsei }],
        }],
      },
    }],
  },
}
