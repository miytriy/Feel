// 世界の味方・ゾーイ(レジェンド / ローテーション: 蒼空の六竜 = フォルダ 4)。タイプ: ー
// 【ファンファーレ】の「PP最大値」は、このゲームのMP最大値(mpMax)のこと。カードの文は、書かれたまま「PP」にしている
// 【エンハンス_10】: 3つ目の効果は、相手のキャラクターすべてがターンを終えるまで続く(gainKeyword の untilEnemyTurnsEnd)。持つのは「受ける100以上のダメージを0にする」(noHeavy)
export default {
  id: 'dragon_4_02', name: '世界の味方・ゾーイ', class: 'ドラゴン', rarity: 'legend',
  stats: { hp: 510, atk: 503, def: 90, spd: 65 },
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '自分のPP最大値を+1する。', log: '自分のPP最大値を+1する。',
      effects: [{ type: 'mpMax', amount: 1 }],
    },
  ],
  traits: [{
    id: 'enhance_10', name: 'エンハンス_10', cost: 10, target: 'self',
    desc: '【エンハンス_10】これは【疾走】を持つ。自分のキャラクターすべての体力の最大値を100にする。相手のキャラクターすべてのターン終了まで、自分のキャラクターすべては「受ける100以上のダメージを0にする。」を持つ。',
    log: 'これは【疾走】を持つ。自分のキャラクターすべての体力の最大値を100にする。相手のキャラクターすべてのターン終了まで、自分のキャラクターすべては「受ける100以上のダメージを0にする。」を持つ。',
    effects: [
      { type: 'gainKeyword', keyword: 'dash', target: 'self' },
      { type: 'setMaxHp', value: 100, target: 'allyField' },
      { type: 'gainKeyword', keyword: 'noHeavy', target: 'allyField', untilEnemyTurnsEnd: true },
    ],
  }],
}
