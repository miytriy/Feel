// シーズン補正「異界の共鳴」(Season Bonus — Resonance of Another World)
// 戦闘開始時に、編成に入っているクラス(アミュレットは数えない)ぶんの補正が、そのチームに付く。クラス特性(classTrait)とは別に、両方働く。
// 仕組み: state.season[team] に、付いたクラスと、各補正の数え(コンボの段階など)を持つ。
//   常に計算で出せるもの(エルフ・ナイトメア・ビショップ・ネメシスの速度・ニュートラル)は seasonMods が、ステータス計算(recalc)に足す。
//   そのときの場にいるユニットに、その場で永続バフをかけるもの(ロイヤル・ドラゴン・ネメシスの召喚物)は、各フックの中で u.buffs に足す。
// 11/28: 各クラスに、補正を1つ追加した(add)。いままでの補正(name/desc)は、そのまま残して、両方働く。
export const SEASON = { id: 'resonance', name: '異界の共鳴', en: 'Resonance of Another World' }
export const SEASON_BONUS = {
  'エルフ': { name: '連鎖する生命', desc: 'コンボが5に到達するたび、自分の場の妖精タイプのユニットすべての攻撃力を15%アップする。この効果は最大3回まで累積する。コンボリセット時、累積効果をすべて失う。', add: { name: '連撃の息吹', desc: 'コンボカウントが1増えるごとに、自分の場すべてのユニットが与えるダメージが4%アップする。コンボリセット時に、この効果をクリアする。' }, add2: { name: '追加補正②', desc: '妖精タイプのユニットのクリティカルレート・ダメージをそれぞれ15%ずつアップし、ドレインを持ちます。また、フェアリーがすべて自分のターン終了時に進化するようになります。' } },
  'ロイヤル': { name: '不屈の軍勢', desc: '自分の兵士・フォロワーが場に出たとき、ほかの味方ユニットすべての防御力を10%アップする。この効果は最大3回まで累積する。', add: { name: '血戦の軍律', desc: 'エンハンスしたとき、または、自分の兵士・フォロワーが場に出たとき、自分の場のユニットすべての体力-10%。最大50%まで。速度+3%。最大15%まで。' }, add2: { name: '追加補正②', desc: 'スキルで攻撃したとき、次回の与える物理ダメージが11%アップし、クリティカルレート・ダメージが95%/60%アップします。1ターンの間継続します。' } },
  'ウィッチ': { name: '魔力循環', desc: 'スペルブーストが発動したとき、25%の固定確率でMPを1回復する。この効果は1ターンに最大2回まで発動する。', add: { name: '魔力加速の理', desc: 'スペルブースト時、自分の場のユニットすべての速度+5%。最大15%まで。' }, add2: { name: '追加補正②', desc: '攻撃力から魔力に変換する変換効率が元の60%から13%アップします。このときの魔力は魔力(過充填)となり、魔力(過充填)は暴発魔法ダメージを出力します。暴発魔法ダメージで相手を攻撃したとき、1ターンの間、相手の耐性値を10%ダウンさせます。' } },
  'ドラゴン': { name: '竜の鼓動', desc: '覚醒状態になったとき、自分の場のユニットすべての攻撃力を20%アップする。さらに、覚醒状態の間、自分の最大MPが増加するたびに味方全体の速度を3%アップする。', add: { name: '覚醒の逆鱗', desc: '自分の最大MPが+1されるたび(または覚醒状態の間)、自分の場のユニットすべての攻撃力+8%、防御力+5%。最大40%まで。' }, add2: { name: '追加補正②', desc: 'MPの最大値を上昇させる効果が働いたとき、75%の固定確率で追加で最大値を1上昇する効果を獲得する。' } },
  'ナイトメア': { name: '死者の行進', desc: '自分の場のユニットが破壊されたとき、墓場を2獲得する。さらに、墓場が10増えるたび、自分の場の「死者」タイプのユニットすべての攻撃力を5%アップする。', add: { name: '黄昏の契約', desc: '自分のユニットが破壊されるたび、自分の場のフォロワーすべてに【ドレイン】を付与し、与えるダメージが3%アップする。最大15%まで。' }, add2: { name: '追加補正②', desc: 'ナイトメアクラスのユニットが与えるダメージは、48%の固定確率で、相手の最大体力を直接減らします。効果内容は、その回のダメージの総量の25%分です。' } },
  'ビショップ': { name: '聖域の加護', desc: '自分の場にアミュレットがある間、味方全体の防御力を15%アップする。さらに、味方が回復を受けたとき、そのユニットにバリアを付与する。この効果は1ターンに1回まで。', add: { name: '聖域の加護', desc: '自分のユニットが回復するか、アミュレットのカウントダウンが進むたび、自分の場のフォロワーすべての防御力+5%。最大20%まで。耐性値が2アップする。最大10まで。' }, add2: { name: '追加補正②', desc: '攻撃したとき、追加のダメージとして、防御力を参照して「装破ダメージ」を与えることができます。このダメージはすべての場合で防御力の75%分の値となります。' } },
  'ネメシス': { name: '機巧の進化', desc: '自分が召喚物を召喚するたび、その召喚物の攻撃力を10%アップする。召喚物が3体以上いる場合、召喚物すべての速度を10%アップする。', add: { name: '共鳴の歯車', desc: 'アーティファクト、または人形が場に出るたび、自分の場のフォロワーすべてのクリティカルレート+4%、速度+2%。最大20%まで。' }, add2: { name: '追加補正②', desc: '召喚物フィールドの出場上限が7までアップします。召喚物フィールドに居る間、すべてのステータスが15%アップします。' } },
  'ニュートラル': { name: '均衡の理', desc: '自分の場にいるニュートラルクラスのユニット1体につき、味方全体の与えるダメージを3%アップする。この効果は最大15%まで累積する。', add: { name: '均衡の天秤', desc: 'バトル開始時、自分の場に編成されているクラスが2種類以上なら、自分の場のニュートラルキャラクターすべての攻撃力・防御力・速度+10%。' }, add2: { name: '追加補正②', desc: 'ニュートラルクラスのユニットは常に体力が11%アップし、行動レートが100%アップします。' } },
}
let rngFn = Math.random
export const setSeasonRng = (f) => { rngFn = f || Math.random }
export const SEASON_CLASSES = Object.keys(SEASON_BONUS)

