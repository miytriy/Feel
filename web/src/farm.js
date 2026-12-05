// Feel - デイリーの周回ステージ(案内所 → 周回 → 試験空間)。ステージと素材の定義は、ここ1か所(サーバーも、ここを読む)
// 遊び方: CPU戦と同じ(レベルを選ぶ → チーム → 対戦)。勝つと、そのステージの素材がもらえる。挑戦回数に制限はないが、始めるときに理性を使う(ログイン中のみ)
//
// ★ 素材の名前は、案内所の文にあった分類名のまま(固有の名前は、まだ付けていない)。
// ★ FARM_AMOUNT(素材の量)・FARM_COST(理性の消費)・SANITY_MAX / SANITY_REGEN_SEC(理性の上限・回復)は、仮の数字。変えるときは、ここだけ直す。
// 育成素材(基本は7種類 + 通貨)。経験値素材とスキル素材は3段階、昇進素材は共通
export const ITEMS = [
  { id: 'exp1', name: '初級経験値素材' }, { id: 'exp2', name: '中級経験値素材' }, { id: 'exp3', name: '上級経験値素材' },
  { id: 'skill1', name: '初級スキル素材' }, { id: 'skill2', name: '中級スキル素材' }, { id: 'skill3', name: '上級スキル素材' },
  { id: 'promo', name: '昇進素材' },
  { id: 'wexp', name: '武器経験値素材' }, { id: 'wbreak', name: '武器突破素材' },
  { id: 'credit', name: 'クレジット' }, // 通貨(育成などに使う)
]
export const itemName = (id) => ITEMS.find((i) => i.id === id)?.name || id
// 試験空間・経験値(難易度 I〜V = レベル1〜5): 1周あたりのドロップ。V は、確率で 上級 +1(bonus)
const EXP_DROPS = {
  1: { exp1: 5, exp2: 1, credit: 1000 }, // 10,000 EXP
  2: { exp1: 4, exp2: 2, credit: 1500 }, // 14,000 EXP
  3: { exp2: 3, exp1: 3, credit: 2000 }, // 18,000 EXP
  4: { exp3: 1, exp2: 1, credit: 2500 }, // 25,000 EXP
  5: { exp3: 1, exp2: 1, exp1: 2, credit: 3000 }, // 27,000 EXP(+確率で上級1個)
}
export const EXP_BONUS = { 5: { item: 'exp3', n: 1, p: 0.1 } } // Stage V の追加ドロップ。確率 p は仮
// 試験空間・昇進素材(難易度 I〜V): 確定ドロップ + 追加の確率ドロップ(+1個)。期待値は 1.3 / 1.7 / 2.2 / 2.6 / 3.2 個
const PROMO_DROPS = { 1: { promo: 1, credit: 1000 }, 2: { promo: 1, credit: 1500 }, 3: { promo: 2, credit: 2000 }, 4: { promo: 2, credit: 2500 }, 5: { promo: 3, credit: 3000 } }
export const PROMO_BONUS = { 1: { item: 'promo', n: 1, p: 0.3 }, 2: { item: 'promo', n: 1, p: 0.7 }, 3: { item: 'promo', n: 1, p: 0.2 }, 4: { item: 'promo', n: 1, p: 0.6 }, 5: { item: 'promo', n: 1, p: 0.2 } }
// ★ スキル・昇進・武器のステージのドロップは、仮の数字(経験値だけ、数字をもらっている)
const CREDIT_BY_LEVEL = { 1: 1000, 2: 1500, 3: 2000, 4: 2500, 5: 3000 }
// 試験空間・スキル強化(難易度 I〜V): 個数が [最小, 最大] のものは、その間の整数(同じ確率)
const SKILL_DROPS = { 1: { skill1: [4, 5] }, 2: { skill1: [3, 4], skill2: 1 }, 3: { skill1: 2, skill2: 3 }, 4: { skill1: 1, skill2: [2, 3], skill3: 2 }, 5: { skill1: 1, skill2: 2, skill3: [3, 4] } }
export const FARM_STAGES = [
  { id: 'exp', cat: 'agent', name: '試験空間・経験値', desc: 'キャラクターの経験値素材(初級・中級・上級)を獲得できます。', drops: EXP_DROPS },
  { id: 'promo', cat: 'agent', name: '試験空間・昇進素材', desc: 'キャラクターの昇進素材(全キャラクター共通)を獲得できます。', drops: PROMO_DROPS },
  { id: 'skill', cat: 'agent', name: '試験空間・スキル強化', desc: 'スキル素材(初級・中級・上級)を獲得できます。', drops: Object.fromEntries(Object.keys(SKILL_DROPS).map((l) => [l, { ...SKILL_DROPS[l], credit: CREDIT_BY_LEVEL[l] }])) },
  { id: 'wexp', cat: 'weapon', name: '試験空間・武器経験値', desc: '武器の経験値素材を獲得できます。', drops: Object.fromEntries(Object.keys(CREDIT_BY_LEVEL).map((l) => [l, { wexp: ({ 1: 3, 2: 5, 3: 8, 4: 12, 5: 18 })[l], credit: CREDIT_BY_LEVEL[l] }])) },
  { id: 'wbreak', cat: 'weapon', name: '試験空間・武器突破', desc: '武器突破の素材を獲得できます。', drops: Object.fromEntries(Object.keys(CREDIT_BY_LEVEL).map((l) => [l, { wbreak: ({ 1: 3, 2: 5, 3: 8, 4: 12, 5: 18 })[l], credit: CREDIT_BY_LEVEL[l] }])) },
]
// 1周で、実際にもらえるもの(確定 + 確率の追加) { 素材id: 個数 }(rand は 0以上1未満の乱数。テストで差し替える)
export function farmDrops(stageId, level, rand = Math.random) {
  const st = FARM_STAGES.find((x) => x.id === stageId)
  const base = st?.drops?.[Number(level)]
  if (!base) return {}
  const out = {}
  for (const [id, v] of Object.entries(base)) out[id] = Array.isArray(v) ? v[0] + Math.min(v[1] - v[0], Math.floor(rand() * (v[1] - v[0] + 1))) : v
  const b = stageId === 'exp' ? EXP_BONUS[Number(level)] : stageId === 'promo' ? PROMO_BONUS[Number(level)] : null
  if (b && rand() < b.p) out[b.item] = (out[b.item] || 0) + b.n
  return out
}
export const dropN = (v) => (Array.isArray(v) ? `${v[0]}〜${v[1]}` : v.toLocaleString('ja-JP')) // 個数の表示(幅があるときは「4〜5」)
export const dropsText = (drops) => Object.entries(drops).filter(([, n]) => Array.isArray(n) || n > 0).map(([id, n]) => `${itemName(id)} ×${dropN(n)}`).join(' / ')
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
export const MATERIAL_ITEMS = ITEMS // 所持素材として持つもの(7種類 + 武器素材 + クレジット)
