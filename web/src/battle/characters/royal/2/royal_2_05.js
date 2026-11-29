// ソードプリンセス・ロゼ(ローテーション: インフィニティ・エボルヴ = フォルダ 2)。ゴールド・ロイヤル。タイプ: ー
export default {
  id: 'royal_2_05', name: 'ソードプリンセス・ロゼ', class: 'ロイヤル', rarity: 'gold',
  stats: { hp: 251, atk: 338, def: 100, spd: 85 },
  tags: ['展開', 'メインアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'rush', // 【突進】
    {
      // ダメージを受けている召喚物(HPが最大HP未満。アミュレットは含まない)への攻撃のときだけ、交戦相手を破壊
      name: '攻撃時', trigger: 'onAttack', desc: 'ダメージを受けている召喚物への攻撃なら、交戦相手を破壊。', log: '交戦相手を破壊。',
      effects: [{ type: 'destroy', target: 'opponent', filter: { field: 'summon', follower: true, damaged: true } }],
    },
  ],
  traits: [
    {
      // 選べるのは、自分の場の速度90以上のロイヤル・フォロワー。選んだものと同名を召喚し、その速度を100にする
      id: 'enhance_5', name: 'エンハンス_5', cost: 5, target: 'allyFieldOne', filter: { class: 'ロイヤル', follower: true, minSpd: 90 },
      desc: '【エンハンス_5】自分の場の速度90以上のロイヤル・フォロワー1体と同名を召喚する。それの速度を100にする。',
      log: '自分の場の速度90以上のロイヤル・フォロワー1体と同名を召喚する。それの速度を100にする。',
      effects: [{ type: 'copyFollower', setSpd: 100 }],
    },
  ],
}