const isFairy = (u) => String(u.type || '').split('/').includes('妖精') || u.name === 'フェアリー'
const hasTypeName = (u, name) => String(u.type || '').split('/').includes(name)

// 編成(キャラの定義の一覧。アミュレットは数えない)に入っているクラス → そのクラスの補正の一覧
export function seasonClassesOf(defs) {
  const out = []
  for (const d of defs || []) if (d && !d.amulet && SEASON_BONUS[d.class] && !out.includes(d.class)) out.push(d.class)
  return out
}
// 付け替え(マスターパスワード権限): 配列ならそのクラスだけ(正しいクラス名のみ・重複なし)、null なら編成から自動
export const sanitizeSeason = (list) => (Array.isArray(list) ? SEASON_CLASSES.filter((c) => list.includes(c)) : null)
export const newSeason = (defs, override = null) => ({ classes: sanitizeSeason(override) || seasonClassesOf(defs), elf: 0, royal: 0, dragonAwake: false, grave: 0, witchTurn: -1, witchCnt: 0, bishopTurn: -1, a: { elf: 0, royal: 0, witch: 0, dragon: 0, nightmare: 0, bishop: 0, nemesis: 0 } })
export const seasonHas = (state, team, cls) => !!state.season?.[team]?.classes.includes(cls)

