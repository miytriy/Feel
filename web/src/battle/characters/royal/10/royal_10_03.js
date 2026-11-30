// 表裏探偵・ノー・ライフ(ローテーション: ニーゲルヘリア神殺事件 = フォルダ 10)。レジェンド・ロイヤル。タイプ: ー
// (tags は、仕様に書かれていないので、まだ付けていない)
// ファンファーレの読み方(仮定): 「それ」= 出したコピー、「これ」= 自分(本体)。攻撃力が体力より小さい → コピーが【必殺】・自分が【ドレイン】 / 大きい → コピーが【守護】・自分が【疾走】 / 同じ → どちらも付かない。
// コピーは、元のカードの数値ではなく、これの「現在のステータス」(攻撃力・防御力・速度・体力)を引き継ぐ(エンジンの copySelf の仕様)。
// コピーは、ファンファーレをもう一度は働かせない(コピーがコピーを出し続けないように。noFanfare)
export default {
  id: 'royal_10_03', name: '表裏探偵・ノー・ライフ', class: 'ロイヤル', rarity: 'legend',
  stats: { hp: 604, atk: 512, def: 200, spd: 14 },
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    'rush', // 【突進】
    {
      // 自分が【証拠】アミュレットを【アクト】したとき: 攻撃力と体力を入れ替えてから、+100/+0
      name: '常時', trigger: 'allyAmuletAct', filter: { keyword: 'evidence' },
      desc: '自分が証拠・アミュレットを【アクト】したとき、これの攻撃力と体力を入れ替える。これは+100/+0する。',
      log: 'これの攻撃力と体力を入れ替える。これは+100/+0する。',
      effects: [
        { type: 'swapStats', target: 'self' },
        { type: 'buff', stat: 'atk', flat: 100, target: 'self' }, // turns を省く = 戦闘中ずっと
      ],
    },
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: 'これのコピー1枚を自分の場に出す。これの攻撃力が体力より小さいなら、それは【必殺】を持つ。これは【ドレイン】を持つ。攻撃力が体力より大きいなら、それは【守護】を持つ。これは【疾走】を持つ。',
      log: 'これのコピー1枚を自分の場に出す。',
      effects: [
        { type: 'summon', count: 1, copySelf: true, noFanfare: true, condition: { atkLtHp: true }, gainKeyword: 'finisher' }, // 攻撃力 < 体力: コピーは【必殺】
        { type: 'summon', count: 1, copySelf: true, noFanfare: true, condition: { atkGtHp: true }, gainKeyword: 'guard' }, // 攻撃力 > 体力: コピーは【守護】
        { type: 'summon', count: 1, copySelf: true, noFanfare: true, condition: { atkEqHp: true } }, // 同じ: キーワードなし
        { type: 'gainKeyword', keyword: 'drain', target: 'self', condition: { atkLtHp: true } }, // 自分は【ドレイン】
        { type: 'gainKeyword', keyword: 'dash', target: 'self', condition: { atkGtHp: true } }, // 自分は【疾走】
      ],
    },
  ],
}
