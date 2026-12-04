// Feel - デイリーの周回ステージ(案内所 → 周回 → 試験空間)。ステージと素材の定義は、ここ1か所(サーバーも、ここを読む)
// 遊び方: CPU戦と同じ(レベルを選ぶ → チーム → 対戦)。勝つと、そのステージの素材がもらえる。挑戦回数に制限はないが、始めるときに理性を使う(ログイン中のみ)
//
// ★ 素材の名前は、案内所の文にあった分類名のまま(固有の名前は、まだ付けていない)。
// ★ FARM_AMOUNT(素材の量)・FARM_COST(理性の消費)・SANITY_MAX / SANITY_REGEN_SEC(理性の上限・回復)は、仮の数字。変えるときは、ここだけ直す。
export const FARM_STAGES = [
  { id: 'exp', cat: 'agent', name: '試験空間・経験値', item: 'exp', itemName: '経験値素材', desc: 'キャラクターの経験値素材を獲得できます。' },
  { id: 'promo', cat: 'agent', name: '試験空間・昇進素材', item: 'promo', itemName: '昇進素材', desc: 'キャラクターの昇進素材を獲得できます。' },
  { id: 'skill', cat: 'agent', name: '試験空間・スキル強化', item: 'skill', itemName: 'スキル強化素材', desc: 'スキル強化の素材を獲得できます。' },
  { id: 'wexp', cat: 'weapon', name: '試験空間・武器経験値', item: 'wexp', itemName: '武器経験値素材', desc: '武器の経験値素材を獲得できます。' },
  { id: 'wbreak', cat: 'weapon', name: '試験空間・武器突破', item: 'wbreak', itemName: '武器突破素材', desc: '武器突破の素材を獲得できます。' },
]
export const FARM_LEVELS = [1, 2, 3, 4, 5] // 敵の強さは、CPU戦のレベルと同じ
export const FARM_AMOUNT = { 1: 3, 2: 5, 3: 8, 4: 12, 5: 18 } // 1回勝ったときの素材の数(仮)
export const FARM_COST = { 1: 10, 2: 15, 3: 20, 4: 25, 5: 30 } // 1回挑戦するときの理性の消費(対戦を始めるときに引く。負けても戻らない)(仮)
export const SANITY_MAX = 240 // 理性の上限
export const SANITY_REGEN_SEC = 360 // 理性が1回復するまでの秒数(6分で1。全回復まで24時間)(仮)
// 保存されている理性 { v, at(ms) } から、いまの理性を出す(上限を超えて増えない。新規は満タン)
export function sanityNow(st, nowMs) {
  if (!st || typeof st.v !== 'number') return SANITY_MAX
  if (st.v >= SANITY_MAX) return st.v
  return Math.min(SANITY_MAX, st.v + Math.floor(Math.max(0, nowMs - st.at) / 1000 / SANITY_REGEN_SEC))
}
// 理性を cost 使う → 新しい保存値 { v, at }。足りなければ null。満タンから使い始めたときは、その時刻から回復を数える
export function sanitySpend(st, cost, nowMs) {
  const cur = sanityNow(st, nowMs)
  if (cur < cost) return null
  const left = cur - cost
  const keep = st && typeof st.v === 'number' && st.v < SANITY_MAX ? st.at + (cur - st.v) * SANITY_REGEN_SEC * 1000 : nowMs // 回復の途中の端数を、失わない
  return { v: left, at: keep }
}
export const farmStageOf = (id) => FARM_STAGES.find((s) => s.id === id) || null
export const isFarmLevel = (n) => FARM_LEVELS.includes(Number(n))
export const MATERIAL_ITEMS = FARM_STAGES.map((s) => ({ id: s.item, name: s.itemName }))
