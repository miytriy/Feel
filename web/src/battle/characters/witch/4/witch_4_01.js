// 水の理・ワムデュス(レジェンド / ローテーション: 蒼空の六竜 = フォルダ 4)。タイプ: ー
// 【超進化時】= 超進化したとき(onSuperEvolve)。【モード】(1)自分の場の他のフォロワーすべてに【バリア】 (2)相手の場のフォロワーすべてに、これの攻撃力のぶんのダメージを割りふる
// (2)のダメージの種類は書かれていないので、同じウィッチの「X×50ダメージ」(witch_08)にならって魔法ダメージにしている
export default {
  id: 'witch_4_01', name: '水の理・ワムデュス', class: 'ウィッチ', rarity: 'legend',
  stats: { hp: 100, atk: 0, def: 100, spd: 88 },
  skill: { name: '攻撃', stat: 'mag', type: 'magic', mult: 1.25 }, // 相手単体に魔力125%分の魔法ダメージ
  passives: [
    {
      name: 'スペルブースト時', trigger: 'onBoost',
      desc: 'これは+100/+100する。', log: false,
      effects: [
        { type: 'buff', stat: 'atk', flat: 100, target: 'self' },
        { type: 'maxHp', flat: 100, target: 'self' },
      ],
    },
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '1回スペルブーストする。', log: '1回スペルブーストする。',
      effects: [{ type: 'boost', amount: 1 }],
    },
    {
      name: '超進化時', trigger: 'onSuperEvolve', log: false, // ログは、選んだモードごとに出す
      desc: '【モード】1つを選んでその能力が働く。(1)自分の場の他のフォロワーすべては【バリア】を持つ。(2)相手の場のフォロワーすべてにXダメージを割りふる。Xはこれの攻撃力である。',
      effects: [{
        type: 'mode', prompt: 'モードを1つ選んでください',
        modes: [
          { name: 'バリア', desc: '自分の場の他のフォロワーすべては【バリア】を持つ。', log: '自分の場の他のフォロワーすべては【バリア】を持つ。', effects: [{ type: 'gainKeyword', keyword: 'barrier', target: 'otherAllies' }] },
          { name: 'ダメージ', desc: '相手の場のフォロワーすべてにXダメージを割りふる。Xはこれの攻撃力である。', log: '相手の場のフォロワーすべてにXダメージを割りふる。Xはこれの攻撃力である。', effects: [{ type: 'damage', stat: 'atk', mult: 1, add: 0, split: true, dmgType: 'magic', target: 'enemyFollowers' }] },
        ],
      }],
    },
  ],
}
