// 奏絶の独唱(ローテーション: ー / クラス: ネメシス / レア度: レジェンド / タイプ: ー)。奏絶の顕現・リーシェナがファンファーレで自分に加える(token: true)
export default {
  id: 'nemesis_spell_06', name: '奏絶の独唱', class: 'ネメシス/スペル', rarity: 'legend', token: true,
  cost: 1, // MP
  desc: '自分の場のユニット1つを選ぶ。それを破壊。相手の場のフォロワーからランダム1体に400物理ダメージ。',
  log: '自分の場のユニット1つを破壊。相手の場のフォロワーからランダム1体に400物理ダメージ。',
  effects: [
    { type: 'destroy', target: 'allyFieldOne', choose: true, settle: true }, // 自分の場のユニット(キャラ・召喚物・アミュレット)1つ。能力で破壊できないものは、壊れない
    { type: 'damage', stat: 'atk', mult: 0, add: 400, dmgType: 'physical', target: 'enemyFollowerRandom' },
  ],
}
