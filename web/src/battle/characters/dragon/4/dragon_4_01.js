// 炎の理・ウィルナス(レジェンド / ローテーション: 蒼空の六竜 = フォルダ 4)。タイプ: ー
const FANFARE = {
  name: 'ファンファーレ', trigger: 'fanfare',
  desc: '相手の場のフォロワー1体を選ぶ。それに800物理ダメージ。',
  log: '相手の場のフォロワー1体を選ぶ。それに800物理ダメージ。',
  effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 800, dmgType: 'physical', target: 'enemyOne', choose: true }],
}
export default {
  id: 'dragon_4_01', name: '炎の理・ウィルナス', class: 'ドラゴン', rarity: 'legend',
  stats: { hp: 603, atk: 800, def: 200, spd: 47 },
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'intimidate', // 【威圧】
    FANFARE,
    { ...FANFARE, name: '進化時', trigger: 'onEvolve', desc: '【ファンファーレ】と同じ能力が働く。' },
  ],
}
