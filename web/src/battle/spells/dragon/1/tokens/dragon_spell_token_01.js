// トークンのスペル「銀氷の吐息」。tokens フォルダに置く。スペルセットには入れられない(token: true なので)
export default {
  id: 'dragon_spell_token_01', name: '銀氷の吐息', class: 'ドラゴン/スペル', rarity: 'legend', token: true,
  cost: 3, // MP
  desc: '【モード】1つ選んでその能力が働く。(1)相手の場のダメージを受けている召喚物をすべて破壊。(2)このラウンド終了時まで、相手のフォロワーすべての速度-20。スペルのすべてのコストを+1する。',
  effects: [{
    type: 'mode', prompt: 'モードを1つ選んでください',
    modes: [
      { name: '氷結破壊', desc: '相手の場のダメージを受けている召喚物をすべて破壊。', log: '相手の場のダメージを受けている召喚物をすべて破壊。',
        effects: [{ type: 'destroy', target: 'opponent', filter: { field: 'summon', follower: true, damaged: true } }] },
      { name: '氷結減速', desc: 'このラウンド終了時まで、相手のフォロワーすべての速度-20。スペルのすべてのコストを+1する。', log: 'このラウンド終了時まで、相手のフォロワーすべての速度-20。スペルのすべてのコストを+1する。',
        effects: [
          { type: 'buff', stat: 'spd', flat: -20, untilRound: true, target: 'enemyFollowers' },
          { type: 'spellCostUp', amount: 1, side: 'enemy' }, // 相手のスペルのコスト+1(このラウンド終了時まで)
        ] },
    ],
  }],
}
