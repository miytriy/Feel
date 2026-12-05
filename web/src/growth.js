// Feel - キャラクターの育成(レベルアップと昇進)。ルールは、ここ1か所(サーバーも、ここを読む)
// ルール: キャラクターレベルは、10ごとに「昇進」が必要。昇進0回ならLv10まで、1回ならLv20まで…(上限 = (昇進回数+1) × 10。最終はLv50)
// スキルレベル(最大10)は、スキル強化素材で上げる。キャラクターレベルごとに上限があり、Lv1〜10は2・Lv11〜20は4・Lv21〜30は6・Lv31〜40は8・Lv41〜50は10(skillCap)
// 使う素材(周回でもらえる、アカウントの所持素材): レベルアップ = 経験値素材(exp) / 昇進 = 昇進素材(promo)
// ★ 消費量(levelCost / promoCost)と最大の昇進回数は、仮の数字。変えるときは、ここだけ直す。
// ステータスへの反映(下の statRate / speedRate / skillRate): 基礎攻撃・体・防御はLv50で100%(Lv1で20%)、基礎速度は昇進5段階目で100%(昇進1段階目で50%)、スキル倍率はスキルLv10で100%(Lv1で70%)。
export const LEVEL_STEP = 10 // 昇進が必要になるレベルの間隔
export const MAX_PROMO = 4 // 昇進は、4回まで(Lv10・20・30・40で昇進し、最終の最大レベルは50)
export const START_LEVEL = 1
export const LEVEL_ITEM = 'exp'
export const PROMO_ITEM = 'promo'
export const SKILL_ITEM = 'skill' // スキル強化素材(farm.js の 'skill' ステージでもらえる)
export const SKILL_STEP = 2 // キャラクターレベル10ごとに、スキルレベルの上限が2ずつ増える

export const capOf = (promo) => (Math.max(0, promo | 0) + 1) * LEVEL_STEP
export const maxLevel = () => capOf(MAX_PROMO)
export const levelCost = (lv) => 5 + lv // Lv.lv → Lv.lv+1 に必要な経験値素材(仮)
export const promoCost = (promo) => 10 * (promo + 1) // 昇進 promo回目 → promo+1回目 に必要な昇進素材(仮)

export const lvOf = (data, id) => Math.max(START_LEVEL, Math.min(maxLevel(), Math.floor(Number(data?.lv?.[id]) || START_LEVEL)))
export const promoOf = (data, id) => Math.max(0, Math.min(MAX_PROMO, Math.floor(Number(data?.promo?.[id]) || 0)))

// レベルアップ(count回ぶん。上限の手前か、素材が足りなくなるまで)。戻り値: { lv, spent } / できなければ { error }
export function levelUp(data, id, count, mats) {
  const promo = promoOf(data, id)
  const cap = capOf(promo)
  let lv = lvOf(data, id)
  if (lv >= cap) return { error: lv >= maxLevel() ? '最大レベルです' : `Lv${cap}です。昇進すると、さらに上げられます` }
  let have = Math.max(0, Math.floor(Number(mats?.[LEVEL_ITEM]) || 0))
  let spent = 0
  for (let i = 0; i < count && lv < cap; i++) {
    const c = levelCost(lv)
    if (have < c) break
    have -= c; spent += c; lv += 1
  }
  if (lv === lvOf(data, id)) return { error: `経験値素材が足りません(次のレベルまで ${levelCost(lv)} 個)` }
  return { lv, spent }
}

// 昇進(1回)。Lvが上限(10の倍数)のときだけできる。戻り値: { promo, spent } / { error }
export function promote(data, id, mats) {
  const promo = promoOf(data, id)
  if (promo >= MAX_PROMO) return { error: 'これ以上、昇進できません' }
  if (lvOf(data, id) < capOf(promo)) return { error: `昇進は、Lv${capOf(promo)}になってからできます` }
  const c = promoCost(promo)
  if ((Math.floor(Number(mats?.[PROMO_ITEM]) || 0)) < c) return { error: `昇進素材が足りません(${c} 個必要)` }
  return { promo: promo + 1, spent: c }
}

