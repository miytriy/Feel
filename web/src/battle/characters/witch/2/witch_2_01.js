import guardian from '../1/tokens/witch_token_02.js' // 召喚する「ガーディアンゴーレム」

const FANFARE_EFFECTS = [{
        type: 'mode', earthCost: 1, prompt: 'モードを1つ選んでください',
        modes: [
          { name: 'ゴーレム召喚', desc: '『ガーディアンゴーレム』1体を召喚する。それは【バリア】を持つ。', log: '【土の秘術_1】『ガーディアンゴーレム』1体を召喚する。それは【バリア】を持つ。', effects: [{ type: 'summon', count: 1, unit: guardian, gainKeyword: 'barrier' }] },
          { name: '行動順アップ', desc: '最も近い味方1体の行動順+30%。', log: '【土の秘術_1】最も近い味方1体の行動順+30%。', effects: [{ type: 'advance', pct: 30, target: 'nearestAlly' }] },
          { name: '全体ヒール', desc: '自分の場のキャラクターすべてを400ヒール。', log: '【土の秘術_1】自分の場のキャラクターすべてを400ヒール。', effects: [{ type: 'heal', flat: 400, target: 'allyField' }] },
        ],
      }]

// アダマントアルケミスト・ノーマン(ローテーション: インフィニティ・エボルヴ = フォルダ 2 / タイプ: ー)
export default {
  id: 'witch_2_01', name: 'アダマントアルケミスト・ノーマン', class: 'ウィッチ', rarity: 'legend',
  stats: { hp: 549, atk: 510, def: 90, spd: 55 },
  tags: ['コントロール', 'サポーター'],
  skill: { name: '攻撃', stat: 'atk', type: 'physical', mult: 1.0 }, // 相手単体に攻撃力100%分の物理ダメージ
  passives: [
    {
      name: 'ファンファーレ', trigger: 'fanfare', log: false, // ログは、選んだモードごとに出す
      desc: '【土の秘術_1】【モード】1つ選んでその能力が働く。(1)『ガーディアンゴーレム』1体を召喚する。それは【バリア】を持つ。(2)最も近い味方1体の行動順+30%。(3)自分の場のキャラクターすべてを400ヒール。',
      // 【土の秘術_1】= earthCost: 1(土の印を1消費して働く。足りないときは働かない)。モードを選ぶ前に払う
      effects: FANFARE_EFFECTS,
    },
    {
      name: '進化時', trigger: 'onEvolve', log: false,
      desc: '【ファンファーレ】と同じ能力が働く。',
      effects: FANFARE_EFFECTS, // 【ファンファーレ】と同じ(土の秘術_1・モードの選択も同じ)
    },
  ],
}