// ステータス計算に足す補正(recalc から呼ぶ)。{ stat, pct } の一覧を返す
export function seasonMods(state, u) {
  const s = state.season?.[u.team]
  if (!s || !s.classes.length || !u.alive) return []
  const mods = []
  const mates = () => state.units.filter((x) => x.alive && x.team === u.team)
  if (s.classes.includes('エルフ') && s.elf > 0 && hasTypeName(u, '妖精') && !u.isAmulet) mods.push({ stat: 'atk', pct: 15 * s.elf })
  if (s.classes.includes('ナイトメア') && hasTypeName(u, '死者') && !u.isAmulet && s.grave >= 10) mods.push({ stat: 'atk', pct: 5 * Math.floor(s.grave / 10) })
  if (s.classes.includes('ビショップ') && !u.isAmulet && mates().some((x) => x.isAmulet)) mods.push({ stat: 'def', pct: 15 })
  if (s.classes.includes('ネメシス') && u.field === 'summon' && !u.isAmulet && mates().filter((x) => x.field === 'summon' && !x.isAmulet).length >= 3) mods.push({ stat: 'spd', pct: 10 })
  if (s.classes.includes('ニュートラル') && !u.isAmulet) {
    const n = mates().filter((x) => !x.isAmulet && x.class === 'ニュートラル').length
    if (n > 0) mods.push({ stat: 'dmgUp', flat: Math.min(15, 3 * n) }) // dmgUp は、基礎値が0なので、%ではなく足し算(+15 = 与えるダメージ1.15倍)
  }
  if (!u.isAmulet) { // 追加した補正(11/28)。段階(s.a)から計算するので、あとから場に出たユニットにも働く
    const a = s.a
    const has = (c) => s.classes.includes(c)
    if (has('エルフ') && a.elf > 0) mods.push({ stat: 'dmgUp', flat: 4 * a.elf }) // 与えるダメージ +4% ずつ
    if (has('ロイヤル') && a.royal > 0) mods.push({ stat: 'spd', pct: 3 * a.royal })
    if (has('ウィッチ') && a.witch > 0) mods.push({ stat: 'spd', pct: 5 * a.witch })
    if (has('ドラゴン') && a.dragon > 0) { mods.push({ stat: 'atk', pct: 8 * a.dragon }); mods.push({ stat: 'def', pct: 5 * a.dragon }) }
    if (has('ナイトメア') && a.nightmare > 0) mods.push({ stat: 'dmgUp', flat: 3 * a.nightmare })
    if (has('ビショップ') && a.bishop > 0) { mods.push({ stat: 'def', pct: 5 * Math.min(4, a.bishop) }); mods.push({ stat: 'dmgResist', flat: 2 * Math.min(5, a.bishop) }) }
    if (has('ネメシス') && a.nemesis > 0) { mods.push({ stat: 'critRate', flat: 4 * a.nemesis }); mods.push({ stat: 'spd', pct: 2 * a.nemesis }) }
    if (has('ニュートラル') && s.classes.length >= 2 && u.class === 'ニュートラル') for (const stat of ['atk', 'def', 'spd']) mods.push({ stat, pct: 10 })
  }
  if (!u.isAmulet) { // 追加した補正② (11/29)
    const has = (c) => s.classes.includes(c)
    if (has('エルフ') && isFairy(u)) { mods.push({ stat: 'critRate', flat: 15 }); mods.push({ stat: 'critDmg', flat: 15 }) }
    if (has('ネメシス') && u.field === 'summon') for (const stat of ['atk', 'mag', 'def', 'spd', 'critRate', 'critDmg', 'dmgResist']) mods.push({ stat, pct: 15 })
    if (has('ニュートラル') && u.class === 'ニュートラル') mods.push({ stat: 'spd', pct: 100 })
  }
  return mods
}

const say = (state, team, cls, text) => state.log.push(`シーズン補正【${SEASON_BONUS[cls].name}】${text}`)
const fieldOf = (state, team) => state.units.filter((x) => x.alive && x.team === team && !x.isAmulet)
const permBuff = (u, stat, pct) => u.buffs.push({ stat, pct, flat: 0, turns: null, season: true })

