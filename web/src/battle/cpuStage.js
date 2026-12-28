// Feel Battle - CPUステージ(CPU戦 Lv.1〜6)の仕様。数字は、ここ1か所で決める。
//   Lv.1〜5: ランダムなチーム編成(クラスは毎回1つ + ニュートラル)。Lv.6(高難易度): 編成を基準に、シナジーの高いユニット同士で組む
//   lv: CPUのユニットLv(範囲の中で、ユニットごとにランダム) / rarity: 使うレアリティの割合(%) / count: 編成の人数の割合(%)
//   support: 支援場(【支援】のキャラを1体置く)に置く確率(%) / synergy: シナジーで編成する
export const CPU_STAGES = {
  1: { lv: [1, 10], rarity: { bronze: 100 }, count: [[2, 50], [3, 50]], support: 0 },
  2: { lv: [11, 20], rarity: { bronze: 100 }, count: [[3, 60], [4, 40]], support: 0 },
  3: { lv: [21, 30], rarity: { bronze: 70, silver: 30 }, count: [[4, 60], [5, 40]], support: 30 },
  4: { lv: [31, 40], rarity: { bronze: 40, silver: 40, gold: 20 }, count: [[5, 100]], support: 60 },
  5: { lv: [41, 50], rarity: { bronze: 20, silver: 30, gold: 30, legend: 20 }, count: [[5, 100]], support: 100 },
  6: { lv: [50, 50], rarity: null, count: [[5, 100]], support: 100, synergy: true },
}
export const MAX_STAGE = 6
export const stageOf = (n) => CPU_STAGES[Math.max(1, Math.min(MAX_STAGE, Math.floor(Number(n)) || 1))]
export const stageRecLevel = (n) => stageOf(n).lv[0] // 推奨Lv(範囲の下の値)

const pickW = (pairs, rng) => { // [[値, 重み], ...] から、重みに比例して1つ
  const total = pairs.reduce((a, [, w]) => a + w, 0)
  let r = rng() * total
  for (const [v, w] of pairs) { r -= w; if (r <= 0) return v }
  return pairs[pairs.length - 1][0]
}
export const pickStageUnitLevel = (n, rng = Math.random) => { const [a, b] = stageOf(n).lv; return a + Math.floor(rng() * (b - a + 1)) }

// Lv.1〜5 のランダム編成。pool: 使ってよいキャラ(トークンなどは除く) / isSupport(c): 【支援】を持つか / neutral: ニュートラルのクラス名
export function buildStageTeam(pool, n, rng, isSupport, neutral) {
  const st = stageOf(n)
  const classes = [...new Set(pool.map((c) => c.class).filter((k) => k !== neutral))]
  const cls = classes.length ? classes[Math.floor(rng() * classes.length)] : null
  const members = pool.filter((c) => c.class === neutral || c.class === cls)
  const sups = members.filter(isSupport)
  const mains = members.filter((c) => !isSupport(c))
  const size = pickW(st.count, rng)
  const takeByRarity = (list) => {
    if (!list.length) return null
    let cand = list
    if (st.rarity) {
      const want = pickW(Object.entries(st.rarity), rng)
      const same = list.filter((c) => c.rarity === want)
      const allowed = list.filter((c) => c.rarity in st.rarity)
      cand = same.length ? same : allowed.length ? allowed : list // その稀少度がもう居ないときは、使ってよい稀少度の残りから
    }
    return cand[Math.floor(rng() * cand.length)]
  }
  const left = [...mains.filter((c) => (n >= 3 ? true : !c.amulet))]
  const team = []
  let amulets = 0
  while (team.length < size && left.length) {
    const c = takeByRarity(left.filter((x) => !(x.amulet && (amulets >= 1 || team.filter((y) => !y.amulet).length < 2))))
    if (!c) break
    left.splice(left.indexOf(c), 1)
    if (c.amulet) amulets++
    team.push(c)
  }
  if (team.every((c) => c.amulet)) { const m = mains.find((c) => !c.amulet); if (m) team[0] = m }
  if (st.support && sups.length && rng() * 100 < st.support) team.push(takeByRarity(sups))
  return team
}
