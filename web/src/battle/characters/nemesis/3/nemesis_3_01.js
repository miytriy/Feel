import solo from '../../../spells/nemesis/basic/nemesis_spell_06.js' // 加える「奏絶の独唱」

// 奏絶の顕現・リーシェナ(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: ー)。タグの指定はなし
export default {
  id: 'nemesis_3_01', name: '奏絶の顕現・リーシェナ', class: 'ネメシス', rarity: 'legend',
  stats: { hp: 474, atk: 216, def: 200, spd: 74 },
  tags: [],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『奏絶の独唱』1枚を自分の手札に加える。',
      log: '『奏絶の独唱』1枚を自分の手札に加える。',
      effects: [{ type: 'enableSpell', count: 1, spell: solo }], // 手札はないので、スペルとして1回使えるようになる
    },
    'noAbilityDestroy', // 能力によって破壊できない(土の印と同じ。オレンジの円が出る)
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '『新約・白の章』1枚を自分の場に出す。',
      log: '『新約・白の章』1枚を自分の場に出す。',
      effects: [{ type: 'summon', count: 1, unitId: 'nemesis_amulet_03' }],
    },
  ],
}