// コンボが増えた(before → after)。5に届くたび、エルフの補正が1段階増える(最大3)
export function seasonComboUp(state, team, before, after) {
  const s = state.season?.[team]
  if (!s || !s.classes.includes('エルフ')) return false
  let changed = false
  if (after > before) { s.a.elf += after - before; changed = true; say(state, team, 'エルフ', `で、与えるダメージが${4 * s.a.elf}%アップしている(コンボ${after})`) } // 追加した補正【連撃の息吹】
  for (let k = Math.floor(before / 5) + 1; k <= Math.floor(after / 5); k++) {
    if (s.elf < 3) { s.elf += 1; changed = true; say(state, team, 'エルフ', `で、妖精の攻撃力が15%アップした(${s.elf}/3)`) }
  }
  return changed
}
export function seasonComboReset(state, team) {
  const s = state.season?.[team]
  if (!s || !s.classes.includes('エルフ') || (s.elf === 0 && s.a.elf === 0)) return false
  s.elf = 0
  s.a.elf = 0
  say(state, team, 'エルフ', 'の累積効果を失った')
  return true
}

// ユニットが場に出た(召喚・蘇生を含む)。ロイヤル: 兵士・フォロワーが出たとき、ほかの味方の防御力+10%(最大3回)。ネメシス: 召喚物の攻撃力+10%
export function seasonEnter(state, u) {
  const s = state.season?.[u.team]
  if (!s || !s.classes.length || u.isAmulet) return false
  let changed = false
  if (s.classes.includes('ロイヤル') && hasTypeName(u, '兵士') && s.royal < 3) {
    s.royal += 1
    for (const x of fieldOf(state, u.team)) if (x.uid !== u.uid) permBuff(x, 'def', 10)
    say(state, u.team, 'ロイヤル', `で、ほかの味方の防御力が10%アップした(${s.royal}/3)`)
    changed = true
  }
  if (s.classes.includes('ネメシス') && u.field === 'summon') {
    permBuff(u, 'atk', 10)
    say(state, u.team, 'ネメシス', `で、${u.name}の攻撃力が10%アップした`)
    changed = true
  }
  if (s.classes.includes('ロイヤル') && hasTypeName(u, '兵士')) { royalTrigger(state, u.team, `${u.name}が場に出た`); changed = true } // 追加した補正【血戦の軍律】
  if (s.classes.includes('ネメシス') && hasTypeName(u, '人形')) changed = nemesisTrigger(state, u.team, `人形の${u.name}が場に出た`) || changed // 追加した補正【共鳴の歯車】
  hpUp(state, u)
  return changed
}

// スペルブーストが発動した。ウィッチ: 25%でMP+1(1ターンに最大2回)
function seasonBoostOld(state, team, rng) {
  const s = state.season?.[team]
  if (!s || !s.classes.includes('ウィッチ')) return
  if (s.witchTurn !== state.turns) { s.witchTurn = state.turns; s.witchCnt = 0 }
  if (s.witchCnt >= 2) return
  if (rng() >= 0.25) return
  s.witchCnt += 1
  state.mp[team] = Math.min(state.mpMax[team], state.mp[team] + 1)
  say(state, team, 'ウィッチ', `で、MPを1回復した(このターン${s.witchCnt}/2)`)
}

// 最大MPが変わった(before → after)。ドラゴン: 覚醒状態になったとき攻撃力+20%、覚醒中は最大MPが増えるたび味方全体の速度+3%
function seasonMpMaxOld(state, team, before, after, awakenMp) {
  const s = state.season?.[team]
  if (!s || !s.classes.includes('ドラゴン') || !(after > before)) return false
  let changed = false
  if (before < awakenMp && after >= awakenMp && !s.dragonAwake) {
    s.dragonAwake = true
    for (const x of fieldOf(state, team)) permBuff(x, 'atk', 20)
    say(state, team, 'ドラゴン', 'で、自分の場の攻撃力が20%アップした')
    changed = true
  } else if (s.dragonAwake) {
    for (const x of fieldOf(state, team)) permBuff(x, 'spd', 3)
    say(state, team, 'ドラゴン', 'で、味方全体の速度が3%アップした')
    changed = true
  }
  return changed
}