// スキルレベル(最大10)。キャラクターレベルによる上限: Lv1〜10 → 2、Lv11〜20 → 4、…、Lv41〜50 → 10
export const skillCap = (lv) => Math.min(MAX_SKILL_LV, SKILL_STEP * Math.ceil(Math.max(START_LEVEL, Math.floor(Number(lv) || START_LEVEL)) / LEVEL_STEP))
export const skillCost = (sl) => 3 + 2 * sl // スキルLv.sl → sl+1 に必要なスキル強化素材(仮)
export const skillOf = (data, id) => Math.max(1, Math.min(MAX_SKILL_LV, Math.floor(Number(data?.skillLv?.[id]) || 1)))
// スキルレベルアップ(count回ぶん。上限の手前か、素材が足りなくなるまで)。戻り値: { skillLv, spent } / { error }
export function skillUp(data, id, count, mats) {
  const cap = skillCap(lvOf(data, id))
  let sl = skillOf(data, id)
  if (sl >= cap) return { error: sl >= MAX_SKILL_LV ? 'スキルは最大レベルです' : `スキルLv${cap}です。キャラクターのレベルを上げると、さらに上げられます` }
  let have = Math.max(0, Math.floor(Number(mats?.[SKILL_ITEM]) || 0))
  let spent = 0
  for (let i = 0; i < count && sl < cap; i++) {
    const c = skillCost(sl)
    if (have < c) break
    have -= c; spent += c; sl += 1
  }
  if (sl === skillOf(data, id)) return { error: `スキル強化素材が足りません(次のレベルまで ${skillCost(sl)} 個)` }
  return { skillLv: sl, spent }
}

// ---- 育成で強くなる量(カードに書いてある数字 = Lv50・昇進5段階目・スキルLv10 のときの値) ----
export const STAT_MAX_LV = 50 // 基礎攻撃・体・防御は、Lv50で100%(それ以上は100%のまま)
export const STAT_MIN_RATE = 0.2 // Lv1のとき
export const SPEED_MAX_TIER = 5 // 基礎速度は、昇進5段階目で100%(昇進1段階目 = 昇進0回 で50%)
export const SPEED_MIN_RATE = 0.5
export const MAX_SKILL_LV = 10
export const SKILL_RATES = [70, 72, 74, 77, 80, 83, 87, 91, 95, 100] // スキルLv1〜10のスキル倍率(%)
// Lv1→Lv50 は、直線で増える
export const statRate = (lv) => { const l = Math.max(START_LEVEL, Math.min(STAT_MAX_LV, Math.floor(Number(lv) || START_LEVEL))); return STAT_MIN_RATE + (1 - STAT_MIN_RATE) * (l - START_LEVEL) / (STAT_MAX_LV - START_LEVEL) }
// 昇進の段階 = 昇進回数 + 1(昇進0回 = 1段階目)。1→5段階目は、直線で増える
export const speedRate = (promo) => { const t = Math.max(1, Math.min(SPEED_MAX_TIER, Math.floor(Number(promo) || 0) + 1)); return SPEED_MIN_RATE + (1 - SPEED_MIN_RATE) * (t - 1) / (SPEED_MAX_TIER - 1) }
export const skillRate = (skillLv) => SKILL_RATES[Math.max(1, Math.min(MAX_SKILL_LV, Math.floor(Number(skillLv) || MAX_SKILL_LV))) - 1] / 100
// 育成の数字(def.growth)を作る: { lv, promo, skillLv }。書いていなければ Lv1・昇進0・スキルLv1
export const growthOf = (data, id) => ({ lv: lvOf(data, id), promo: promoOf(data, id), skillLv: skillOf(data, id) })
