// スペル(プレイヤー能力): 自分のキャラのターン中、MPを使って1ターンに1回まで使える。キャラの行動は消費しない
// 死神払い(ローテーション: アズヴォルト・レヴナント = フォルダ 9 / クラス: ナイトメア / レア度: ゴールド / タイプ: ー)
export default {
  id: 'nightmare_spell_09', name: '死神払い', class: 'ナイトメア/スペル', rarity: 'gold',
  cost: 2, // MP
  desc: '自分の場のフォロワー1体を選ぶ。それは「【ラストワード】これと同名のフォロワー1体を自分の場に召喚。」を持つ。',
  effects: [
    { type: 'pick', target: 'allyFollowerOne', choose: true },
    {
      type: 'gainPassive', target: 'allyFollowerOne',
      passive: {
        name: 'ラストワード', trigger: 'lastWord',
        desc: '【ラストワード】これと同名のフォロワー1体を自分の場に召喚。',
        log: 'これと同名のフォロワー1体を自分の場に召喚。',
        effects: [{ type: 'summon', count: 1, copySelf: true }],
      },
    },
  ],
}