// 墓場が増えた(ユニットが破壊された)。ナイトメア: 増えた分を数える(10増えるたび、死者の攻撃力+5%。墓場を消費しても、増えた分は消えない)
export function seasonGrave(state, team, n) {
  const s = state.season?.[team]
  if (!s || !s.classes.includes('ナイトメア') || !(n > 0)) return false
  const before = Math.floor(s.grave / 10)
  s.grave += n
  return Math.floor(s.grave / 10) > before
}
// 自分の場のユニット(アミュレットを除く)が破壊された。ナイトメア: 墓場+2
function seasonDestroyedOld(state, u) {
  const s = state.season?.[u.team]
  if (!s || !s.classes.includes('ナイトメア') || u.isAmulet) return false
  state.graveyard[u.team] += 2
  say(state, u.team, 'ナイトメア', 'で、墓場を2獲得した')
  seasonGrave(state, u.team, 2)
  return true
}

// 味方が回復を受けた。ビショップ: そのユニットにバリア(1ターンに1回)
function seasonHealedOld(state, u) {
  const s = state.season?.[u.team]
  if (!s || !s.classes.includes('ビショップ') || u.isAmulet) return
  if (s.bishopTurn === state.turns) return
  s.bishopTurn = state.turns
  u.barrier = 1
  say(state, u.team, 'ビショップ', `で、${u.name}はバリアを得た`)
}

// ───────── 追加した補正(11/28)。いままでの補正はそのまま残して、両方働く。段階は state.season[team].a に持つ ─────────
const MAX_STACK = 5 // ロイヤル・ドラゴン・ナイトメア・ネメシスの段階の上限(体力-50% / 攻撃力+40% / ダメージ+15% / クリティカル+20% は、どれも5段階)
const up = (a, key, max = MAX_STACK) => { if (a[key] >= max) return false; a[key] += 1; return true }

// ロイヤル: 場のユニットの体力を、元の最大値の10%ぶん減らす(1体につき最大50%まで。1以下にはならない)。ダメージではないので、体力の数字はオレンジになる
function hpCut(u, pct) {
  const allowed = Math.min(pct, 50 - (u.sHpCut || 0))
  if (allowed <= 0) return
  const amount = Math.max(0, Math.min(Math.round((u.baseMaxHp || u.maxHp) * allowed / 100), u.maxHp - 1, u.hp - 1))
  u.sHpCut = (u.sHpCut || 0) + allowed
  if (amount <= 0) return
  u.maxHp -= amount
  u.hp = Math.min(u.hp - amount, u.maxHp)
  u.hpDown = 'effect'
}
function royalTrigger(state, team, why) {
  const a = state.season[team].a
  up(a, 'royal') // 速度+3%(5段階で最大15%)
  for (const x of fieldOf(state, team)) hpCut(x, 10)
  say(state, team, 'ロイヤル', `で、(${why})自分の場のユニットすべての体力が10%減り、速度が3%アップした(速度${3 * a.royal}%)`.replace('で、(', '(').replace(')自分', ')で、自分'))
}
// エンハンスをした(ロイヤル)
export function seasonEnhance(state, team) {
  const s = state.season?.[team]
  if (!s || !s.classes.includes('ロイヤル')) return false
  royalTrigger(state, team, 'エンハンス')
  return true
}
// ネメシス: アーティファクト、または人形が場に出るたび、自分の場のフォロワーすべてのクリティカルレート+4%・速度+2%(5段階)
function nemesisTrigger(state, team, why) {
  const s = state.season?.[team]
  if (!s || !s.classes.includes('ネメシス')) return false
  if (!up(s.a, 'nemesis')) return false
  say(state, team, 'ネメシス', `(${why})で、自分の場のフォロワーすべてのクリティカルレートが${4 * s.a.nemesis}%、速度が${2 * s.a.nemesis}%アップしている`)
  return true
}
export const seasonArtifact = (state, team, name) => nemesisTrigger(state, team, `アーティファクトの${name}が場に出た`)
// ビショップ: 自分のユニットが回復するか、アミュレットのカウントダウンが進むたび、防御力+5%(最大20%)・耐性値+2(最大10)
function bishopTrigger(state, team, why) {
  const s = state.season?.[team]
  if (!s || !s.classes.includes('ビショップ')) return false
  if (!up(s.a, 'bishop')) return false
  say(state, team, 'ビショップ', `(${why})で、自分の場のフォロワーすべての防御力が${5 * Math.min(4, s.a.bishop)}%、耐性値が${2 * Math.min(5, s.a.bishop)}アップしている`)
  return true
}
export const seasonCountdown = (state, team) => bishopTrigger(state, team, 'アミュレットのカウントダウンが進んだ')

