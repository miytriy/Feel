import scream from '../../../spells/nightmare/3/nightmare_spell_06.js' // 加える「絶叫の拡散」
import flight from '../../../spells/nightmare/3/nightmare_spell_07.js' // 加える「愛絶の飛翔」

// 絶叫と愛絶の顕現・ルルナイ&ヴァーナレク(ローテーション: 絶傑の継承者 = フォルダ 3 / タイプ: ー)
export default {
  id: 'nightmare_3_02', name: '絶叫と愛絶の顕現・ルルナイ&ヴァーナレク', class: 'ナイトメア', rarity: 'legend',
  stats: { hp: 731, atk: 700, def: 90, spd: 47 },
  tags: ['メインアタッカー'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare',
      desc: '【モード】1つを選んでその能力が働く。（1）『絶叫の拡散』1つを自分に加える。（2）『愛絶の飛翔』1つを自分に加える。',
      effects: [{
        type: 'mode', prompt: 'モードを1つ選んでください',
        modes: [
          { name: '絶叫の拡散', desc: '『絶叫の拡散』1つを自分に加える。', log: '『絶叫の拡散』1つを自分に加える。', effects: [{ type: 'enableSpell', count: 1, spell: scream }] },
          { name: '愛絶の飛翔', desc: '『愛絶の飛翔』1つを自分に加える。', log: '『愛絶の飛翔』1つを自分に加える。', effects: [{ type: 'enableSpell', count: 1, spell: flight }] },
        ],
      }],
    },
  ],
}
