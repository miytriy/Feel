import nectar from '../../../spells/neutral/basic/neutral_spell_04.js' // 加えるスペル「干絶の甘露」

// 干絶の顕現・ギルネリーゼ(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: ー)
// 【+200/-200】= 攻撃力+200 と、体力-200(「-0/-300」と同じ扱い: ダメージではないので、防御・バリアは関係ない)
export default {
  id: 'neutral_3_01', name: '干絶の顕現・ギルネリーゼ', class: 'ニュートラル', rarity: 'legend',
  stats: { hp: 330, atk: 0, def: 300, spd: 83 },
  tags: ['奇策', 'サブアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '場の他のフォロワー1体を選ぶ。それは+200/-200する。自分と相手のMP最大値が10なら、『干絶の甘露』1つを加える。',
      log: '場の他のフォロワー1体を選ぶ。それは+200/-200する。自分と相手のMP最大値が10なら、『干絶の甘露』1つを加える。',
      effects: [
        { type: 'buff', stat: 'atk', flat: 200, target: 'fieldOtherFollowerOne', choose: true }, // ここで対象を選ぶ(次の効果も同じ対象)
        { type: 'loseHp', amount: 200, target: 'fieldOtherFollowerOne' },
        { type: 'enableSpell', count: 1, spell: nectar, condition: { bothMpMax: 10 } }, // 自分と相手のMP最大値が10なら
      ],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '場のフォロワー1体を選ぶ。それは+200/-200する。',
      log: '場のフォロワー1体を選ぶ。それは+200/-200する。',
      effects: [
        { type: 'buff', stat: 'atk', flat: 200, target: 'fieldFollowerOne', choose: true },
        { type: 'loseHp', amount: 200, target: 'fieldFollowerOne' },
      ],
    },
  ],
}