// 戻り値は「ステータスが変わった(recalc が要る)か」。いままでの補正の動きは、そのまま残して先に行う
export function seasonBoost(state, team, rng) {
  seasonBoostOld(state, team, rng)
  const s = state.season?.[team]
  if (!s || !s.classes.includes('ウィッチ') || !up(s.a, 'witch', 3)) return false // 追加した補正【魔力加速の理】: 速度+5%(最大15%)
  say(state, team, 'ウィッチ', `(スペルブースト)で、自分の場のユニットすべての速度が5%アップした(${5 * s.a.witch}%)`)
  return true
}
export function seasonMpMax(state, team, before, after, awakenMp) {
  let changed = seasonMpMaxOld(state, team, before, after, awakenMp)
  const s = state.season?.[team]
  if (s && s.classes.includes('ドラゴン') && after > before) { // 追加した補正【覚醒の逆鱗】: 最大MPが+1されるたび、攻撃力+8%・防御力+5%(5段階)
    let up2 = false
    for (let k = before; k < after; k++) up2 = up(s.a, 'dragon') || up2
    if (up2) { say(state, team, 'ドラゴン', `(最大MP+1)で、自分の場のユニットすべての攻撃力が${8 * s.a.dragon}%、防御力が${5 * s.a.dragon}%アップしている`); changed = true }
  }
  return changed
}
export function seasonDestroyed(state, u) {
  let changed = seasonDestroyedOld(state, u)
  const s = state.season?.[u.team]
  if (s && s.classes.includes('ナイトメア') && up(s.a, 'nightmare')) { // 追加した補正【黄昏の契約】: ドレインを付与し、与えるダメージ+3%(最大15%)
    for (const x of fieldOf(state, u.team)) if (x.uid !== u.uid) { x.keywords = x.keywords || []; if (!x.keywords.includes('drain')) x.keywords.push('drain') }
    say(state, u.team, 'ナイトメア', `(${u.name}が破壊された)で、自分の場のフォロワーすべてが【ドレイン】を得て、与えるダメージが${3 * s.a.nightmare}%アップしている`)
    changed = true
  }
  return changed
}
export function seasonHealed(state, u) {
  seasonHealedOld(state, u)
  if (!u || u.isAmulet) return false
  return bishopTrigger(state, u.team, `${u.name}が回復した`)
}

