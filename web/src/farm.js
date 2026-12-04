// Feel - デイリーの周回ステージ(案内所 → 周回 → 試験空間)。ステージと素材の定義は、ここ1か所(サーバーも、ここを読む)
// 遊び方: CPU戦と同じ(レベルを選ぶ → チーム → 対戦)。勝つと、そのステージの素材がもらえる。1日の回数は、ステージごとに数える(ログイン中のみ)
//
// ★ 素材の名前は、案内所の文にあった分類名のまま(固有の名前は、まだ付けていない)。
// ★ FARM_AMOUNT(レベルごとの量)と FARM_DAILY_LIMIT(1日の回数)は、仮の数字。変えるときは、ここだけ直す。
export const FARM_STAGES = [
  { id: 'exp', cat: 'agent', name: '試験空間・経験値', item: 'exp', itemName: '経験値素材', desc: 'キャラクターの経験値素材を獲得できます。' },
  { id: 'promo', cat: 'agent', name: '試験空間・昇進素材', item: 'promo', itemName: '昇進素材', desc: 'キャラクターの昇進素材を獲得できます。' },
  { id: 'skill', cat: 'agent', name: '試験空間・スキル強化', item: 'skill', itemName: 'スキル強化素材', desc: 'スキル強化の素材を獲得できます。' },
  { id: 'wexp', cat: 'weapon', name: '試験空間・武器経験値', item: 'wexp', itemName: '武器経験値素材', desc: '武器の経験値素材を獲得できます。' },
  { id: 'wbreak', cat: 'weapon', name: '試験空間・武器突破', item: 'wbreak', itemName: '武器突破素材', desc: '武器突破の素材を獲得できます。' },
]
export const FARM_LEVELS = [1, 2, 3, 4, 5] // 敵の強さは、CPU戦のレベルと同じ
export const FARM_AMOUNT = { 1: 3, 2: 5, 3: 8, 4: 12, 5: 18 } // 1回勝ったときの素材の数(仮)
export const FARM_DAILY_LIMIT = 3 // 1ステージにつき、1日に報酬をもらえる勝利の回数(仮)
export const farmStageOf = (id) => FARM_STAGES.find((s) => s.id === id) || null
export const isFarmLevel = (n) => FARM_LEVELS.includes(Number(n))
export const MATERIAL_ITEMS = FARM_STAGES.map((s) => ({ id: s.item, name: s.itemName }))
