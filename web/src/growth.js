// Feel - キャラクターの育成(レベルアップ・昇進・スキル強化)。ルールは、ここ1か所(サーバーも、ここを読む)
// ■ レベルアップ: 経験値素材(初級1,000 / 中級5,000 / 上級20,000 EXP)を使って、キャラクターにEXPを入れる。Lv.1→Lv.50 は 450,000 EXP。
//    レベル帯の必要EXP: 1〜10 = 10,000 / 10〜20 = 35,000 / 20〜30 = 75,000 / 30〜40 = 130,000 / 40〜50 = 200,000(各帯の中は、均等に増える)
//    上限は Lv10・20・30・40・50(昇進するたびに、10ずつ上がる。昇進は4回まで)。上限であふれたEXPは、1,000EXP単位で切り捨てて、初級経験値素材として返す。
// ■ 昇進: 昇進素材 + クレジット。Lvが上限のときだけできる。昇進すると基礎速度が上がる。
// ■ スキル強化: スキル素材(初級・中級・上級)+ クレジット。上限は、キャラクターレベルで決まる(Lv10ごとに+2、最大10)。素材の合成: 初級3個 → 中級1個、中級3個 → 上級1個。
// ■ 使う通貨は、クレジット(育成などに使う)。
// ★ クレジットの量は、仮の数字。変えるときは、ここだけ直す。EXPの表・素材の価値・昇進素材とスキル素材の数は、決まった数字。
export const LEVEL_STEP = 10 // 昇進が必要になるレベルの間隔
export const MAX_PROMO = 4 // 昇進は、4回まで(Lv10・20・30・40で昇進し、最終の最大レベルは50)
export const START_LEVEL = 1
export const PROMO_ITEM = 'promo'
export const CREDIT_ITEM = 'credit'
export const SKILL_STEP = 2 // キャラクターレベル10ごとに、スキルレベルの上限が2ずつ増える

export const EXP_ITEMS = [{ id: 'exp1', exp: 1000 }, { id: 'exp2', exp: 5000 }, { id: 'exp3', exp: 20000 }] // 経験値素材の価値(初級・中級・上級)
export const EXP_UNIT = 1000 // 余剰EXPを返すときの単位(1,000EXP = 初級経験値素材1個。端数は切り捨て)
const BAND_START = [1, 10, 20, 30, 40]
const BAND_END = [10, 20, 30, 40, 50]
const BAND_EXP = [10000, 35000, 75000, 130000, 200000] // 各レベル帯の必要EXP(合計 450,000)
const BAND_CUM = [0, 10000, 45000, 120000, 250000] // 各レベル帯の始まりまでの、合計EXP
// Lv に着くまでの合計EXP(Lv1 = 0、Lv10 = 10,000、Lv50 = 450,000)。レベル帯の中は、均等に増える
export const cumExp = (lv) => {
  const l = Math.max(START_LEVEL, Math.min(50, Math.floor(Number(lv) || START_LEVEL)))
  const b = Math.min(BAND_START.length - 1, Math.max(0, BAND_START.findIndex((st, i) => l >= st && l <= BAND_END[i] && !(l === st && i > 0))))
  return BAND_CUM[b] + Math.round((l - BAND_START[b]) / (BAND_END[b] - BAND_START[b]) * BAND_EXP[b])
}
export const MAX_EXP = 450000
export const levelAtExp = (exp) => { const e = Math.max(0, Number(exp) || 0); for (let lv = 50; lv > START_LEVEL; lv--) if (cumExp(lv) <= e) return lv; return START_LEVEL }

export const capOf = (promo) => (Math.max(0, promo | 0) + 1) * LEVEL_STEP
export const maxLevel = () => capOf(MAX_PROMO)
export const promoCost = (promo) => 3 * (promo + 1) // 昇進素材(全キャラ共通): 第1昇進3個・第2昇進6個・第3昇進9個・第4昇進12個(合計30個)
export const promoCredit = (promo) => 2000 * (promo + 1) // 昇進に使うクレジット(仮)
export const levelCredit = (exp) => Math.ceil(exp / 20) // レベルアップに使うクレジット(入った EXP 20 につき 1。仮)

