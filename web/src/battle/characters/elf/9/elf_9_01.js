// 香風の変貌・ヒエン(ローテーション: アズヴォルト・レヴナント = フォルダ 9 / タイプ: ー)
export default {
  id: 'elf_9_01', name: '香風の変貌・ヒエン', class: 'エルフ', rarity: 'legend',
  stats: { hp: 404, atk: 462, def: 90, spd: 11 },
  tags: ['奇策', '自己強化', 'サブアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: '常時', trigger: 'allyTrait',
      desc: '味方が特性を発動したとき、自身のターン終了まで、これの速度を+10する。',
      log: '自身のターン終了まで、これの速度を+10する。',
      effects: [{ type: 'buff', stat: 'spd', flat: 10, turns: 1, turnsBy: 'source', target: 'self' }],
    },
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '相手の場のフォロワー1体を選ぶ。それに400物理ダメージ。',
      log: '相手の場のフォロワー1体を選ぶ。それに400物理ダメージ。',
      effects: [{ type: 'damage', stat: 'atk', mult: 0, add: 400, dmgType: 'physical', target: 'enemyFollowerOne', choose: true }],
    },
    {
      name: 'ラストワード', trigger: 'lastWord',
      desc: '『香風の変貌・ヒエン』1体を自分の場に召喚。',
      log: '『香風の変貌・ヒエン』1体を自分の場に召喚。',
      effects: [{ type: 'summon', count: 1, copySelf: true, fresh: true }],
    },
  ],
}