// ───────── 追加した補正②(11/29)。前の補正は、そのまま残して、すべて重ねて働く ─────────
// 体力アップ(1回だけ): ネメシス=召喚物フィールドのユニット+15% / ニュートラル=ニュートラルクラス+11%。最大体力と現在体力を同じだけ増やす
function hpUp(state, u) {
  const s = state.season?.[u.team]
  if (!s || u.isAmulet || !u.alive || u.sHpUp) return
  let pct = 0
  if (s.classes.includes('ネメシス') && u.field === 'summon') pct += 15
  if (s.classes.includes('ニュートラル') && u.class === 'ニュートラル') pct += 11
  if (!pct) return
  u.sHpUp = pct
  const add = Math.round(u.maxHp * pct / 100)
  u.maxHp += add; u.hp += add
}
export function seasonInit(state) { for (const u of state.units) hpUp(state, u); for (const t of ['A', 'B']) if (state.season[t].classes.length) state.log.push(`シーズン補正②が働いている(${t === 'A' ? '自分' : '相手'}側)`) }
// ネメシス: 召喚物フィールドの上限
export const seasonSummonMax = (state, team, base) => base + (state.season?.[team]?.classes.includes('ネメシス') ? 2 : 0)
// エルフ: 妖精はドレインを持つ。ターン終了時に、進化できるフェアリーすべてを返す(進化は engine が行う)
export const seasonDrain = (state, u) => !!state.season?.[u.team]?.classes.includes('エルフ') && isFairy(u) && !u.isAmulet
export function seasonFairies(state, team) {
  if (!state.season?.[team]?.classes.includes('エルフ')) return []
  return state.units.filter((u) => u.alive && u.team === team && !u.isAmulet && isFairy(u) && u.evolvable && !u.evolved)
}
// ウィッチ: 魔力に変換する効率(70% → +13ポイント = 83%)
export const seasonConv = (state, u, base) => (state.season?.[u.team]?.classes.includes('ウィッチ') ? base + 0.13 : base)
// スキルで攻撃したあとの追加(ロイヤル・ウィッチ・ビショップ)。ステータスが変わったら true
export function seasonSkillHit(state, actor, target, skill, extraDamage) {
  const s = state.season?.[actor.team]
  if (!s || !s.classes.length || actor.isAmulet) return false
  let changed = false
  if (s.classes.includes('ロイヤル')) { // 【軍律の一閃】: 次回の物理ダメージ+11%・クリティカルレート+95%・ダメージ+60%。1ターン(次の自分のターンの終わりまで)
    actor.buffs = actor.buffs.filter((b) => b.season !== 'royalSkill')
    for (const b of [{ stat: 'physUp', flat: 11 }, { stat: 'critRate', flat: 95 }, { stat: 'critDmg', flat: 60 }]) actor.buffs.push({ ...b, pct: 0, turns: 2, season: 'royalSkill' })
    changed = true
    say(state, actor.team, 'ロイヤル', `(追加②)で、${actor.name}の次の物理ダメージが11%、クリティカルレート・ダメージが95%/60%アップした`)
  }
  if (s.classes.includes('ウィッチ') && skill.type === 'magic' && skill.stat === 'mag' && target.alive && !target.isAmulet) { // 暴発魔法ダメージ: 相手の耐性値-10%(1ターン)
    target.buffs = target.buffs.filter((b) => b.season !== 'witchBurst')
    target.buffs.push({ stat: 'dmgResist', pct: -10, flat: 0, turns: 1, season: 'witchBurst' })
    changed = true
    say(state, actor.team, 'ウィッチ', `(追加②)で、暴発魔法ダメージにより${target.name}の耐性値が10%ダウンした(1ターン)`)
  }
  return changed
}
// ビショップ: 装破ダメージ = 防御力の75%(防御・アーマー・耐性を無視)。値を返す(0なら無し)
export function seasonPierce(state, actor, target) {
  const s = state.season?.[actor.team]
  if (!s || !s.classes.includes('ビショップ') || actor.isAmulet || !target.alive || target.isAmulet || target.barrier > 0) return 0
  return Math.floor(actor.def * 0.75)
}
// ナイトメア: ナイトメアクラスのユニットが与えたダメージは、48%で、相手の最大体力をダメージの25%分、直接減らす
export function seasonNightmareHit(state, source, target, amount) {
  const s = state.season?.[source.team]
  if (!s || !s.classes.includes('ナイトメア') || source.class !== 'ナイトメア' || !target.alive || target.isAmulet || amount <= 0) return false
  if (rngFn() >= 0.48) return false
  const cut = Math.min(Math.floor(amount * 0.25), target.maxHp - 1)
  if (cut <= 0) return false
  target.maxHp -= cut
  if (target.hp > target.maxHp) { target.hp = target.maxHp }
  target.hpDown = target.hpDown || 'effect'
  say(state, source.team, 'ナイトメア', `(追加②)で、${target.name}の最大体力が${cut}減った`)
  return true
}
// ドラゴン: MPの最大値が上がったとき、75%で、さらに最大値+1(上限10)。増えたあとの最大値を返す
export function seasonMpExtra(state, team, before, after, cap) {
  const s = state.season?.[team]
  if (!s || !s.classes.includes('ドラゴン') || after <= before || after >= cap) return after
  if (rngFn() >= 0.75) return after
  state.mpMax[team] = after + 1
  say(state, team, 'ドラゴン', `(追加②)で、MP最大値がさらに1上がった(${after + 1})`)
  return after + 1
}