export const promoOf = (data, id) => Math.max(0, Math.min(MAX_PROMO, Math.floor(Number(data?.promo?.[id]) || 0)))
// キャラクターが持っている合計EXP(書いていなければ、書いてあるLvの始まりから。上限のEXPを超えない)
export const expOf = (data, id) => {
  const e = Number(data?.exp?.[id])
  const raw = Number.isFinite(e) && e >= 0 ? Math.floor(e) : cumExp(data?.lv?.[id])
  return Math.min(raw, cumExp(capOf(promoOf(data, id))))
}
export const lvOf = (data, id) => Math.min(levelAtExp(expOf(data, id)), capOf(promoOf(data, id)))

// 経験値素材 use = { exp1, exp2, exp3 }(個数)を使ってレベルアップ。戻り値: { exp, lv, spent: {exp1,...}, refund(返す初級の数), credit(使うクレジット) } / { error }
export function levelUp(data, id, use, mats) {
  const promo = promoOf(data, id)
  const cap = capOf(promo)
  const lv0 = lvOf(data, id)
  if (lv0 >= cap) return { error: lv0 >= maxLevel() ? '最大レベルです' : `Lv${cap}です。昇進すると、さらに上げられます` }
  const spent = {}
  let gain = 0
  for (const it of EXP_ITEMS) {
    const n = Math.max(0, Math.floor(Number(use?.[it.id]) || 0))
    if (!n) continue
    if ((Math.floor(Number(mats?.[it.id]) || 0)) < n) return { error: '経験値素材が足りません' }
    spent[it.id] = n; gain += n * it.exp
  }
  if (gain <= 0) return { error: '使う経験値素材を選んでください' }
  const exp0 = expOf(data, id)
  const room = cumExp(cap) - exp0 // 上限まで入るEXP
  const overflow = Math.max(0, gain - room)
  const refund = Math.floor(overflow / EXP_UNIT) // あふれた分は、1,000EXP単位で切り捨てて、初級経験値素材で返す
  const credit = levelCredit(gain - refund * EXP_UNIT)
  if ((Math.floor(Number(mats?.[CREDIT_ITEM]) || 0)) < credit) return { error: `クレジットが足りません(${credit} 必要)` }
  const exp = exp0 + Math.min(gain, room)
  return { exp, lv: Math.min(levelAtExp(exp), cap), spent, refund, credit }
}
// 上限までのEXPを、手持ちの素材で埋める使い方(画面の「上限まで」)。大きい素材から、あふれない分だけ使い、残りは小さい素材で埋める
export function autoUse(data, id, mats) {
  const cap = capOf(promoOf(data, id))
  let need = cumExp(cap) - expOf(data, id)
  const use = {}
  const have = (it) => Math.floor(Number(mats?.[it.id]) || 0) - (use[it.id] || 0)
  for (const it of [...EXP_ITEMS].reverse()) { const n = Math.min(have(it), Math.floor(need / it.exp)); if (n > 0) { use[it.id] = n; need -= n * it.exp } }
  if (need > 0) { const it = EXP_ITEMS.find((x) => have(x) > 0); if (it) use[it.id] = (use[it.id] || 0) + 1 } // 端数は、小さい素材1個で埋める(あふれは返る)
  return use
}

// 昇進(1回)。Lvが上限(10の倍数)のときだけできる。戻り値: { promo, spent(昇進素材), credit } / { error }
export function promote(data, id, mats) {
  const promo = promoOf(data, id)
  if (promo >= MAX_PROMO) return { error: 'これ以上、昇進できません' }
  if (lvOf(data, id) < capOf(promo)) return { error: `昇進は、Lv${capOf(promo)}になってからできます` }
  const c = promoCost(promo), cr = promoCredit(promo)
  if ((Math.floor(Number(mats?.[PROMO_ITEM]) || 0)) < c) return { error: `昇進素材が足りません(${c} 個必要)` }
  if ((Math.floor(Number(mats?.[CREDIT_ITEM]) || 0)) < cr) return { error: `クレジットが足りません(${cr} 必要)` }
  return { promo: promo + 1, spent: c, credit: cr }
}

