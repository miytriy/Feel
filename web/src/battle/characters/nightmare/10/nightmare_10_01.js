import skeleton from '../tokens/nightmare_token_01.js' // 召喚する「スケルトン」
import ghost from '../tokens/nightmare_token_02.js' // 召喚する「ゴースト」
import testimony from '../../../spells/nightmare/basic/nightmare_spell_05.js' // 加える「遺言の聴取」

// 残思探偵・ノクターン(ローテーション: ニーゲルヘリア神殺事件 = フォルダ 10 / タイプ: ー)
export default {
  id: 'nightmare_10_01', name: '残思探偵・ノクターン', class: 'ナイトメア', rarity: 'legend',
  stats: { hp: 403, atk: 401, def: 90, spd: 54 },
  tags: ['増幅', 'サポーター'], // 指定は「サポート」。使えるタグは「サポーター」
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '『ゴースト』1体を自分の場に召喚。それは【必殺】を持つ。',
      log: '『ゴースト』1体を自分の場に召喚。それは【必殺】を持つ。',
      effects: [{ type: 'summon', count: 1, unit: { ...ghost, passives: [...ghost.passives, 'finisher'] } }],
    },
    {
      name: '常時', trigger: 'allyVanish', condition: { allyTurn: true }, everyTurns: 2,
      desc: '自分のユニットが場で消滅したとき、味方のターンなら、『スケルトン』1体を自分の場に召喚。2回に1回有効。それは+200/+400して【守護】を持つ。',
      log: '『スケルトン』1体を自分の場に召喚。それは+200/+400して【守護】を持つ。',
      effects: [{ type: 'summon', count: 1, unit: { ...skeleton, stats: { ...skeleton.stats, atk: skeleton.stats.atk + 200, hp: skeleton.stats.hp + 400 }, passives: [...skeleton.passives, 'guard'] } }],
    },
    {
      name: '進化時', trigger: 'onEvolve',
      desc: '『遺言の聴取』1つを自分に加える。',
      log: '『遺言の聴取』1つを自分に加える。',
      effects: [{ type: 'enableSpell', count: 1, spell: testimony }],
    },
  ],
}
