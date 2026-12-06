import deathStrike from '../../../spells/elf/3/elf_spell_06.js' // 加えるスペル「絶命の痛撃」

// 絶命の顕現・エズディア(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: ー)
export default {
  id: 'elf_3_05', name: '絶命の顕現・エズディア', class: 'エルフ', rarity: 'legend',
  stats: { hp: 600, atk: 610, def: 90, spd: 38 },
  tags: ['大ダメージ', '奇策'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '相手の場のフォロワー1体を選ぶ。それは-0/-300する。',
      log: '相手の場のフォロワー1体を選ぶ。それは-0/-300する。',
      effects: [{ type: 'loseHp', amount: 300, target: 'enemyOne', choose: true }], // -0/-300 = 体力だけ-300(ダメージではないので、防御・バリアは関係ない)
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '『絶命の痛撃』1つを加える。',
      log: '『絶命の痛撃』1つを加える。',
      effects: [{ type: 'enableSpell', count: 1, spell: deathStrike }], // 自分のスペルとして、1回分使えるようにする
    },
  ],
}