// スキルレベル(最大10)。キャラクターレベルによる上限: Lv1〜10 → 2、Lv11〜20 → 4、…、Lv41〜50 → 10
export const skillCap = (lv) => Math.min(MAX_SKILL_LV, SKILL_STEP * Math.ceil(Math.max(START_LEVEL, Math.floor(Number(lv) || START_LEVEL)) / LEVEL_STEP))
// スキルLv.sl → sl+1 に必要な素材: Lv1→2〜3→4 は初級 3・4・6 個、Lv4→5〜6→7 は中級 8・10・12 個、Lv7→8〜9→10 は上級 15・18・24 個(合計 初級13・中級30・上級57)
// クレジットは、仮の数字(Lv.sl × 500)
const SKILL_COST_N = [3, 4, 6, 8, 10, 12, 15, 18, 24]
export const skillCost = (sl) => ({ item: `skill${Math.min(3, Math.ceil(sl / 3))}`, n: SKILL_COST_N[Math.max(1, Math.min(9, sl)) - 1], credit: 500 * sl })
export const skillOf = (data, id) => Math.max(1, Math.min(MAX_SKILL_LV, Math.floor(Number(data?.skillLv?.[id]) || 1)))
// スキルレベルアップ(count回ぶん。上限の手前か、素材・クレジットが足りなくなるまで)。戻り値: { skillLv, spent: {素材id: 個数}, credit } / { error }
export function skillUp(data, id, count, mats) {
  const cap = skillCap(lvOf(data, id))
  const sl0 = skillOf(data, id)
  if (sl0 >= cap) return { error: sl0 >= MAX_SKILL_LV ? 'スキルは最大レベルです' : `スキルLv${cap}です。キャラクターのレベルを上げると、さらに上げられます` }
  const have = Object.fromEntries(['skill1', 'skill2', 'skill3', CREDIT_ITEM].map((k) => [k, Math.max(0, Math.floor(Number(mats?.[k]) || 0))]))
  const spent = {}
  let credit = 0
  let sl = sl0
  for (let i = 0; i < count && sl < cap; i++) {
    const c = skillCost(sl)
    if (have[c.item] < c.n || have[CREDIT_ITEM] < c.credit) break
    have[c.item] -= c.n; have[CREDIT_ITEM] -= c.credit
    spent[c.item] = (spent[c.item] || 0) + c.n; credit += c.credit; sl += 1
  }
  if (sl === sl0) { const c = skillCost(sl); return { error: have[c.item] < c.n ? `${c.item === 'skill1' ? '初級' : c.item === 'skill2' ? '中級' : '上級'}スキル素材が足りません(${c.n} 個必要)` : `クレジットが足りません(${c.credit} 必要)` } }
  return { skillLv: sl, spent, credit }
}
// スキル素材の合成: 初級3個 → 中級1個、中級3個 → 上級1個。from = 'skill1' | 'skill2'。戻り値: { to, made, spent } / { error }
export const CRAFT_RATE = 3
export function craft(mats, from, count) {
  const to = from === 'skill1' ? 'skill2' : from === 'skill2' ? 'skill3' : null
  if (!to) return { error: 'この素材は、合成できません' }
  const n = Math.max(1, Math.min(1000, Math.floor(Number(count) || 1)))
  if ((Math.floor(Number(mats?.[from]) || 0)) < n * CRAFT_RATE) return { error: `素材が足りません(${n * CRAFT_RATE} 個必要)` }
  return { to, made: n, spent: n * CRAFT_RATE }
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

// 育成の割合を、ステータスに当てはめる(戦闘・編成画面・人事で、同じ計算を使う)。魔力は、持っているキャラだけ
export function growStats(stats, gr) {
  if (!stats || !gr) return stats
  const r = statRate(gr.lv), sr = speedRate(gr.promo)
  const o = { ...stats }
  for (const k of ['hp', 'atk', 'mag', 'def']) if (o[k]) o[k] = Math.round(o[k] * r)
  if (o.spd) o.spd = Math.round(o.spd * sr * 100) / 100
  return o
}
// 相手(CPU)のキャラのレベル = 試験空間の推奨キャラLv(難易度 I〜V = CPU Lv.1〜5 は Lv.1 / 10 / 20 / 30 / 40)。CPU戦も同じ。昇進とスキルLvは、そのレベルで届く最大
export const REC_LEVELS = [1, 11, 21, 31, 41, 50] // 推奨Lv(CPU戦 Lv.1〜6)。CPUのユニットのレベルは、この値から次の範囲の中(battle/cpuStage.js)
export const recLevelOf = (cpuLevel) => REC_LEVELS[Math.max(1, Math.min(REC_LEVELS.length, Math.floor(Number(cpuLevel)) || 1)) - 1]
export const growthAtLevel = (lv) => { const l = Math.max(START_LEVEL, Math.min(maxLevel(), Math.floor(Number(lv)) || START_LEVEL)); return { lv: l, promo: Math.min(MAX_PROMO, Math.ceil(l / LEVEL_STEP) - 1), skillLv: skillCap(l) } }
