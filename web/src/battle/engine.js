import { applyRelics } from './relicRules.js'
import { ABILITY_DETAILS } from '../abilityDetails.js'
import { growStats, skillRate } from '../growth.js'
import { SEASON_BONUS, newSeason, seasonMods, seasonComboUp, seasonComboReset, seasonEnter, seasonEnhance, setSeasonRng, seasonInit, seasonSummonMax, seasonDrain, seasonFairies, seasonConv, seasonSkillHit, seasonPierce, seasonNightmareHit, seasonMpExtra, seasonBoost, seasonMpMax, seasonGrave, seasonDestroyed, seasonHealed, seasonCountdown, seasonArtifact } from './season.js'
// 実装されているキャラの一覧(ローテーション別の「ランダムに配置」で使う)。画面は characters/index.js、サーバーは registry.js が、読み込んだあとに渡す
let CHAR_POOL = []
export function setCharPool(list) { CHAR_POOL = Array.isArray(list) ? list : [] }
import ghostToken from './characters/nightmare/tokens/nightmare_token_02.js' // テスト戦の「ゴースト無限湧き」用
import EARTH_SHARD from './amulet/witch/1/witch_amulet_01.js' // 土の印がないときに召喚される「大地の魔片」
// Feel Battle - バトルの処理(段階4: アーマー・墓場・召喚物・アミュレット・遺物 を追加。段階3までの進化・EP・信仰値・カウントダウン・クレスト・連携・奥義・アクセラレートを含む)
// 画面やFirebaseには依存しません。「状態 + 行動 → 新しい状態」の形で作ってあります。

// 試験的な要素(旧い動きは消していない。false にすると、旧い動きに戻る)
//  dashNoAv: 【疾走】にラウンド開始時の行動順100%アップがない(新しい説明) / false なら、旧い「行動順100%アップ」あり
//  superEvolve: 超進化(SEP2つ・7ラウンド目から) / extraMp: エクストラMP(1回押すとMP+1。6ラウンド目に1回だけ再使用できる)
export const EXPERIMENTAL = { dashNoAv: true, superEvolve: true, extraMp: true }
const SUPER_ROUND = 7 // 超進化できるラウンド(7ラウンド目から)
const SEP_GRANT = 2 // バトル開始時に持っているSEPの数
const SUPER_BONUS = 300 // 超進化で増える攻撃力・体力
const SUPER_SPLASH = 100 // 超進化したフォロワーが、攻撃して相手のフォロワーを破壊したとき、相手のキャラクターに割りふるダメージ
const EXTRA_MP_RESET_ROUND = 6 // 使用済みなら、このラウンドの開始時に、エクストラMPをもう一度使える
const AV_BASE = 10000 // 初期行動値 = 10000 ÷ 速度
const ROUND_AV = 100 // 行動値が100進むごとに1ラウンド
const EPS = 1e-9
const COMBO_RESET_K = 150 // コンボリセットの行動値 Tr = K × N (N = 【コンボ_◯】を持つ味方の数)
const MP_CAP = 10 // MPの最大値の上限
const AWAKEN_MP = 7 // 【覚醒】: 自分のMP最大値がこれ以上のとき(数字を変えるときは、ここだけ直す)
const EP_MAX = 2 // EPの最大ストック
const EP_GRANT_ROUND = 5 // このラウンドから進化できる(進化可能ラウンド)。EPは、バトル開始時に持っている
const EP_GRANT = 2 // バトル開始時に持っているEPの数
const CREST_MAX = 5 // クレストを置ける数
const ULTIMATE_GAUGE = 10 // 奥義ゲージがこの値以上のとき【奥義】が働く
const LIBERATION_GAUGE = 15 // 奥義ゲージがこの値以上のとき【解放奥義】が働く
const MAX_ACTIONS_PER_TURN = 30 // 1ターンに使える特性・進化の回数の安全上限
const FATE_AV = 3000 // 死神ユニットの初期行動値
const MAX_TURNS = 1500 // これを超えたら引き分け(膠着対策)
const MAGIC_CONVERSION = 0.7 // 魔力参照の攻撃は、攻撃力の70%を魔力に変換する
const FINISHER_RATE = 0.15 // 必殺: 相手の最大HPの15%
const STATS = ['atk', 'mag', 'def', 'spd', 'critRate', 'critDmg', 'dmgResist', 'dmgUp', 'physUp'] // dmgUp = 与ダメージ(%。+15なら、与えるダメージが1.15倍。効果だけで増える)

// 画面表示用: キーワード能力の名前と説明
// ---------- クラス特性 ----------
// チーム編成を、すべてそのクラスのキャラクターにそろえたときに働く常時特性(ニュートラルを混ぜると、働かない)
export const CLASS_TRAITS = {
  'エルフ': { name: 'コンボリセットの初期行動値+20%', desc: 'コンボリセットの初期行動値+20%' },
  'ロイヤル': { name: '場すべてのスキルダメージ+20%', desc: '自分の場すべてのスキルダメージ+20%' },
  'ウィッチ': { name: 'スペルブースト・土の印の蓄積効率+25%', desc: 'スペルブースト・土の印の蓄積効率+25%' },
  'ドラゴン': { name: 'ラウンド1の最大MP増加量+1', desc: 'ラウンド1の最大MP増加量+1' },
  'ナイトメア': { name: '「死者」のダメージ+29%', desc: '「死者」のキャラクターのダメージ+29%' },
  'ビショップ': { name: '場すべての防御力+18%', desc: '自分の場すべての防御力+18%' },
  'ネメシス': { name: '「人形」の体力+15%・速度+3%', desc: '「人形」キャラクターの体力+15%、速度+3%' },
  'ニュートラル': { name: '物理耐性+15%', desc: '物理耐性+15%' },
}
// 編成(キャラの定義の一覧。アミュレットは数えない)が、すべて同じクラスなら、そのクラスを返す。そろっていなければ null
export function classTraitOf(defs) {
  const mains = (defs || []).filter((d) => d && !d.amulet)
  if (!mains.length) return null
  const cls = mains[0].class
  return CLASS_TRAITS[cls] && mains.every((d) => d.class === cls) ? cls : null
}
const hasTypeName = (u, name) => String(u.type || '').split('/').includes(name)

export const KEYWORDS = {
  guard: { label: '守護', desc: '相手の場のフォロワーは守護を持つフォロワー以外を攻撃できない' },
  stealth: { label: '潜伏', desc: '相手の能力で選ばれず、相手のフォロワーから攻撃されない。攻撃するか能力によってダメージを与えたとき、潜伏を失う' },
  aura: { label: 'オーラ', desc: '相手の能力で選ばれない' },
  abilityLure: { label: '能力の的', desc: '【常時】相手は能力でこれしか選べない' }, // 相手の単体指定の能力(選ぶ・ランダム1体)は、これがいれば、これしか選べない(複数いれば、そのなかから)
  intimidate: { label: '威圧', desc: '相手のフォロワーから攻撃されない' },
  rush: { label: '突進', desc: '場に出たターンでも召喚物を攻撃できる' },
  dash: { label: '疾走', desc: EXPERIMENTAL.dashNoAv ? '場に出たターンでもフォロワーを攻撃できる' : '場に出たターンでもフォロワーを攻撃できる。ラウンド開始時に行動順100%アップ' },
  finisher: { label: '必殺', desc: '攻撃によって相手の召喚物にダメージを与えたとき、残り体力に関係なく破壊する' },
  drain: { label: 'ドレイン', desc: 'スキルで与えたダメージと同じだけ自身を回復' },
  noDamage: { label: 'ダメージ0', desc: '受けるダメージを0にする(HPは減らない)' },
  noHeavy: { label: '100以上のダメージ0', desc: '受ける100以上のダメージを0にする(HPは減らない)' },
  barrier: { label: 'バリア', desc: '受けるダメージを0にする。その後バリアを失う' },
  noAttackChar: { label: 'キャラクターを攻撃できない', desc: 'スキルでキャラクターを攻撃できない(召喚物だけを攻撃できる)' },
  noAttackFollower: { label: 'フォロワーを攻撃できない', desc: 'スキルでフォロワー(キャラ・召喚物)を攻撃できない(攻撃できる相手がいないので、スキルを発動できない)' },
  silence: { label: 'スキル発動不可', desc: 'スキルを発動できない' },
  evidence: { label: '証拠', desc: '証拠を持つアミュレットをアクトすることで、最も近い味方1体の行動順が10%アップする。自分の場の証拠の数は合算され、これは相手の能力で選ばれない' },
  noAbilityDestroy: { label: '能力で破壊できない', desc: '能力(スペル・ほかのユニットの効果)で破壊されない。ダメージで倒れることはある' },
  earthSign: { label: '土の印', desc: '自分の場の土の印の数は合算される。土の印は土の秘術によって消費される。これは能力で破壊できず、相手の能力で選ばれない' },
}
for (const k of Object.values(KEYWORDS)) { // 説明の文は、能力詳細を正とする(疾走は、試験的フラグが切れているときだけ旧文)
  const d = ABILITY_DETAILS.find(([n]) => n === k.label)
  if (d && (k.label !== '疾走' || EXPERIMENTAL.dashNoAv)) k.desc = d[1]
}
// 能力名を【】でかこむ。『ファンファーレ【コンボ_3】』のように中に【】があるときは、【ファンファーレ】【コンボ_3】と分けて並べる
// エンハンスは『【エンハンス_N】MPNを消費すると、』が説明の頭に入っている。表示ではタイトル【エンハンス_N】+中身だけにする
// 能力の見出し(【常時】【ファンファーレ】など)。カードに【常時】と書いてあるものは、中身の発動条件(trigger)が何であっても【常時】と出す(勝手に別の名前にしない)
const STOCK_LABELS = ['常時', 'アクティブ', 'ファンファーレ', '進化時', 'ラストワード', '攻撃時', '交戦時']
export const passiveLabel = (p) => p.tag ?? (STOCK_LABELS.includes(p.name) ? p.name : undefined) ?? TRIGGER_LABELS[p.trigger] ?? p.trigger
export const isEnhance = (t) => /^enhance(_\d+)?$/.test(t?.id || '') // id は 'enhance'、または 'enhance_7' のように、複数のエンハンスを区別したもの
// 【アクティブ】は、カードに書いた説明のまま「【アクティブ】説明」と出す(「特性 MP2」には書き換えない)
export const isActiveTrait = (t) => t?.name === 'アクティブ' || t?.name === '融合'
export const activeText = (t) => `【${t.name}】${String(t.desc ?? '').replace(`【${t.name}】`, '')}`
export const enhanceBody = (t) => (t.desc || '').replace(/^【エンハンス_?\d*】/, '').replace(/^MP\d+を消費すると、?/, '')
export const bracket = (name) => { const m = /^(.+?)【(.+)】$/.exec(name); return m ? `【${m[1]}】【${m[2]}】` : `【${name}】` }

export const TRIGGER_LABELS = {
  fanfare: 'ファンファーレ', constant: '常時', active: 'アクティブ', lastWord: 'ラストワード',
  onAttack: '攻撃時', onEngage: '交戦時', combo: 'コンボ', onEvolve: '進化時', onSuperEvolve: '超進化時', onEvolved: '進化したとき', turnEnd: 'ターン終了時', onLeave: '場を離れる場合', onEnter: '場に出たとき', enemyTurnEnd: '相手のターン終了時',
  support: '支援', directSummon: '直接召喚されたとき', roundStart: 'ラウンド開始時', allyDeath: '味方が戦闘不能になったとき', allyVanish: '味方が消滅したとき', allyTrait: '味方が特性を発動したとき', allyMode: '味方が【モード】を選んだとき', faithRule: '信仰に効果が足されたとき', allyEnter: '味方が場に出たとき', allyAttack: '味方が攻撃するとき', onFuse: '融合したとき', onSurvive: 'ダメージを受けて破壊されなかったとき', allyDamaged: '味方がダメージを受けたとき', allySurvive: '味方がダメージを受けて破壊されなかったとき', allyTurnStart: '味方のターン開始時', turnStart: '自分のターン開始時', allyTurnEnd: '味方のターン終了時', link: '連携', onBoost: 'スペルブースト時', allyHeal: '味方が回復したとき', allyAmuletAct: '味方がアミュレットをアクトしたとき', enemyHpDown: '相手のフォロワーのHPが場で減らされたとき',
}

// ---------- 遺物(頭・胴・脚・靴のセットを装備したキャラに、セット効果がつく) ----------
// pct = 元のステータスに対する+%、flat = そのまま足す値(少女の物語は%ではなく、耐性値+10)
// rotation: その遺物が属するローテーション(フォルダ名と同じ 'basic' / 1 / 2…)。対戦の形式ごとに使える範囲は battle/rotations.js の FORMATS
export const RELICS = {
  'ピエロの祝福': { rotation: 'basic', desc: '攻撃力 +12%', mods: [{ stat: 'atk', pct: 12 }] },
  '鬼の形相': { rotation: 'basic', desc: 'HP +21%', mods: [{ stat: 'hp', pct: 21 }] },
  '月と太陽の印字': { rotation: 'basic', desc: '魔力 +13%', mods: [{ stat: 'mag', pct: 13 }] },
  '紅血の証': { rotation: 'basic', desc: '防御力 +29%', mods: [{ stat: 'def', pct: 29 }] },
  '少女の物語': { rotation: 'basic', desc: '耐性値 +10', mods: [{ stat: 'dmgResist', flat: 10 }] },
}

// ---------- ユニットの作成 ----------

// アクセラレート: キャラ本体とは別の速度をもつ特性(行動バーに本体とは別の枠として並ぶ)
function makeAccel(a) {
  const av = AV_BASE / a.speed
  return { ...JSON.parse(JSON.stringify(a)), id: a.id || 'accelerate', speed: a.speed, baseAV: av, curAV: av }
}

// クラス特性を、キャラ(召喚されたものも)に反映する。体力は、ここで増やす(ネメシス: 「人形」の体力+15%)
function applyClassTrait(u, trait) {
  u.ct = trait || null
  if (trait === 'ネメシス' && hasTypeName(u, '人形') && !u.isAmulet) {
    const up = Math.round(u.maxHp * 0.15)
    u.maxHp += up; u.baseMaxHp += up; u.hp += up
  }
}
// 蓄積効率+25%(ウィッチ): 増えるぶんに25%を足す。端数は、次に持ち越す
function witchBonus(state, team, kind, n) {
  if (state.classTrait?.[team] !== 'ウィッチ' || !(n > 0)) return 0
  const c = state.ctCarry[team]
  c[kind] += n * 0.25
  const extra = Math.floor(c[kind] + 1e-9)
  c[kind] -= extra
  return extra
}

// 説明文(desc)に「フォロワー」を含む能力の効果には followers: true を付ける(対象が、キャラクター + 召喚物になる)。何度呼んでも同じ
const followerDone = new WeakSet()
function markFollowers(o) {
  if (!o || typeof o !== 'object' || followerDone.has(o)) return
  followerDone.add(o)
  if (Array.isArray(o)) { o.forEach(markFollowers); return }
  if (typeof o.desc === 'string' && o.desc.includes('フォロワー') && Array.isArray(o.effects)) o.effects.forEach((e) => { if (e && typeof e === 'object' && e.followers === undefined) e.followers = true })
  for (const k of Object.keys(o)) if (k !== 'effects' || !Array.isArray(o.effects)) markFollowers(o[k])
}
// 行動レート: 行動値が同じ・基礎速度も同じユニットのうち、どちらが先に行動するかの値(大きいほうが先。基準100%)
//  減少HP: 最大HPから10%減るごとに+10% / 高ステータス: 攻撃力と防御力の高いほうが100ごとに-3% /
//  編成配置: 編成の左から +10・8・5・3% / 入場順: 場に出た順(いまの味方の中で)に +10・8・5・3% / 行動後: ターンが終わるたびに-15%(重なる)
const RATE_ORDER_BONUS = [10, 8, 5, 3]
export function actionRate(state, u) {
  let r = 100
  const lost = u.maxHp > 0 ? Math.max(0, 1 - Math.max(0, u.hp) / u.maxHp) : 0
  r += Math.floor(lost * 10 + 1e-9) * 10
  r -= Math.floor(Math.max(u.atk, u.def) / 100) * 3
  if (u.formIdx != null) r += RATE_ORDER_BONUS[u.formIdx] ?? 0
  r += RATE_ORDER_BONUS[state.units.filter((x) => x.alive && x.team === u.team).indexOf(u)] ?? 0
  r -= (u.acts || 0) * 15
  return r
}

// 能力の説明に書いてあるダメージの数字(「450物理ダメージ」「攻撃力100%分の物理ダメージ」)を、スキルレベルの倍率に合わせて書き換える(倍率1のときは、そのまま)
export const DMG_NUM_RE = /(\d+(?:\.\d+)?)(%分の|の)?((?:物理|魔法|確定)ダメージ)/g
export const scaleDamageDesc = (desc, rate) => (!rate || rate >= 1 || typeof desc !== 'string' ? desc : desc.replace(DMG_NUM_RE, (m, n, mid, tail) => `${Math.round(Number(n) * rate * 100) / 100}${mid || ''}${tail}`))
function scaleAbilityDescs(list, rate) {
  if (!rate || rate >= 1) return list
  for (const x of list) if (x && typeof x.desc === 'string') x.desc = scaleDamageDesc(x.desc, rate)
  return list
}
function makeUnit(def, team, index, field = 'main', uid = null) {
  markFollowers(def)
  const s = { ...def.stats }
  const gr = def.growth // 育成(Lv・昇進・スキルLv): カードの数字は Lv50・昇進5段階目 の値。それより下なら、割合で弱くなる(growth.js)
  if (gr) Object.assign(s, growStats(s, gr))
  const base = {
    atk: s.atk, mag: s.mag ?? 0, def: s.def, spd: s.spd,
    critRate: s.critRate ?? 5, critDmg: s.critDmg ?? 50, dmgResist: s.dmgResist ?? 0, dmgUp: 0,
    physUp: 0, magUp: 0, healUp: 0, effHit: 0, // 遺物(部位つき)のメイン・サブステータス。効果効率は、いまのバトルに効果の命中判定がないので、数字だけ持つ
  }
  // 遺物のセット効果(def.relic に遺物の名前を書く)を、元のステータスに反映する
  const relic = def.relic ? RELICS[def.relic] : null
  if (def.relic && !relic) throw new Error(`知らない遺物です: ${def.relic}`)
  for (const m of relic ? relic.mods : []) {
    const cur = m.stat === 'hp' ? s.hp : base[m.stat]
    const next = Math.round(cur * (1 + (m.pct || 0) / 100) + (m.flat || 0))
    if (m.stat === 'hp') s.hp = next
    else base[m.stat] = next
  }
  // 部位つきの遺物(def.relicPieces: relicRules.js の遺物の配列)のメイン・サブステータスを反映する
  if (def.relicPieces?.length) {
    const r = applyRelics({ ...base, hp: s.hp }, def.relicPieces)
    s.hp = r.hp
    Object.assign(base, { atk: r.atk, def: r.def, spd: r.spd, dmgResist: r.dmgResist, critRate: r.critRate, critDmg: r.critDmg, physUp: r.physUp, magUp: r.magUp, healUp: r.healUp, effHit: r.effHit })
  }
  const passives = def.passives || []
  const rawKw = passives.filter((p) => typeof p === 'string')
  const keywords = rawKw.map((k) => (/^stealth_\d+$/.test(k) ? 'stealth' : k)) // 'stealth_3' = 【潜伏_3】(3ターンごとに潜伏が戻る)
  const stealthEvery = Number(rawKw.map((k) => /^stealth_(\d+)$/.exec(k)).find(Boolean)?.[1]) || null
  const clone = (x) => JSON.parse(JSON.stringify(x))
  return {
    flag: !!def.flag || passives.some(isFlagPassive), // 緑旗: 【常時】【攻撃時】【交戦時】の能力を持つ(def.flag: true でも付く)
    ct: null, // ct: このキャラのチームで働いているクラス特性(クラス名。働いていなければ null)
    uid: uid || `${team}${index}`, defId: def.id, rarity: def.rarity || null, name: def.name, class: def.class, type: def.type || null, unitType: def.amulet ? 'アミュレット' : 'キャラクター', token: def.token === true, team, relic: def.relic || null, // type: キャラのタイプ(妖精など)
    formIdx: field === 'main' ? index : null, // 編成の左から何番目か(行動レート用)
    field, // 'main' = 場のキャラ / 'summon' = 召喚物フィールドの召喚物・アミュレット
    isAmulet: field === 'summon' && !!def.amulet, // アミュレット: スキル攻撃はできず、相手のスキル攻撃の対象にもならない
    maxHp: s.hp, baseMaxHp: s.hp, hp: s.hp, armor: 0, armorRate: 1,
    base, ...base,
    baseAV: AV_BASE / base.spd, curAV: AV_BASE / base.spd,
    skill: gr && def.skill?.mult != null ? { ...def.skill, mult: def.skill.mult * skillRate(gr.skillLv) } : { ...def.skill },
    abilityRate: gr ? skillRate(gr.skillLv) : 1, // 能力のダメージ数値の倍率(スキルと同じ上がり方。スキルLv1で70%、Lv10で100%)
    keywords,
    passiveObjs: scaleAbilityDescs(clone(passives.filter((p) => typeof p === 'object')), gr && skillRate(gr.skillLv)),
    traits: scaleAbilityDescs(clone(def.traits || []), gr && skillRate(gr.skillLv)),
    stealth: keywords.includes('stealth'), stealthEvery, stealthTimer: null,
    barrier: keywords.includes('barrier') ? 1 : 0,
    evolvable: !(field === 'summon' && def.amulet) && def.evolvable !== false, evolved: false, charDef: def, // 召喚物も進化できる(アミュレットだけ進化しない)。def: 「自分と同じキャラを召喚」のために元の定義を持つ
    accel: def.accelerate ? makeAccel(def.accelerate) : null,
    countdown: def.countdown ?? null,
    comboCount: 0, boost: 0, earthCount: 0, evidenceCount: keywords.includes('evidence') ? (def.evidence ?? 1) : 0, // evidenceCount: 【証拠】アミュレットが持つ証拠の数(最初は1)
     // earthCount: 【土の印】アミュレットに溜まっている土の印の数
    buffs: [], usedTraits: [],
    hasActed: false, alive: true, deathHandled: false, killedBy: null,
  }
}

export const MAX_SPELL_SLOTS = 3 // スペルセットで有効化できる回数(環境を見て変更する予定)

function makeSpell(def, i) {
  markFollowers(def)
  const sp = { slot: `sp${i}`, id: def.id, name: def.name, cost: def.cost ?? 0, baseDesc: def.desc ?? '', desc: def.desc ?? '', baseEffects: def.effects, effects: def.effects, log: def.log, onBoost: def.onBoost || null, enhance: def.enhance || null, x: def.onBoost?.startX ?? 1, used: false }
  refreshSpell(sp)
  return sp
}
// ---------- アーティファクト ----------
// 手持ちに抱えるリソース(スペルと同じく、opts.artifacts = { A: [定義...], B: [...] })。単体では場に出ない特殊なユニット群。
//  ・【融合】: 手持ちのアーティファクトに、手持ちの別のアーティファクト(素材にするもの)を融合させると、上位のアーティファクトに変身する。素材専用のカードはない。素材にしたアーティファクトは手持ちから無くなる
//     変身先は、アーティファクト定義の fusions に書く。上から順に調べて、最初に合ったものになる:
//       fusions: [{ when: { costMin, costMax, kindsMin, kindsMax, countMin, countMax, ids: [素材にするアーティファクトのid(すべて含む)] }, into: アーティファクト定義 }]
//       ・ベース = このアーティファクト自身(変身後は、変身先の fusions が次の段階になる)
//       ・cost = 素材にしたアーティファクトの合計コスト / kinds = 素材の種類数(idの種類) / count = 素材の枚数
//  ・【場に出す】: 好きな段階で、MPを払って場に出せる(召喚物として、ユニットになる)。出したら手持ちから無くなる
//  ・noField: true のアーティファクトは、場に出せない(「フィールドに存在できない」)
//  ・fuse.accept: { type, amulet, ids } = 融合できる素材の種類(アーティファクトの type / amulet が合うものだけ)
//  どちらも、スペルと同じく、キャラの行動(スキル・特性)は消費しない
export const MAX_HAND = 9 // 手持ち(アーティファクトの手持ちは、最大9つ)
export const MAX_FUSE_MATERIALS = 3 // 1回の融合に使える素材の最大数(アーティファクトの fuse.max で変えられる)
function makeArtifact(def, i) {
  markFollowers(def)
  return { slot: `af${i}`, id: def.id, name: def.name, cost: def.cost ?? 0, desc: def.desc ?? '', type: def.type ?? null, amulet: !!def.amulet, noField: !!def.noField, def }
}
// 素材の組み合わせに合う変身先(なければ null)
export function fusionFor(art, mats, catalog = []) {
  const fuse = art.def.fuse || {}
  if (fuse.accept && !mats.every((m) => (fuse.accept.type == null || m.type === fuse.accept.type) && (fuse.accept.amulet == null || (fuse.accept.amulet ? m.amulet : (!m.amulet || m.noField))) && (!fuse.accept.ids || fuse.accept.ids.includes(m.id)))) return null // 融合できる素材の種類(例: タイプ「アーティファクト」のアミュレット)
  const max = fuse.max ?? MAX_FUSE_MATERIALS
  if (!mats.length || mats.length > max) return null
  const cost = mats.reduce((a, m) => a + m.cost, 0)
  const kinds = new Set(mats.map((m) => m.id)).size
  const n = mats.length
  const ok = (w) => (w.costMin == null || cost >= w.costMin) && (w.costMax == null || cost <= w.costMax) && (w.kindsMin == null || kinds >= w.kindsMin) && (w.kindsMax == null || kinds <= w.kindsMax) &&
    (w.countMin == null || n >= w.countMin) && (w.countMax == null || n <= w.countMax) && (!w.ids || w.ids.every((id) => mats.some((m) => m.id === id)))
  const hit = (art.def.fusions || []).find((f) => ok(f.when || {}))
  if (!hit) return null
  return typeof hit.into === 'string' ? (catalog.find((c) => c.id === hit.into || c.name === hit.into) || null) : hit.into // into は、定義そのもの / 変身先のidか名前(まだ無いカードは、できあがるまで融合できない)
}
// 融合の素材: amulet:true =「アミュレット」/ amulet:false =「ユニット」。場に出せないアミュレット(コアなど)は、実質アミュレットではないので、どちらの素材にもなれる
function artifactActions(state, actor) {
  const team = actor.team
  const mp = state.mp[team]
  const out = []
  const full = summonsOf(state, actor).length >= seasonSummonMax(state, actor.team, SUMMON_MAX)
  for (const art of state.artifacts[team]) {
    const mats = state.artifacts[team].filter((x) => x !== art) // 素材にできるのは、手持ちの別のアーティファクト
    if (!art.def.noField && !full && mp >= art.cost) out.push({ type: 'playArtifact', artifact: art.slot })
    if (!(art.def.fusions || []).length || mp < (art.def.fuse?.cost ?? 0)) continue
    const max = Math.min(art.def.fuse?.max ?? MAX_FUSE_MATERIALS, mats.length)
    const walk = (start, pick) => { // 素材の組み合わせ(最大 fuse.max 枚まで。手持ちは最大9枚なので、数は少ない)
      if (pick.length && fusionFor(art, pick, state.artifactCatalog)) out.push({ type: 'fuse', artifact: art.slot, materials: pick.map((m) => m.slot) })
      if (pick.length >= max) return
      for (let k = start; k < mats.length; k++) walk(k + 1, [...pick, mats[k]])
    }
    walk(0, [])
  }
  return out
}
function doFuse(state, actor, action) {
  const team = actor.team
  const who = team === 'A' ? '自分' : '相手'
  const i = state.artifacts[team].findIndex((a) => a.slot === action.artifact)
  const art = state.artifacts[team][i]
  const mats = action.materials.map((sl) => state.artifacts[team].find((m) => m.slot === sl))
  const into = fusionFor(art, mats, state.artifactCatalog)
  state.mp[team] -= art.def.fuse?.cost ?? 0
  const next = makeArtifact(into, 0)
  next.slot = art.slot
  state.artifacts[team][i] = next
  state.artifacts[team] = state.artifacts[team].filter((m) => !action.materials.includes(m.slot)) // 素材にしたアーティファクトは、手持ちから無くなる
  state.log.push(`${who}は【${mats.map((m) => m.name).join('・')}】を融合して、アーティファクト【${art.name}】は【${next.name}】に変身した`)
  emit(state, 'fuse', { team, from: art.name, into: next.name, materials: mats.map((m) => m.name) })
}
function doPlayArtifact(state, actor, action, opts) {
  const team = actor.team
  const i = state.artifacts[team].findIndex((a) => a.slot === action.artifact)
  const art = state.artifacts[team][i]
  state.mp[team] -= art.cost
  state.artifacts[team].splice(i, 1)
  state.log.push(`${team === 'A' ? '自分' : '相手'}のアーティファクト【${art.name}】を場に出す(MP${art.cost})`)
  const u = summon(state, actor, art.def)
  if (u) { u.artifact = true; seasonArtifact(state, team, art.name) } // シーズン補正(ネメシス)
  recalc(state)
}

// ブーストで育つスペル(onBoost を持つもの): いまのXを、効果(addX × X を add に)と説明に反映する
function refreshSpell(sp) {
  if (!sp.onBoost || sp.onBoost.noX) return // noX: Xを持たない(コストだけが変わる)スペル
  sp.effects = sp.baseEffects.map((e) => (e.addX != null ? { ...e, add: e.addX * sp.x } : e))
  sp.desc = `${sp.baseDesc}(いま X=${sp.x})`
}
// スペルブースト(発動したスペル以外も、効果で): 手札(スペルセット)の、onBoost を持つスペルが育つ。Xが増え、必要MPも増える(増えるのは maxCostUps 回まで)
// スペル1つを n 回スペルブーストする(Xが増え、必要MPも増える。transform があれば、Xが条件に届いたとき別のスペルに変身する)
function growSpell(state, team, sp, n) {
  for (let k = 0; k < n; k++) {
    sp.x = Math.min(sp.onBoost.maxX ?? 99, sp.x + (sp.onBoost.x ?? 1)) // Xの増加は maxX(99)まで
    if ((sp.costUps || 0) < (sp.onBoost.maxCostUps ?? 9)) { sp.cost = Math.max(sp.onBoost.minCost ?? 0, sp.cost + (sp.onBoost.cost ?? 0)); sp.costUps = (sp.costUps || 0) + 1 } // MPが増えるのは maxCostUps(9)回まで
    const tf = sp.onBoost.transform // 例: { at: 5, into: スペル定義 }(「Xが5以上なら、これは〇〇に変身する」)
    if (tf && sp.x >= tf.at) {
      const i = state.spells[team].indexOf(sp)
      if (i >= 0) {
        const next = makeSpell(tf.into, i)
        next.slot = sp.slot
        next.used = sp.used
        state.spells[team][i] = next
        state.log.push(`スペル【${sp.name}】は【${next.name}】に変身した`)
        return next
      }
    }
  }
  refreshSpell(sp)
  return sp
}
function boostSpells(state, team, n, except = null) {
  if (n > 0 && seasonBoost(state, team, seasonRng)) recalc(state) // シーズン補正(ウィッチ)
  for (const sp of [...state.spells[team]]) {
    if (!sp.onBoost || sp === except) continue
    growSpell(state, team, sp, n)
  }
}

// キャラクターが、スペルブーストされた(boost の回数を数え、【スペルブースト時】のパッシブが働く)
function boostUnit(state, u, n) {
  u.boost = (u.boost || 0) + n
  // スペルブーストしたこと自体は、ログに出さない(例外は、指示があったものだけ)
  if (!(u.passiveObjs || []).some((p) => p.trigger === 'onBoost')) return
  for (let k = 0; k < n && !state.pending; k++) fire(state, 'onBoost', u, {})
}
// 場の【スペルブースト時】を持つキャラクター全員が、スペルブーストされる
function boostFieldUnits(state, team, n) {
  for (const u of state.units) {
    if (u.alive && u.field === 'main' && u.team === team && (u.passiveObjs || []).some((p) => p.trigger === 'onBoost')) boostUnit(state, u, n)
  }
}

// バトルを作る(teamA = プレイヤー側, teamB = 相手側。最大5体ずつ)
// コンボ: プレイヤー(チーム)に蓄積し、味方のアクションバーに並ぶ「コンボリセット」のターンで0に戻る
export function createBattle(teamADefs, teamBDefs, opts = {}) {
  // キャラは最大5体(アミュレットは別に数える。最大2つ)
  // 【支援】を持つキャラ(passives に trigger: 'support')は、場には出ず、支援フィールドに置かれる(キャラ5体・アミュレット2つとは別に、1体まで)
  const isSupport = (d) => (d.passives || []).some((p) => p && p.trigger === 'support')
  const mainCount = (defs) => defs.filter((d) => !d.amulet && !isSupport(d)).length
  const supCount = (defs) => defs.filter(isSupport).length
  if (supCount(teamADefs) > 1 || supCount(teamBDefs) > 1) throw new Error('支援フィールドに置けるキャラは、1体までです')
  if (teamADefs.length < 1 || mainCount(teamADefs) > 5 || teamADefs.length > 8 || teamBDefs.length < 1 || mainCount(teamBDefs) > 5 || teamBDefs.length > 8) {
    throw new Error('編成は、キャラ1〜5体(アミュレットは別に2つまで)にしてください')
  }
  // アミュレット(amulet: true)を編成に入れた場合は、バトル開始時から召喚物の場(アミュレット置き場)にいる。キャラは最低1体必要
  const build = (defs, team) => {
    const mains = defs.filter((d) => !d.amulet && !isSupport(d))
    if (mains.length < 1) throw new Error('キャラを1体以上編成してください(アミュレットだけでは戦えません)')
    let seq = 0
    return [
      ...mains.map((d, i) => makeUnit(d, team, i)),
      ...defs.filter((d) => d.amulet).map((d, i) => makeUnit(d, team, mains.length + i, 'summon', `${team}s${++seq}`)),
    ]
  }
  const units = [...build(teamADefs, 'A'), ...build(teamBDefs, 'B')]
  const classTrait = { A: classTraitOf(teamADefs), B: classTraitOf(teamBDefs) }
  for (const u of units) applyClassTrait(u, classTrait[u.team])
  const startSummons = { A: units.filter((u) => u.team === 'A' && u.field === 'summon').length, B: units.filter((u) => u.team === 'B' && u.field === 'summon').length }
  const state = {
    units, classTrait, season: { A: newSeason(teamADefs, opts.season?.A), B: newSeason(teamBDefs, opts.season?.B) }, ctCarry: { A: { boost: 0, earth: 0 }, B: { boost: 0, earth: 0 } }, totalAV: 0, round: 0, turns: 0, actionsThisTurn: 0,
    mp: { A: 0, B: 0 }, mpMax: { A: 0, B: 0 }, ep: { A: EP_GRANT, B: EP_GRANT }, sep: { A: SEP_GRANT, B: SEP_GRANT }, xmp: { A: { used: false, count: 0 }, B: { used: false, count: 0 } }, evoThisTurn: false,
    support: { A: teamADefs.filter(isSupport), B: teamBDefs.filter(isSupport) }, evolveCount: { A: 0, B: 0 }, // 支援フィールド(まだ場に出ていない【支援】のキャラの定義)と、このバトル中のフォロワーの進化回数
    faith: { A: 0, B: 0 }, boost: { A: 0, B: 0 }, earth: { A: 0, B: 0 }, evidence: { A: 0, B: 0 }, crests: { A: [], B: [] }, graveyard: { A: 0, B: 0 },
    link: { A: 0, B: 0 }, traitCount: { A: 0, B: 0 }, summonSeq: Math.max(startSummons.A, startSummons.B), pending: null,
    active: null, activeKind: null, winner: null, log: ['バトル開始!'],
    comboReset: { A: null, B: null }, comboCount: { A: 0, B: 0 },
    fate: { A: { kind: 'reaper', baseAV: FATE_AV, curAV: FATE_AV }, B: { kind: 'reaper', baseAV: FATE_AV, curAV: FATE_AV } }, // 死神ユニット(戦闘開始時に、プレイヤーごとに1つ。行動値3000。このターンを迎えるとそのプレイヤーは敗北)。勝利ユニットに変身すると、迎えたプレイヤーが勝利
    formations: { A: null, B: null }, // 【〇〇編成】(クレストで決まる。{ name, rotation })
    evolveReadyShown: { A: false, B: false }, // 「進化可能」の演出を、そのチームで出したか(各チーム1回。そのチームの最初のターンの頭に出す)
    keepTurn: { A: !!opts.keepTurn?.A, B: !!opts.keepTurn?.B }, // 設定「行動手段が無いとき自動でターンを終了」をオフにしたチーム(true なら、行動できなくても自動では終わらず、自分で終える)
    catalog: opts.catalog || [], // 全カードの定義(「ビショップ・アミュレットの中から召喚」など、所持に関係なく全カードから選ぶ能力の候補)
    pool: { A: opts.pool?.A || [], B: opts.pool?.B || [] }, // 所持キャラクター(「所持キャラから召喚する」能力の候補)
    // スペル(プレイヤー能力): opts.spells = { A: [スペル定義...], B: [...] }(同じスペルを何回入れてもよい。最大 MAX_SPELL_SLOTS 回分)
    // 自分のキャラのターン中に、枠1つにつき1回、MPを払って使える
    spells: { A: (opts.spells?.A || []).slice(0, MAX_SPELL_SLOTS).map(makeSpell), B: (opts.spells?.B || []).slice(0, MAX_SPELL_SLOTS).map(makeSpell) },
    artifactCatalog: opts.artifactCatalog || [], // 融合の変身先(idや名前で書かれたもの)を探す一覧
    // アーティファクト(opts.artifacts = { A: [定義...], B: [...] })
    artifacts: { A: (opts.artifacts?.A || []).slice(0, MAX_HAND).map(makeArtifact), B: (opts.artifacts?.B || []).slice(0, MAX_HAND).map(makeArtifact) },
    casting: null, lastAbility: null, abilitySeq: 0, means: '', // means = いま働いている攻撃手段の名前(スキル名・特性名など。画面の「○○の△△!」用)
    spellCostMods: { A: [], B: [] }, // スペルのコスト+◯(ラウンド終了時まで)
    entered: { A: {}, B: {} }, // このバトル中に場に出たユニットの数(チームごと・名前ごと。倒れても減らない。条件 enteredOthers で使う)
    events: [], rec: opts.record !== false, // events = 直近の行動で起きたことの記録(画面で1つずつ再生する用)
  }
  for (const u of state.units) if (u.field === 'main' && !u.isAmulet) noteEntered(state, u) // 最初から場にいるキャラも、「場に出た」に数える
  for (const u of state.units) if (u.field === 'main' && !u.isAmulet && u.charDef?.faith) placeCrest(state, u, u.charDef.faith) // 信仰: バトル開始時に、クレストエリアに置かれる(キャラが倒れても残る)
  seasonInit(state) // シーズン補正②: 体力アップ(ネメシス・ニュートラル)
  for (const t of ['A', 'B']) for (const cls of state.season[t].classes) state.log.push(`${t === 'A' ? '自分' : '相手'}側にシーズン補正【${SEASON_BONUS[cls].name}】が付与された`)
  startRound(state)
  recalc(state)
  return advance(state)
}

// このバトル中に場に出た数を数える(同じ名前ごと)
function noteEntered(state, u) {
  const m = ((state.entered ||= { A: {}, B: {} })[u.team] ||= {})
  m[u.name] = (m[u.name] || 0) + 1
  if (!u.isAmulet && u.charDef?.stats?.spd != null) ((state.enteredSpd ||= { A: [], B: [] })[u.team] ||= []).push(u.charDef.stats.spd) // このバトル中に場に出たユニットの、元の速度(【支援】の条件用)
}
// スペルのコストの増減(スペルのコストを+1する効果。state.spellCostMods = { A: [{ amount, round }], B: [...] }。そのラウンドの終わりまで)
export const spellCostOf = (state, team, sp) => Math.max(0, (sp.cost ?? 0) + (state.spellCostMods?.[team] || []).reduce((n, m) => n + m.amount, 0))
export const getUnit = (state, uid) => state.units.find((u) => u.uid === uid)
export const getActiveUnit = (state) => (state.active ? getUnit(state, state.active) : null)
const hasKw = (u, k) => u.keywords.includes(k)
// 「味方」「相手」は場のキャラのこと。召喚物は専用の指定(summons)で選ぶ
const alliesOf = (state, u) => state.units.filter((x) => x.alive && x.field === 'main' && x.team === u.team)
const enemiesOf = (state, u) => state.units.filter((x) => x.alive && x.field === 'main' && x.team !== u.team)
const allyFieldOf = (state, u) => state.units.filter((x) => x.alive && x.team === u.team)
// 能力の発動順: 左側のユニットから(state.units は左→右の並び)。ユニットのなかでも、キャラクター → アミュレットの順(安定ソート)
const inFireOrder = (list) => [...list].sort((a, b) => (a.isAmulet ? 1 : 0) - (b.isAmulet ? 1 : 0))
const summonsOf = (state, u) => state.units.filter((x) => x.alive && x.field === 'summon' && x.team === u.team)
const SUMMON_MAX = 5 // 召喚物フィールドは最大5体
// 相手のユニット = 場のキャラクター + 召喚物 + アミュレット(フォロワー = キャラクター + 召喚物。アミュレットは召喚物ではない)
const enemyUnitsOf = (state, u) => [...enemiesOf(state, u).filter(abilityTargetable), ...state.units.filter((x) => x.alive && x.field === 'summon' && x.team !== u.team && abilityTargetable(x) && !untargetable(x))]
const enemiesSummonsOf = (state, u) => state.units.filter((x) => x.alive && x.field === 'summon' && x.team !== u.team)
// 能力(スキル以外の効果・スペル)で破壊できないユニット: 土の印、または noAbilityDestroy を持つもの(ダメージで倒れるのは別)
// 超進化したフォロワーは、自分のターン中(自分のフォロワーのターン)、受けるダメージが0で、能力で破壊できない
const superGuard = (state, u) => !!u.superEvolved && !!state && state.active != null && getUnit(state, state.active)?.team === u.team
const abilityProof = (u, state) => hasKw(u, 'earthSign') || hasKw(u, 'noAbilityDestroy') || superGuard(state, u)
const untargetable = (u) => hasKw(u, 'earthSign') || hasKw(u, 'evidence') // 土の印・証拠は、相手の能力で選ばれない
// 相手の単体指定の能力の候補: 【能力の的】を持つものがいれば、それだけ(複数なら、そのなかから選べる)
const lureFilter = (list) => { const l = list.filter((u) => hasKw(u, 'abilityLure')); return l.length ? l : list }
const abilityTargetable = (u) => u.alive && !u.stealth && !hasKw(u, 'aura')
// 単体を選ぶ能力の候補: 相手の場のキャラ + 相手のアミュレット(アミュレットは、単体指定の能力で消滅させられる)
const enemyOneList = (state, u) => [
  ...enemiesOf(state, u).filter(abilityTargetable),
  ...state.units.filter((x) => x.alive && x.field === 'summon' && x.isAmulet && x.team !== u.team && !untargetable(x)),
]

// 奥義ゲージ = 現在のターン数(ラウンド数) + 特性の発動回数(チーム全体)
export const gaugeOf = (state, team) => state.round + state.traitCount[team]

// 条件: allyHasName(自分の場にその名前のユニットがいる) graveyard(墓場の下限) faith(信仰値の下限) hpBelow/hpAbove(HP%) evolved(進化済みか) crests(クレストの数の下限)
//       link(連携の下限) gauge(奥義ゲージの下限) ultimate(奥義: ゲージ10以上) liberation(解放奥義: ゲージ15以上)
// コンボ数: 従来はキャラごと(自分のターンが終わると0) / βはチーム共有(コンボリセットのターンで0)
const comboOf = (state, unit) => state.comboCount[unit.team] // コンボは、ユニットではなくプレイヤー(チーム)に蓄積する

function checkCond(state, unit, c) {
  if (!c) return true
  if (c.link != null && state.link[unit.team] < c.link) return false
  if (c.summonedAtLeast != null && (state.summonedCount?.[unit.team] || 0) < c.summonedAtLeast) return false // 自分のフォロワーが召喚された回数が○回以上
  if (c.allCharsHpBelow != null || c.notAllCharsHpBelow != null) { // 自分の場の生存キャラクターそれぞれのHPが○%未満(allCharsHpBelow)/ そうではない(notAllCharsHpBelow)
    const pct = c.allCharsHpBelow ?? c.notAllCharsHpBelow
    const own = state.units.filter((x) => x.alive && x.field === 'main' && !x.isAmulet && x.team === unit.team)
    const all = own.every((x) => x.hp * 100 < pct * x.maxHp)
    if (c.allCharsHpBelow != null ? !all : all) return false
  }
  if (c.allyHpTotalOver) { // 自分のキャラクターの合計体力が、相手のキャラクターの合計体力より大きい
    const sum = (team) => state.units.filter((x) => x.alive && x.field === 'main' && !x.isAmulet && x.team === team).reduce((a, x) => a + x.hp, 0)
    if (!(sum(unit.team) > sum(unit.team === 'A' ? 'B' : 'A'))) return false
  }
  if (c.noAttack && state.atkTurn?.[unit.team] === state.turns) return false // このターン中に、自分のフォロワーが攻撃していない(スキルで攻撃したら、そのターンは「攻撃した」)
  if (c.selfTurn && state.active !== unit.uid) return false // 自身のターン(そのキャラ自身の行動中)
  if (c.allyTurn) { const au = state.units.find((x) => x.uid === state.active); if (!au || au.team !== unit.team) return false } // 味方のターン(自分のチームの、どのキャラの行動中でも)
  if (c.gauge != null && gaugeOf(state, unit.team) < c.gauge) return false
  if (c.ultimate && gaugeOf(state, unit.team) < ULTIMATE_GAUGE) return false
  if (c.liberation && gaugeOf(state, unit.team) < LIBERATION_GAUGE) return false
  if (c.faith != null && state.faith[unit.team] < c.faith) return false
  if (c.boost != null && (state.boost?.[unit.team] ?? 0) < c.boost) return false
  if (c.earth != null && (state.earth?.[unit.team] ?? 0) < c.earth) return false
  if (c.graveyard != null && state.graveyard[unit.team] < c.graveyard) return false
  if (c.hpBelow != null && (unit.hp / unit.maxHp) * 100 > c.hpBelow) return false
  if (c.hpAtMost != null && unit.hp > c.hpAtMost) return false // HPの実数(「体力が400以下」)
  if (c.hpAbove != null && (unit.hp / unit.maxHp) * 100 < c.hpAbove) return false
  if (c.awaken && state.mpMax[unit.team] < AWAKEN_MP) return false // 【覚醒】
  if (c.notAwaken && state.mpMax[unit.team] >= AWAKEN_MP) return false // 【覚醒】でないとき(「200ダメージではなく400ダメージ」の、200のほう)
  if (c.bothMpMax != null && (state.mpMax.A < c.bothMpMax || state.mpMax.B < c.bothMpMax)) return false // 自分と相手のMP最大値が、どちらもこれ以上のとき
  if (c.mpMax != null && state.mpMax[unit.team] < c.mpMax) return false // 自分のMP最大値が、これ以上のとき
  if (c.acted && !unit.hasActed) return false // 自身が行動したあと(自分のターンを1度終えたあと)
  if (c.evolved != null && unit.evolved !== c.evolved) return false
  if (c.atkLtHp && !(unit.atk < unit.hp)) return false // 攻撃力が体力(いまのHP)より小さい
  if (c.atkGtHp && !(unit.atk > unit.hp)) return false // 攻撃力が体力より大きい
  if (c.atkEqHp && !(Math.round(unit.atk) === Math.round(unit.hp))) return false // 攻撃力と体力が同じ
  if (c.allyEvolved && !state.units.some((x) => x.alive && !x.isAmulet && x.team === unit.team && x.evolved)) return false // 自分の場に、進化後のフォロワー(キャラ・召喚物)がある
  if (c.evolveTurn && state.round < EP_GRANT_ROUND) return false // 進化可能ターン: EPが配られたラウンドから戦闘終了まで
  if (c.lowestBaseSpd) { // 自分の場の元の速度(バフ抜き)が最小のキャラクター(同速はどちらも対象)
    const own = state.units.filter((x) => x.alive && x.field === 'main' && !x.isAmulet && x.team === unit.team)
    const base = (x) => x.charDef?.stats?.spd ?? x.spd
    if (!own.includes(unit) || own.some((x) => base(x) < base(unit))) return false
  }
  if (c.speedsSeen) { // このバトル中に自分の場に存在したユニットの元の速度に、{min}〜{max} を {step} きざみ(10なら30,40,…,100)の帯ごとに、すべて含まれている(帯 = 速度を step で切り捨てた値)
    const { min, max, step = 10 } = c.speedsSeen
    const seen = new Set((state.enteredSpd?.[unit.team] || []).map((v) => Math.floor(v / step) * step))
    for (let b = min; b <= max; b += step) if (!seen.has(b)) return false
  }
  if (c.evolveTotal != null && (state.evolveCount?.[unit.team] || 0) < c.evolveTotal) return false // このバトル中に、自分のフォロワーが進化した回数が N 以上
  if (c.crests != null && state.crests[unit.team].length < c.crests) return false
  if (c.combo != null && comboOf(state, unit) < c.combo) return false // コンボ: 味方の特性が使われた回数
  if (c.enteredOthers) { // このバトル中に場に出た、自分の他の『名前』の数(これ自身は数えない)が N 以上: { name, atLeast }
    const n = (state.entered?.[unit.team]?.[c.enteredOthers.name] || 0) - (unit.name === c.enteredOthers.name ? 1 : 0)
    if (n < c.enteredOthers.atLeast) return false
  }
  if (c.allyHasName && !state.units.some((x) => x.alive && x.team === unit.team && x.uid !== unit.uid && x.name === c.allyHasName)) return false // 自分の場に、その名前のユニットがいる(『休日の王女・プリム』があるなら)
  if (c.fieldHasName && !state.units.some((x) => x.alive && x.team === unit.team && x.name === c.fieldHasName)) return false // 自分の場に、その名前のユニットがいる(自分自身も数える。スペル用)
  if (c.noFieldHasName && state.units.some((x) => x.alive && x.team === unit.team && x.name === c.noFieldHasName)) return false // 自分の場に、その名前のユニットがいない(「〜があるなら、Aではなく B」の A のほう)
  if (c.fieldCharsBelow != null && state.units.filter((x) => x.alive && x.field === 'main' && x.team === unit.team).length >= c.fieldCharsBelow) return false // 自分の場の生存しているキャラクターが N 体未満
  if (c.fieldCharsAtLeast != null && state.units.filter((x) => x.alive && x.field === 'main' && x.team === unit.team).length < c.fieldCharsAtLeast) return false // 自分の場の生存しているキャラクターが N 体以上
  return true
}

// クレストの効果を出す役(置いたキャラ。倒れていたら味方の誰か)
function crestSource(state, crest) {
  const src = getUnit(state, crest.sourceUid)
  if (src && src.alive) return src
  return state.units.find((u) => u.alive && u.team === crest.team) || null
}

// ---------- ステータスの再計算(バフ・常時・アクティブ・クレスト) ----------

// 【コンボ_◯】を持っているキャラ(コンボのパッシブ、または条件 combo を持つ能力がある、場の生きているキャラ)
export const hasComboAbility = (u) => u.passiveObjs.some((p) => p.trigger === 'combo' || p.condition?.combo != null || p.usesCombo || p.effects?.some((e) => e.fromOwned || e.perCombo || e.comboCount)) || (u.traits || []).some((t) => t.usesCombo || t.effects?.some((e) => e.perCombo))
// 自分の場(場のキャラ + 召喚物フィールド)にいる、指定のタイプのキャラの数
// タイプの判定: 「トークン/兵士」のように「/」でつないだタイプは、どの部分にも当てはまる(兵士でもあり、トークンでもある)
const hasType = (u, type) => !!u && !!u.type && String(u.type).split('/').includes(type)
const typeCount = (state, source, type) => state.units.filter((u) => u.alive && !u.isAmulet && u.team === source.team && hasType(u, type)).length // フォロワー(キャラ + 召喚物)の数。アミュレットは数えない
const comboHolders = (state, team) => state.units.filter((u) => u.alive && u.field === 'main' && u.team === team && hasComboAbility(u))

// βのコンボリセット(システムターン)の行動値を、味方のコンボ持ちの数Nに合わせる: Tr = K × N
// 持ち主のいないカウントダウン付きクレストは、元の持ち主の速度で行動バーに並び、順番が来るたびにカウントダウンが進む
function syncCrestSlots(state) {
  for (const team of ['A', 'B']) {
    for (const c of state.crests[team]) {
      if (c.countdown == null) continue
      const src = getUnit(state, c.sourceUid)
      if (src && src.alive) { c.ownerSpd = src.spd; c.slot = null; continue } // 持ち主がいる間は、持ち主の行動で進む。速度は覚えておく
      if (!c.slot) { const base = AV_BASE / (c.ownerSpd || 1); c.slot = { baseAV: base, curAV: base } }
    }
  }
}

function syncComboReset(state) {
  for (const team of ['A', 'B']) {
    const n = comboHolders(state, team).length
    const cr = state.comboReset[team]
    if (!n) { state.comboReset[team] = null; continue }
    const base = COMBO_RESET_K * n * (state.classTrait?.[team] === 'エルフ' ? 1.2 : 1) // エルフ(クラス特性): コンボリセットの初期行動値+20%
    if (!cr) state.comboReset[team] = { baseAV: base, curAV: base }
    else if (Math.abs(cr.baseAV - base) > EPS) { // Nが変わったら、進み具合は保ったまま調整する
      cr.curAV = cr.curAV * (base / cr.baseAV)
      cr.baseAV = base
    }
  }
}

function recalc(state) {
  if (state.evidence) syncEvidence(state) // 証拠の合計(場に出たり、消えたりしたとき)
  // クレストの常時効果(味方全体 / 相手全体へのバフ)
  const crestMods = new Map()
  for (const team of ['A', 'B']) {
    for (const crest of state.crests[team]) {
      const src = crestSource(state, crest)
      if (!src) continue
      for (const p of crest.passives) {
        if (p.trigger !== 'constant' || !checkCond(state, src, p.condition)) continue
        const targets = state.units.filter((u) => u.alive && (p.target === 'enemies' ? u.team !== team : u.team === team))
        for (const e of p.effects) {
          if (e.type !== 'buff') continue
          for (const u of targets) crestMods.set(u.uid, [...(crestMods.get(u.uid) || []), e])
        }
      }
    }
  }
  for (const u of state.units) {
    const mods = [...u.buffs, ...(crestMods.get(u.uid) || [])]
    mods.push(...seasonMods(state, u)) // シーズン補正(異界の共鳴)
    u.magConv = seasonConv(state, u, MAGIC_CONVERSION) // ウィッチ(追加②): 魔力への変換効率
    if (u.ct === 'ビショップ') mods.push({ stat: 'def', pct: 18 }) // ビショップ(クラス特性): 自分の場すべての防御力+18%
    if (u.ct === 'ネメシス' && hasTypeName(u, '人形')) mods.push({ stat: 'spd', pct: 3 }) // ネメシス(クラス特性): 「人形」の速度+3%
    for (const p of u.passiveObjs) {
      if (!(p.trigger === 'constant' || (p.trigger === 'active' && u.uid === state.active))) continue
      if (!checkCond(state, u, p.condition)) continue
      for (const e of p.effects) if (e.type === 'buff') mods.push(e)
    }
    for (const stat of STATS) {
      let pct = 0
      let flat = 0
      for (const m of mods) {
        if (m.stat === stat) {
          pct += m.pct || 0
          flat += m.flat || 0
        }
      }
      if (u.isAmulet && stat !== 'spd') { u[stat] = u.base[stat]; continue } // アミュレットは、速度以外のステータス(HP・攻撃・防御など)を持たない扱い。バフ・デバフ・クラス特性の影響を受けない
      u[stat] = Math.max(stat === 'spd' ? 1 : 0, (u.base[stat] + flat) * (1 + pct / 100))
    }
    // 速度が変わったら、行動までの進み具合は保ったまま行動値を調整する
    const newBase = AV_BASE / u.spd
    if (Math.abs(newBase - u.baseAV) > EPS) {
      u.curAV = u.curAV * (newBase / u.baseAV)
      u.baseAV = newBase
    }
  }
  syncCrestSlots(state)
  syncComboReset(state)
  syncEarth(state)
}

// ---------- ダメージ ----------

export function refStatValue(unit, skill, conv = MAGIC_CONVERSION) {
  return skill.stat === 'mag' ? unit.atk * conv + unit.mag : unit.atk
}

// opts.expected = true なら、クリティカルを確率の平均で計算する(CPUの思考用)
// スペルのダメージを計算するときの「与える側」: ユニットではないので、能力値・クリティカル・与ダメージ増減はすべてなし
const SPELL_DEALER = { atk: 0, mag: 0, def: 0, spd: 0, critRate: 0, critDmg: 0, dmgUp: 0, physUp: 0, magUp: 0, ct: null }
export function calcDamage(attacker, defender, skill, opts = {}) {
  const rng = opts.rng || Math.random
  const base = refStatValue(attacker, skill, attacker.magConv || MAGIC_CONVERSION) * skill.mult + (skill.add || 0)

  const critChance = Math.min(1, Math.max(0, attacker.critRate / 100))
  let critMul = 1
  let isCrit = false
  if (skill.type === 'true') {
    // 確定ダメージは、クリティカルが出ない
  } else if (opts.expected) {
    critMul = 1 + critChance * (attacker.critDmg / 100)
  } else if (rng() < critChance) {
    isCrit = true
    critMul = 1 + attacker.critDmg / 100
  }

  let defense = defender.def
  if (skill.type === 'magic') defense *= 0.95 // 魔法は防御力を5%無視
  const defCoef = skill.type === 'true' ? 1 : 1 - defense / (defense + 200 + 10) // 確定ダメージは防御無視
  const resCoef = 1 - defender.dmgResist / (defender.dmgResist + 800)

  let ctMul = 1 // クラス特性
  if (attacker.ct === 'ロイヤル' && opts.bySkill) ctMul *= 1.2 // ロイヤル: 自分の場すべてのスキルダメージ+20%
  if (attacker.ct === 'ナイトメア' && hasTypeName(attacker, '死者')) ctMul *= 1.29 // ナイトメア: 「死者」のダメージ+29%
  if (defender.ct === 'ニュートラル' && skill.type === 'physical') ctMul *= 0.85 // ニュートラル: 物理耐性+15%
  const upCoef = (1 + Math.max(-90, attacker.dmgUp || 0) / 100) * (1 + (skill.type === 'physical' ? attacker.physUp || 0 : skill.type === 'magic' ? attacker.magUp || 0 : 0) / 100) // 与ダメージ(効果で増減)× 物理/魔法ダメージ%(遺物)
  const raw = base * critMul * defCoef * resCoef * ctMul * upCoef
  return { damage: opts.expected ? raw : Math.max(1, Math.floor(raw)), isCrit }
}

// アーマーがあれば、吸収レートの分だけ先にアーマーが受ける
// 例: 吸収レート60%なら、ダメージの60%をアーマーが受け、体力は残り40%分を受ける
//     アーマーが足りなければ、あふれた分は体力が受ける
// 確定ダメージ(isTrue)は、アーマーに対するダメージが元の50%に減る
const TRUE_VS_ARMOR = 0.5
const MAGIC_VS_ARMOR = 1.15 // 魔法ダメージは、アーマーに通常より15%多くダメージを与える
function dealDamage(target, dmg, isTrue = false, dmgType = 'physical') {
  const mult = isTrue ? TRUE_VS_ARMOR : dmgType === 'magic' ? MAGIC_VS_ARMOR : 1
  const toArmor = dmg * target.armorRate // アーマーが受け持つ分
  const covered = Math.min(toArmor, target.armor / mult) // アーマーで止められるダメージ
  target.armor -= covered * mult
  target.hp -= dmg - covered
  if (dmg - covered > 0) target.hpDown = 'damage' // 体力の数字の色: ダメージで減った → 赤
  if (target.hp <= 0) {
    target.hp = 0
    target.alive = false
  }
}

// 攻撃を受ける(バリアがあれば0ダメージにして壊れる)。実際に与えたダメージを返す
function applyDamage(state, source, target, amount, isTrue = false, dmgType = 'physical') {
  if (!target.alive) return 0
  if (target.isAmulet) return 0 // アミュレットには体力がなく、ダメージを受けない(なくなるのは、破壊・消滅・カウントダウンだけ)
  if (hasKw(target, 'noDamage') || (hasKw(target, 'noHeavy') && amount >= 100) || superGuard(state, target)) { // 受けるダメージを0にする = 「0」という数値のダメージを受ける(ダメージを受けた扱い。HPは減らず、破壊もされない)
    state.log.push(`${target.name}は0ダメージを受けた`)
    emit(state, 'damage', { src: source.uid, target: target.uid, amount: 0, means: state.means || '効果', dmgType: isTrue ? 'true' : dmgType })
    if (!state.noSurvive) surviveHit(state, target, source) // 【ダメージを受けて破壊されなかったとき】は、0ダメージでも働く
    return 0
  }
  if (target.barrier > 0) {
    target.barrier = 0
    state.log.push(`${target.name}のバリアが攻撃を防いだ!`)
    emit(state, 'block', { src: source.uid, target: target.uid, means: state.means || '攻撃' })
    return 0
  }
  dealDamage(target, amount, isTrue, dmgType)
  if (!target.alive) target.killedBy = source.uid
  emit(state, 'damage', { src: source.uid, target: target.uid, amount: Math.round(amount), means: state.means || '効果', dmgType: isTrue ? 'true' : dmgType, ...(state.hitSeq ? { seq: true } : null), ...(state.spellHit ? { spell: true, spellTeam: state.spellHit } : null) })
  seasonNightmareHit(state, source, target, amount) // シーズン補正②(ナイトメア)
  if (amount > 0 && !state.noSurvive) damagedHit(state, target, source) // 倒れても働く(クレストの【味方がダメージを受けたとき】)
  if (target.alive && amount > 0 && !state.noSurvive) surviveHit(state, target, source)
  return amount
}

// クレストの【味方がダメージを受けたとき】(trigger: 'allyDamaged')。倒れても働く。condition: { allyTurn: true } は「味方のターンなら」(いま動いているのが、そのクレストの持ち主のチームのとき)
// 全体攻撃の途中では働かせず、全員へのダメージが終わってから、順に働かせる(surviveHit と同じ)
function damagedHit(state, target, source) {
  if (target.isAmulet) return
  if (state.deferSurvive) { state.deferSurvive.push([target, source, 'hit']); return }
  for (const crest of [...(state.crests?.[target.team] || [])]) {
    for (const p of crest.passives) {
      if (p.trigger !== 'allyDamaged') continue
      if (p.condition?.allyTurn && getUnit(state, state.active)?.team !== crest.team) continue // 「味方のターンなら」
      const src = crestSource(state, crest)
      if (!src) continue
      runCrestPassive(state, crest, p, src, { other: target })
    }
  }
}
// 全体攻撃などの途中でためておいた、ダメージのあとの能力を、順に働かせる
function flushDeferredHits(state, q) {
  for (const [tg, src, kind] of q) {
    if (kind === 'hit') damagedHit(state, tg, src)
    else if (tg.alive) surviveHit(state, tg, src)
  }
}
// ダメージを受けて破壊されなかったとき: 本人の【onSurvive】と、クレストの【allySurvive】(oncePerTurn: そのチームのターン開始ごとに1回 / everyTurns: N回に1回有効)
function surviveHit(state, target, source) {
  if (state.deferSurvive) { state.deferSurvive.push([target, source]); return } // 全体攻撃の途中では働かせず、全員へのダメージが終わってから、順に働かせる(演出のテンポを切らない)
  fire(state, 'onSurvive', target, { other: source })
  if (target.isAmulet) return
  for (const crest of [...(state.crests?.[target.team] || [])]) {
    for (const p of crest.passives) {
      if (p.trigger !== 'allySurvive') continue
      if (p.oncePerTurn && crest.surviveUsed) continue
      const src = crestSource(state, crest)
      if (!src) continue
      crest.surviveUsed = true // 条件に合った時点で、1ターン1回を消費する
      if (p.everyTurns > 1) {
        crest.everyCnt = crest.everyCnt || {}
        const n = crest.everyCnt[p.name] || 0
        crest.everyCnt[p.name] = n + 1
        if (n % p.everyTurns !== 0) continue
      }
      runCrestPassive(state, crest, p, src, { other: target })
    }
  }
}

// 最大HP(と現在HP)を増減する(「最大HP」の増減)。0以下になったら倒れる
function changeMaxHp(state, t, up, source) {
  if (t.isAmulet || !t.alive || !up) return
  t.maxHp = Math.max(1, t.maxHp + up)
  t.hp = up > 0 ? t.hp + up : Math.min(t.hp + up, t.maxHp)
  if (up < 0) t.hpDown = 'effect'
  if (t.hp <= 0) { t.hp = 0; t.alive = false; t.killedBy = source?.uid }
}
// 現在HPを直接減らす(「HP」の減少。ダメージではないので、防御・アーマー・バリアは関係ない)。減ったら、相手の【相手のフォロワーのHPが場で減らされたとき】が働く
function loseHpOf(state, t, amount, source) {
  if (t.isAmulet || !t.alive || !(amount > 0)) return 0
  const before = t.hp
  t.hp = Math.max(0, t.hp - amount)
  const lost = before - t.hp
  if (lost > 0) t.hpDown = 'effect' // HP減少効果はダメージではない → オレンジ
  if (t.hp <= 0) { t.alive = false; t.killedBy = source?.uid }
  if (lost > 0) for (const a of inFireOrder(state.units.filter((x) => x.alive && x.team !== t.team))) fire(state, 'enemyHpDown', a, { other: t })
  return lost
}

// 回復を割りふる: 自分のキャラクター(場の主キャラ)に、場の順に、それぞれ足りない体力の分まで回復する(余りは捨てる)
function allocateHeal(state, team, amount) {
  let left = Math.round(amount)
  for (const u of state.units.filter((x) => x.alive && x.team === team && x.field === 'main' && !x.isAmulet)) {
    if (left <= 0) break
    const give = Math.min(left, Math.max(0, u.maxHp - u.hp))
    if (give <= 0) continue
    heal(state, u, give)
    left -= give
  }
}

// ダメージを割りふる: 召喚物の体力の値までを、場に出たのが古い召喚物から順に割りふる。余りは、対象にキャラクターが含まれていればキャラクターに(等分。端数は先頭)、含まれていなければ最後の召喚物に与える
// scope: 'chars'(相手のキャラクターすべて) / 'all'(相手のキャラクターと召喚物)
function allocateDamage(state, source, amount, scope = 'chars', dmgType = 'physical') {
  const foes = state.units.filter((x) => x.alive && x.team !== source.team && !x.isAmulet)
  const chars = foes.filter((x) => x.field === 'main')
  const sums = scope === 'all' ? foes.filter((x) => x.field === 'summon') : [] // state.units は出た順(古いものが先)
  let left = Math.round(amount)
  for (const u of sums) {
    if (left <= 0) break
    const give = Math.min(left, Math.max(1, Math.round(u.hp)))
    applyDamage(state, source, u, give, false, dmgType)
    left -= give
  }
  if (left > 0) {
    if (chars.length) {
      const each = Math.floor(left / chars.length); let rest = left - each * chars.length
      for (const u of chars) { const d = each + (rest > 0 ? 1 : 0); if (rest > 0) rest -= 1; if (d > 0) applyDamage(state, source, u, d, false, dmgType) }
    } else if (sums.length) applyDamage(state, source, sums[sums.length - 1], left, false, dmgType)
  }
}

function heal(state, unit, amount) {
  if (!unit.alive || unit.isAmulet) return
  const before = unit.hp
  unit.hp = Math.min(unit.maxHp, unit.hp + amount)
  const gained = Math.round(unit.hp - before)
  if (gained > 0) {
    state.log.push(`${unit.name}は${gained}回復した`)
    emit(state, 'heal', { target: unit.uid, amount: gained })
    if (seasonHealed(state, unit)) recalc(state) // シーズン補正(ビショップ)
    fireCrestsOnHeal(state, unit.team)
  } else if (amount > 0) {
    emit(state, 'heal', { target: unit.uid, amount: 0 }) // 体力が満タンで増えなくても、回復の演出は流す(ログ・クレストの「回復したとき」は働かない)
  }
}

// クレストの能力を1つ働かせる(ログ → 左のログ → 効果)。クレストの能力は、すべてここを通る
function runCrestPassive(state, crest, p, source, ctx = {}, kind = 'クレスト', head = `クレスト【${crest.name}】が働いた`) {
  state.log.push(head)
  noteAbility(state, kind, crest.name, p.name, p.desc ?? crest.desc, crest.team, p.log, `crest:${crest.team}:${crest.name}`, true) // クレストの能力は、クレストの丸が光る
  runEffects(state, source, p.effects, ctx)
}

// クレストの【味方がフォロワーを召喚したとき】(trigger: 'allyEnter')。oncePerTurn: true のものは、そのチームのターン開始ごとに1回まで
// アミュレットは対象外(フォロワーだけ)。効果の target: 'entered' は、出てきたキャラ
function fireCrestsOnEnter(state, u) {
  if (!u || u.isAmulet) return
  for (const crest of [...(state.crests?.[u.team] || [])]) {
    for (const p of crest.passives) {
      if (p.trigger !== 'allyEnter') continue
      const pf = filterOf(p, PASSIVE_FILTER_KEYS) // enterName など: 出てきたのが合うときだけ働く(合わないときは、1ターン1回も消費しない)
      if (hasFilter(pf) && !matchUnit(u, pf)) continue
      if (p.oncePerTurn && crest.enterUsed) continue
      const source = crestSource(state, crest)
      if (!source) continue
      crest.enterUsed = true
      runCrestPassive(state, crest, p, source, { other: u })
    }
  }
}

// クレストの【味方がアミュレットをアクトしたとき】(trigger: 'allyAmuletAct')。filter: { keyword: 'evidence' } を付けると、そのキーワード(証拠など)を持つアミュレットのアクトだけ
function fireCrestsOnAmuletAct(state, actor, opts) {
  if (!actor || !actor.isAmulet) return
  for (const crest of [...(state.crests?.[actor.team] || [])]) {
    for (const p of crest.passives) {
      if (p.trigger !== 'allyAmuletAct') continue
      if (p.filter?.keyword && !hasKw(actor, p.filter.keyword)) continue
      const source = crestSource(state, crest)
      if (!source) continue
      runCrestPassive(state, crest, p, source, { other: actor, opts })
    }
  }
}

// クレストの【味方が攻撃するとき】(trigger: 'allyAttack')。filter: enterType / enterFollower で、攻撃するものを絞る(合わないときは、回数も数えない)。everyTurns: N回に1回有効。target: 'entered' = 攻撃するキャラ
function fireCrestsOnAttack(state, attacker, target, opts) {
  if (!attacker || attacker.isAmulet) return
  for (const crest of [...(state.crests?.[attacker.team] || [])]) {
    for (const p of crest.passives) {
      if (p.trigger !== 'allyAttack') continue
      const pf = filterOf(p, PASSIVE_FILTER_KEYS)
      if (hasFilter(pf) && !matchUnit(attacker, pf)) continue
      const source = crestSource(state, crest)
      if (!source) continue
      if (p.everyTurns > 1) { crest.everyCnt = crest.everyCnt || {}; const n = crest.everyCnt[p.name] || 0; crest.everyCnt[p.name] = n + 1; if (n % p.everyTurns !== 0) continue }
      runCrestPassive(state, crest, p, source, { other: attacker, opts })
    }
  }
}

// クレストの【味方が回復したとき】。oncePerTurn: true のものは、そのチームのターン開始ごとに1回まで
function fireCrestsOnHeal(state, team) {
  for (const crest of [...state.crests[team]]) {
    for (const p of crest.passives) {
      if (p.trigger !== 'allyHeal') continue
      if (p.oncePerTurn && crest.healUsed) continue
      if (p.cooldownTurns && (crest.healCd?.[p.name] || 0) > 0) continue // cooldownTurns: 働いたら、味方のターンN回ぶんは働かない(「味方のターンN回ごとに1回」)
      const source = crestSource(state, crest)
      if (!source) continue
      crest.healUsed = true
      if (p.cooldownTurns) (crest.healCd ||= {})[p.name] = p.cooldownTurns
      runCrestPassive(state, crest, p, source)
    }
  }
}

// 起きたことの記録(画面で、1つずつ順番に見せるため)。そのときの盤面の要約(体力など)つき。AIの先読み(expected)のときは記録しない
const SNAP_KEYS = ['atk', 'def', 'spd', 'hp', 'maxHp', 'hpDown', 'alive', 'armor', 'armorRate', 'barrier', 'stealth', 'countdown', 'comboCount', 'evolved', 'earthCount', 'evidenceCount', 'curAV', 'baseAV', 'acts', 'accelActs', 'accelSpent']
function crestSlots(state) {
  const o = {}
  for (const t of ['A', 'B']) o[t] = (state.crests?.[t] || []).map((c) => ({ countdown: c.countdown, slot: c.slot && { ...c.slot } }))
  return o
}
function emit(state, type, data = {}) {
  if (!state.rec) return
  const units = {}
  for (const u of state.units) {
    const o = { keywords: [...u.keywords] }
    for (const k of SNAP_KEYS) o[k] = u[k]
    o.accelAV = u.accel ? u.accel.curAV : null
    units[u.uid] = o
  }
  state.events.push({ type, ...data, round: state.round, units, totalAV: state.totalAV, comboReset: { A: state.comboReset.A && { ...state.comboReset.A }, B: state.comboReset.B && { ...state.comboReset.B } }, fate: { A: { ...state.fate.A }, B: { ...state.fate.B } }, crestSlots: crestSlots(state), logLen: state.log.length, mp: { ...state.mp }, ep: { ...state.ep }, comboCount: { ...state.comboCount } })
}

// 直近に発動した能力(画面に説明を出すための記録): kind=種類(ファンファーレ・特性・スペルなど) owner=持ち主の名前 name=能力名 desc=説明
// log=左のログに出す文(なければ desc)
// 緑旗の印になる能力(【常時】【攻撃時】【交戦時】)。働いたとき、その緑旗が光る
function isFlagPassive(p) { return !!p && typeof p === 'object' && (/^(常時|攻撃時|交戦時)/.test(p.name || '') || ['constant', 'onAttack', 'onEngage'].includes(p.trigger)) }
function noteAbility(state, kind, owner, name, desc, team, log, uid = null, flag = false) {
  state.abilitySeq += 1
  state.lastAbility = { seq: state.abilitySeq, kind, owner, name: name || '', desc: desc || '', team: team ?? null }
  state.means = name || kind
  emit(state, 'ability', { kind, owner, uid, flag: !!flag, name: name || '', desc: desc || '', log: log || '', nolog: log === false, team: team ?? null }) // log: false = 左のログには出さない
}

// ---------- 効果の実行 ----------

// ---------- 対象の指定 ----------
// 対象は { side, scope, pick, other } で表す。古い文字列(target: 'enemyFieldOne' など)は TARGETS の表で同じものに読み替える。
//   side : ally(味方) / enemy(相手) / field(両チーム)
//   scope: main(場のキャラ) / follower(キャラ + 召喚物。アミュレットは含まない) / unit(キャラ + 召喚物 + アミュレット) / amulet / summon(召喚物 + アミュレット)
//          'auto' = 効果の units / followers フラグで決める(units → unit、followers → follower、なければ main)
//   pick : all(全員) / chosen(選ぶ。選ばれなければ先頭) / random(ランダム1体) / weakest(選ばれなければ、HP割合が最も低い1体) / topAtk(攻撃力が最大のものからランダム1体)
//          chosenRandom(選ばれなければ、ランダム1体)
//   other: true なら自分を除く
//   cand : 選ぶとき(choose)の候補の範囲(省略すると scope と同じ)
// 新しい対象を足すときは、TARGETS に1行足すだけ
const TARGETS = {
  allies: { side: 'ally', scope: 'auto', pick: 'all' },
  otherAllies: { side: 'ally', scope: 'auto', pick: 'all', other: true },
  summons: { side: 'ally', scope: 'summon', pick: 'all' },
  allyField: { side: 'ally', scope: 'unit', pick: 'all' },
  allyAmulets: { side: 'ally', scope: 'amulet', pick: 'all' },
  otherAllyField: { side: 'ally', scope: 'unit', pick: 'all', other: true },
  allyFieldRandom: { side: 'ally', scope: 'unit', pick: 'random', charsOnly: true },
  allyFieldOne: { side: 'ally', scope: 'unit', pick: 'chosen' },
  allyAmuletOne: { side: 'ally', scope: 'amulet', pick: 'chosen' },
  allyOne: { side: 'ally', scope: 'auto', pick: 'weakest', cand: 'follower' },
  otherAllyOne: { side: 'ally', scope: 'auto', pick: 'chosen', other: true },
  enemies: { side: 'enemy', scope: 'auto', pick: 'all', enemyAuto: true },
  allyFollowers: { side: 'ally', scope: 'follower', pick: 'all' },
  enemyFollowers: { side: 'enemy', scope: 'follower', pick: 'all' },
  allyFollowerRandom: { side: 'ally', scope: 'follower', pick: 'random' }, // 自分の場のフォロワー(キャラ + 召喚物)からランダム1体(count で複数)
  enemyFollowerRandom: { side: 'enemy', scope: 'follower', pick: 'random' }, // 相手の場のフォロワー(キャラ + 召喚物)からランダム1体
  enemyField: { side: 'enemy', scope: 'unit', pick: 'all' },
  enemyTopAtk: { side: 'enemy', scope: 'main', pick: 'topAtk' }, // 相手の場のキャラクターのうち、攻撃力が最大のものからランダム1体
  enemyRandom: { side: 'enemy', scope: 'auto', pick: 'random', enemyAuto: true },
  enemyCharRandom: { side: 'enemy', scope: 'main', pick: 'random' }, // 相手の場のキャラクター(召喚物・アミュレットは除く)からランダム1体
  enemyFollowerOne2: { side: 'enemy', scope: 'follower', pick: 'chosenRandom', exclude: 'enemyFollowerOne' }, // 「相手のフォロワー2体を選ぶ」の2体目(enemyFollowerOne で選んだ1体は選べない)
  enemyCharOne2: { side: 'enemy', scope: 'main', pick: 'chosenRandom', exclude: 'enemyCharOne' }, // 「相手のキャラクター2体を選ぶ」の2体目(enemyCharOne で選んだ1体は選べない。効果は enemyCharOne → enemyCharOne2 の順に書く)
  enemySummonTopAtk: { side: 'enemy', scope: 'follower', pick: 'topAtk', only: 'summon' }, // 相手の場の召喚物のうち、攻撃力が最大のものからランダム1体
  enemySummonRandom: { side: 'enemy', scope: 'follower', pick: 'random', only: 'summon' }, // 相手の場の召喚物からランダム1体
  enemySummons: { side: 'enemy', scope: 'follower', pick: 'all', only: 'summon' }, // 相手の場の召喚物すべて(アミュレットは含まない)
  enemyCharOne: { side: 'enemy', scope: 'main', pick: 'chosenRandom' }, // 相手の場のキャラクター1体を選ぶ
  enemyFieldRandom: { side: 'enemy', scope: 'unit', pick: 'random' },
  enemyOne: { side: 'enemy', scope: 'auto', pick: 'chosenRandom', enemyAuto: true, cand: 'mainAmulet' },
  enemyFieldOne: { side: 'enemy', scope: 'unit', pick: 'chosenRandom', pool: 'enemyUnits' },
  fieldFollowerRandom: { side: 'field', scope: 'followerAll', pick: 'random' }, // 場のフォロワー(敵味方・キャラ + 召喚物)からランダム1体
  fieldFollowerOne: { side: 'field', scope: 'followerAll', pick: 'chosenRandom' }, // 場のフォロワー(敵味方・キャラ + 召喚物)から1体を選ぶ
  fieldOtherFollowerOne: { side: 'field', scope: 'followerAll', pick: 'chosenRandom', other: true }, // 場の他のフォロワー(自分以外)から1体を選ぶ
  allyFollowerOne: { side: 'ally', scope: 'follower', pick: 'chosenRandom' }, // 自分の場のフォロワー(キャラ + 召喚物)から1体を選ぶ
  enemyFollowerOne: { side: 'enemy', scope: 'follower', pick: 'chosenRandom' }, // 相手の場のフォロワー(キャラ + 召喚物)から1体を選ぶ
  fieldMinHp: { side: 'field', scope: 'main', pick: 'minHp' }, // 場のキャラクターのうち、体力(現在HP)が最小のものすべて(同じ体力なら、全員。敵味方とも)
  fieldChars: { side: 'field', scope: 'main', pick: 'all' }, // 場のキャラクターすべて(敵味方・自分も含む。召喚物・アミュレットは除く)
  fieldOthers: { side: 'field', scope: 'main', pick: 'all', other: true },
  fieldSummons: { side: 'field', scope: 'follower', pick: 'all', only: 'summon' },
  fieldAll: { side: 'field', scope: 'unit', pick: 'all' },
  fieldFollowers: { side: 'field', scope: 'followerAll', pick: 'all' }, // 場のフォロワーすべて(敵味方)
  fieldAmulets: { side: 'field', scope: 'amulet', pick: 'all' },
}

// side と scope から、対象の候補(全員)を作る
function poolOf(state, source, side, scope, e = {}) {
  if (scope === 'auto') scope = e.units ? 'unit' : e.followers ? 'follower' : 'main'
  if (side === 'field') {
    const live = state.units.filter((u) => u.alive)
    if (scope === 'main') return live.filter((u) => u.field === 'main')
    if (scope === 'follower') return live.filter((u) => u.field === 'summon' && !u.isAmulet)
    if (scope === 'amulet') return live.filter((u) => u.isAmulet)
    if (scope === 'followerAll') return live.filter((u) => !u.isAmulet) // 場のフォロワーすべて(キャラ + 召喚物。敵味方とも。アミュレットは除く)
    return live
  }
  if (side === 'ally') {
    const main = alliesOf(state, source)
    const sm = summonsOf(state, source)
    if (scope === 'main') return main
    if (scope === 'follower') return [...main, ...sm.filter((u) => !u.isAmulet)]
    if (scope === 'unit') return [...main, ...sm]
    if (scope === 'amulet') return sm.filter((u) => u.isAmulet)
    if (scope === 'summon') return sm
    return main
  }
  // 相手: 隠れている・オーラのあるユニットは、能力の対象にならない
  const main = enemiesOf(state, source).filter(abilityTargetable)
  const sm = enemiesSummonsOf(state, source)
  if (scope === 'main') return main
  if (scope === 'follower') return [...main, ...sm.filter((u) => !u.isAmulet && abilityTargetable(u))]
  if (scope === 'unit') return [...main, ...sm.filter(abilityTargetable)]
  if (scope === 'mainAmulet') return enemyOneList(state, source)
  if (scope === 'enemyUnits') return enemyUnitsOf(state, source)
  return main
}

function resolveTargets(state, source, key, ctx) {
  const rng = ctx.opts?.rng || Math.random
  const onlyFilter = ctx.only ? filterOf(ctx.only, EFFECT_FILTER_KEYS) : {} // ランダムに選ぶ前に、候補をしぼる
  const keep = (u) => matchUnit(u, onlyFilter)
  const randomOf = (list0) => { const list = list0.filter(keep); return list.length ? [list[Math.floor(rng() * list.length)]] : [] }
  const T = TARGETS[key]
  const chosenId = ctx.chosenMap ? ctx.chosenMap[key] : ctx.chosen // 選ぶ効果が2つ以上あるときは、対象ごとに選んだものを覚えている(chosenMap)
  if (T) {
    const eff = { followers: ctx.followers, units: ctx.units }
    let scope = T.scope
    if (T.charsOnly && ctx.only?.charsOnly) scope = 'main'
    let pool = poolOf(state, source, T.side, T.pool || scope, eff)
    if (T.only === 'summon') pool = pool.filter((u) => u.field === 'summon')
    if (T.other) pool = pool.filter((u) => u !== source && u.uid !== source.uid)
    if (T.exclude && ctx.chosenMap?.[T.exclude]) pool = pool.filter((u) => u.uid !== ctx.chosenMap[T.exclude]) // 1体目に選んだものは、2体目には選べない
    switch (T.pick) {
      case 'all': return pool
      case 'minHp': { const l = pool.filter(keep); const lo = Math.min(...l.map((u) => u.hp)); return l.filter((u) => u.hp === lo) }
      case 'random': return randomOf(pool)
      case 'topAtk': { const l = pool.filter(keep); const top = Math.max(...l.map((u) => u.atk)); return randomOf(l.filter((u) => u.atk === top)) }
      case 'weakest': {
        if (chosenId) return [getUnit(state, chosenId)].filter((u) => u?.alive) // 破壊されたユニットは対象にしない
        return [[...pool].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]].filter(Boolean)
      }
      case 'chosenRandom':
        return chosenId ? [getUnit(state, chosenId)].filter((u) => u?.alive) : randomOf(T.side === 'enemy' ? lureFilter(pool) : pool)
      case 'chosen': {
        if (chosenId) { // 選ぶ段階で候補が決まっている。召喚物・アミュレットも選べるので、広い範囲から探す
          const wide = T.scope === 'auto' ? poolOf(state, source, T.side, 'unit', eff) : pool
          return wide.filter((u) => u.alive && (u.uid === chosenId && u.uid !== source.uid || (!T.other && u.uid === chosenId))) // wide は生存しているものだけだが、念のため
        }
        return (T.side === 'enemy' ? lureFilter(pool) : pool).slice(0, 1) // 選ばれなかった(CPUの読み・テストなど)ときは先頭の1体
      }
    }
  }
  const alliesMain = alliesOf(state, source)
  switch (key) {
    case 'self': return [source]
    case 'opponent': return ctx.other && ctx.other.alive ? [ctx.other] : []
    // 【最も近い味方1体】(target: 'nearestAlly')
    //   効果が働いた時点(このキャラが行動中)で、自分以外の場のキャラ(召喚物・アミュレットは含まない)のうち、
    //   いまの行動値(curAV)が最も小さい1体。同じ行動値なら、場の並びで先の1体。味方がいなければ何もしない
    case 'nearestAlly': {
      const others = alliesMain.filter((u) => u !== source && u.uid !== source.uid)
      return [[...others].sort((a, b) => a.curAV - b.curAV)[0]].filter(Boolean)
    }
    case 'entered': return ctx.other && ctx.other.alive ? [ctx.other] : [] // 「味方が場に出たとき」の、出てきたキャラ
    default: return []
  }
}

function statLabel(stat) {
  return { atk: '攻撃力', mag: '魔力', def: '防御力', spd: '速度', critRate: 'クリティカルレート', critDmg: 'クリティカルダメージ', dmgResist: '耐性値', dmgUp: '与ダメージ' }[stat] || stat
}

// クレストを置く(最大5つ、同名は置けない)
// 信仰(クレストエリアにある、faith: true のクレスト)が持つ「選ぶ【モード】の数+N」の合計
const faithModeExtra = (state, team) => state.crests[team].filter((c) => c.faith).reduce((n, c) => n + c.passives.reduce((m, p) => m + (p.modeExtra || 0), 0), 0)
function placeCrest(state, source, def, onEnemy = false) {
  const holder = onEnemy ? (source.team === 'A' ? 'B' : 'A') : source.team // onEnemy: 相手がこのクレストを持つ
  const area = state.crests[holder]
  if (area.length >= CREST_MAX) {
    state.log.push(`クレストは${CREST_MAX}つまでしか置けない(【${def.name}】は置けなかった)`)
    return
  }
  if (area.some((c) => c.name === def.name)) {
    state.log.push(`同名のクレスト【${def.name}】は置けない`)
    return
  }
  const crest = JSON.parse(JSON.stringify(def))
  crest.passives = crest.passives || []
  crest.countdown = def.countdown ?? null
  crest.sourceUid = onEnemy ? null : source.uid // 相手に置くクレストは、持つ側の生きているキャラが効果を出す役になる
  crest.team = holder
  crest.ownerSpd = source.spd // 持ち主が倒れたあとは、この速度で行動バーに並ぶ
  crest.slot = null
  crest.originDef = source.charDef // 置いたキャラの元の定義(「置いたキャラと同じキャラを召喚」のため)
  area.push(crest)
  state.log.push(`クレスト【${def.name}】を置いた`)
  emit(state, 'crest', { team: holder, name: def.name }) // 置かれた(演出と音は、この出来事で流す)
  if (def.formation) { state.formations[holder] = { ...def.formation }; state.log.push(`${holder === 'A' ? '自分' : '相手'}の編成が【${def.formation.name}】になった`) } // 【〇〇編成】: 「ランダムなユニットを配置する」は、この編成のユニットから選ぶ
  if (def.fateVictory && state.fate?.[holder]?.kind === 'reaper') { state.fate[holder].kind = 'victory'; state.log.push(`${holder === 'A' ? '自分' : '相手'}のタイムラインの死神ユニットが勝利ユニットに変身した`) } // 行動値はそのまま
}

export const placeCrestForTest = (state, source, def) => { placeCrest(state, source, def); recalc(state) } // テスト用: 進化を待たずにクレストを置く
// 墓場(チーム共有): ユニットが破壊されたとき +1(11/28。被弾時の増加は廃止)
const GRAVE_PER_DEATH = 1
// ユニットの絞り込み: filter: { name, type, class, field, follower, keyword, minSpd(いまの速度がこれ以上), damaged(ダメージを受けている=HPが最大HP未満) }(書いたものすべてに合うユニットだけ)
//   効果の filter は「対象」を、パッシブの filter は「出た / 倒れたユニット(ctx.other)」を絞る。
//   古い書き方(効果: onlyName / onlyType / onlyClass / onlyField、パッシブ: enterName / enterType / enterFollower / deathKeyword)も、同じ filter として読む
//   新しい絞り込みを足すときは、matchUnit に1行足すだけ
const EFFECT_FILTER_KEYS = { onlyName: 'name', onlyType: 'type', onlyClass: 'class', onlyField: 'field' }
const PASSIVE_FILTER_KEYS = { enterName: 'name', enterType: 'type', enterFollower: 'follower', deathKeyword: 'keyword' }
function filterOf(obj, keys) {
  const f = { ...(obj.filter || {}) }
  for (const [k, to] of Object.entries(keys)) if (obj[k] != null && obj[k] !== false) f[to] = obj[k]
  return f
}
const matchUnit = (u, f) => !!u
  && (!f.name || u.name === f.name)
  && (!f.notName || u.name !== f.notName) // この名前以外
  && (!f.type || hasType(u, f.type))
  && (!f.class || u.class === f.class)
  && (!f.field || u.field === f.field) // 'main' = 場のキャラクターだけ / 'summon' = 召喚物(アミュレットも)だけ
  && (!f.follower || !u.isAmulet) // フォロワー(キャラ + 召喚物。アミュレットは含まない)
  && (!f.keyword || hasKw(u, f.keyword))
  && (!f.minSpd || u.spd >= f.minSpd)
  && (!f.damaged || (u.alive && u.hp < u.maxHp))
  && (f.maxAtk == null || u.atk <= f.maxAtk) // 攻撃力が○以下
const hasFilter = (f) => Object.keys(f).length > 0

// 効果に払うコスト(足りなければ、その効果は働かない)。新しいコストは、COSTS に1つ足すだけ
//   quietShort: 足りないときに、ログを出さない / unit: ログに出す単位
const COSTS = {
  earthCost: { name: '土の秘術', unit: '土の印', quietShort: true, have: (st, team) => st.earth[team], pay: (st, src, n) => addEarth(st, src.team, src, -n) },
  graveCost: { name: 'ネクロマンス', unit: '墓場', have: (st, team) => st.graveyard[team], pay: (st, src, n) => { st.graveyard[src.team] -= n } },
}
const COST_KEYS = Object.keys(COSTS)
function payCosts(state, source, e) {
  const need = COST_KEYS.filter((k) => e[k])
  for (const k of need) { // 先に、すべて足りるか確かめる(一部だけ払って失敗、をなくす)
    const c = COSTS[k]
    if (c.have(state, source.team) < e[k]) { if (!c.quietShort) state.log.push(`${c.unit}が足りないので、【${c.name}_${e[k]}】は働かなかった`); return false }
  }
  for (const k of need) {
    const c = COSTS[k]
    c.pay(state, source, e[k])
    state.log.push(`【${c.name}_${e[k]}】${c.unit}を${e[k]}消費(${c.have(state, source.team)})`)
  }
  return true
}

// 「〜1つにつき、効果がその分だけ増える」: 数えるもの(COUNTERS)× 1つあたりの量。効果に per* を書く(キー名 → 数えるもの)
//   perEarth(土の印)/ perGraveyard(墓場)/ perCombo(コンボ)/ perFollower(自分の場のフォロワー数)/ perBoost(スペルブーストされた回数)/ perType(タイプの数。1つあたりは perTypeFlat)
//   新しく数えるものを足すときは、COUNTERS に1行と PER_KEYS に1行足すだけ
const COUNTERS = {
  earth: (state, src) => state.earth[src.team],
  graveyard: (state, src) => state.graveyard[src.team],
  combo: (state, src) => comboOf(state, src),
  follower: (state, src) => state.units.filter((u) => u.alive && !u.isAmulet && u.team === src.team).length,
  boost: (state, src) => src.boost || 0,
  otherUnit: (state, src) => state.units.filter((u) => u.alive && u.team === src.team && u.uid !== src.uid).length, // 自分の場の他のユニット(キャラ・召喚物・アミュレット)の数
  type: (state, src, e) => typeCount(state, src, e.perType),
}
const PER_KEYS = { perEarth: 'earth', perGraveyard: 'graveyard', perCombo: 'combo', perFollower: 'follower', perBoost: 'boost', perOtherUnit: 'otherUnit' }
// skip: 数えない per キー(バフの perGraveyard は、割合(pct)のほうに足すため、flat では数えない)
function perAmount(state, src, e, skip = []) {
  let sum = 0
  for (const [key, of] of Object.entries(PER_KEYS)) if (e[key] && !skip.includes(key)) sum += e[key] * COUNTERS[of](state, src, e)
  if (e.perType) sum += (e.perTypeFlat ?? 1) * COUNTERS.type(state, src, e)
  return sum
}
const graveBonus = (state, source, e) => (e.perGraveyard || 0) * COUNTERS.graveyard(state, source) // バフの割合(pct)に足す墓場の分

// 自分のユニットが場で消滅したとき(trigger: 'allyVanish')。消滅したもの自身は働かない
function fireAllyVanish(state, u) {
  for (const a of inFireOrder(state.units.filter((x) => x.alive && x.team === u.team && x.uid !== u.uid))) fire(state, 'allyVanish', a, { other: u })
}

// 消滅させる: 破壊でも「場を離れる」でもない。墓場にも倒された記録にも入らず、ラストワードや味方の戦闘不能の能力も働かない
function vanishUnit(state, u, log = true, blast = false, vfx = null, from = null) {
  if (!u.alive) return
  u.alive = false; u.deathHandled = true; u.hp = 0; u.vanished = true // 消滅したものは、蘇生できない
  u.buffs = []; u.armor = 0; u.barrier = 0; u.stealth = false
  if (log) state.log.push(`${u.name}は消滅した`)
  emit(state, 'vanish', { target: u.uid, ...(blast ? { blast: true } : {}), ...(vfx ? { fx: vfx } : {}), ...(vfx && from ? { from } : {}) }) // fx: 能力ごとの専用演出の名前(例: 'odin') // from: 能力を使ったユニットの uid(演出が、そこから相手へ向かうため) // blast: アルビオンバハムートの爆発の動画が、上に重なる
  fireAllyVanish(state, u)
}

// 土の印: 数は【土の印】アミュレット自身が持つ(earthCount)。チームの合計(state.earth)は、場の土の印アミュレットの合計
const earthAmulets = (state, team) => state.units.filter((x) => x.alive && x.team === team && x.field === 'summon' && hasKw(x, 'earthSign'))
function syncEarth(state) {
  for (const t of ['A', 'B']) state.earth[t] = earthAmulets(state, t).reduce((n, u) => n + (u.earthCount || 0), 0)
}
// 証拠: 数は【証拠】アミュレット自身が持つ(evidenceCount)。チームの合計(state.evidence)は、場の証拠アミュレットの合計(合算)
const evidenceAmulets = (state, team) => state.units.filter((x) => x.alive && x.team === team && x.field === 'summon' && hasKw(x, 'evidence'))
function syncEvidence(state) {
  for (const t of ['A', 'B']) state.evidence[t] = evidenceAmulets(state, t).reduce((n, u) => n + (u.evidenceCount || 0), 0)
}
// 自分の場の証拠を増やす(+)・減らす(-)。減らすときは、これ(source)が証拠を持っていればそれから、なければ左から順に。0になった証拠アミュレットは消滅する
function addEvidence(state, team, source, amount) {
  const list = evidenceAmulets(state, team)
  if (!list.length) return false
  const am = source && list.includes(source) ? source : list[0]
  am.evidenceCount = Math.max(0, (am.evidenceCount || 0) + amount)
  if (am.evidenceCount <= 0) vanishUnit(state, am)
  syncEvidence(state)
  return true
}
// 土の印を増やす(+)・減らす(-)。アミュレットがなければ、増やすときだけ新しく出す(出せなければ働かない)。0になったらアミュレットは消滅する
function addEarth(state, team, source, amount) {
  let am = earthAmulets(state, team)[0]
  if (!am) {
    if (amount <= 0) return false
    am = summon(state, source, EARTH_SHARD)
    if (!am) return false
  }
  am.earthCount = Math.max(0, (am.earthCount || 0) + amount)
  if (am.earthCount <= 0) vanishUnit(state, am)
  syncEarth(state)
  return true
}
// 土の印アミュレットを召喚する(増やす効果とは別): 新しいものが先に出て(満員でも例外で上限を超えて出られる)、すでにあったものは消滅し、その数が新しいほうに足される
function summonEarth(state, source, amount) {
  if (!(amount > 0)) return null
  const olds = earthAmulets(state, source.team)
  const nu = summon(state, source, EARTH_SHARD, { overflow: true })
  if (!nu) return null
  let total = amount
  for (const o of olds) { total += o.earthCount || 0; if (o.uid === state.active && state.activeKind !== 'accel') state.handoff = nu.uid; vanishUnit(state, o) }
  nu.earthCount = total
  for (const o of olds) emit(state, 'merge', { target: nu.uid, from: o.uid, kind: 'earth', count: total }) // 古い土の印の光が、新しいほうへ飛ぶ演出
  if (olds.length) state.log.push(`土の印アミュレットが1つにまとまった(土の印 ${total})`)
  recalc(state)
  syncEarth(state)
  return nu
}

// 蘇生【リアニメイト_N】: 自分の倒れた(消滅していない)キャラクター・召喚物のうち、速度がNのものからランダムに1体を蘇生する。
// 元いた場所(場のキャラ / 召喚物フィールド)に、入場直後の状態で戻る。召喚物フィールドが満員のときは、召喚物は選ばれない
function reanimate(state, source, speed, opts) {
  const rng = opts?.rng || Math.random
  const full = summonsOf(state, source).length >= seasonSummonMax(state, source.team, SUMMON_MAX)
  // 蘇生できるのは、破壊されたフォロワー(キャラクター・召喚物。アミュレットは含まない)のうち、元の速度(base.spd)がちょうど speed のもの
  const cands = state.units.filter((u) => !u.alive && !u.vanished && !u.isAmulet && u.team === source.team && Math.round(u.base.spd) === speed && !(u.field === 'summon' && full))
  if (!cands.length) { state.log.push(`【リアニメイト_${speed}】蘇生できるものがいなかった`); return null }
  const old = cands[Math.floor(rng() * cands.length)]
  const idx = state.units.indexOf(old)
  const u = makeUnit(old.charDef, old.team, 0, old.field, old.uid)
  applyClassTrait(u, state.classTrait?.[old.team])
  state.units[idx] = u
  emit(state, 'summon', { target: u.uid, name: u.name, team: u.team, amulet: !!u.isAmulet })
  state.log.push(`【リアニメイト_${speed}】${u.name}が蘇生した`)
  for (const a of inFireOrder(state.units.filter((x) => x.alive && x.team === u.team && x.uid !== u.uid))) fire(state, 'allyEnter', a, { other: u })
  fireCrestsOnEnter(state, u)
  seasonEnter(state, u) // シーズン補正
  recalc(state)
  fire(state, 'onEnter', u, {})
  return u
}

// 新しい【証拠】アミュレット(last)が出たとき: 場にある、ほかの【証拠】アミュレットを消滅させ、その証拠の数をすべて last にうつす(消滅 → 証拠が増える、の順)
function consolidateEvidence(state, last) {
  const evOlds = evidenceAmulets(state, last.team).filter((x) => x.uid !== last.uid)
  if (!evOlds.length) return
  let total = last.evidenceCount || 0
  for (const o of evOlds) { total += o.evidenceCount || 0; if (o.uid === state.active && state.activeKind !== 'accel') state.handoff = last.uid; vanishUnit(state, o) }
  last.evidenceCount = total
  for (const o of evOlds) emit(state, 'merge', { target: last.uid, from: o.uid, kind: 'evidence', count: total }) // 数が増える演出
  state.log.push(`証拠アミュレットが1つにまとまった(証拠 ${total})`)
  syncEvidence(state)
}
// 召喚: 召喚物フィールド(最大5体)に出す。満員なら出せない(opts.overflow があるときだけ、上限を超えて出られる)
// コピーの召喚: 元のカードの数値ではなく、召喚親(コピー元)の「現在のステータス」(攻撃力・防御力・速度・体力)を引き継ぐ
const inheritStats = (src, def) => ({ ...def, stats: { ...def.stats, atk: Math.max(0, Math.round(src.atk)), def: Math.max(0, Math.round(src.def)), spd: Math.max(1, Math.round(src.spd)), hp: Math.max(1, Math.round(src.hp)) } })
function summon(state, source, def, opts = {}) {
  const isEvidence = (def.passives || []).includes('evidence') // 【証拠】アミュレット: 場にすでにあれば、新しいものに1つにまとまる(古いものは消滅するので、満員でも出せる)
  const evOlds = isEvidence ? evidenceAmulets(state, source.team) : []
  if (!opts.overflow && !evOlds.length && summonsOf(state, source).length >= seasonSummonMax(state, source.team, SUMMON_MAX)) {
    state.log.push(`召喚物フィールドが満員で、${def.name}は出せなかった`)
    return null
  }
  state.summonSeq += 1
  const u = makeUnit(def, source.team, 0, 'summon', `${source.team}s${state.summonSeq}`)
  applyClassTrait(u, state.classTrait?.[source.team])
  state.units.push(u)
  noteEntered(state, u)
  if (!u.isAmulet) (state.summonedCount ||= { A: 0, B: 0 })[u.team] += 1 // 自分のフォロワーが召喚された回数(【支援】の条件 summonedAtLeast)
  emit(state, 'summon', { target: u.uid, name: def.name, team: u.team, amulet: !!u.isAmulet }) // amulet: 効果音を、フォロワーの「ドォーン」でなくアミュレット用にするため
  if (evOlds.length) {
    if (opts.defer) state.evidencePending = u // 複数を一気に召喚するとき: 全員が出てから(afterEnter の頭で)、最後に出たもの以外を消滅させ、最後に出たものの証拠を増やす
    else consolidateEvidence(state, u)
  }
  state.log.push(state.casting ? `スペル【${state.casting}】で${def.name}を${u.isAmulet ? '設置' : '召喚'}した` : `${source.name}は${def.name}を${u.isAmulet ? '設置' : '召喚'}した`)
  if (opts.defer) return u // 複数を一気に召喚するとき: 全員が出てから、場に出たときの能力・付与を働かせる(afterEnter)
  afterEnter(state, u)
  checkSupportOnSummon(state, u.team, opts) // 【支援】の「召喚されたとき」(when: 'summoned')。召喚回数がそろった、その場で直接召喚する
  return u
}

// 場に出たあとの処理: クレストによる付与・味方の【場に出たとき】・自分の【場に出たとき】
function afterEnter(state, u) {
  if (state.evidencePending) { const l = state.evidencePending; state.evidencePending = null; if (l.alive) consolidateEvidence(state, l) } // 一気に出た【証拠】アミュレット: 最後に出たもの以外を消滅させ、最後に出たものの証拠を増やす
  // クレストの onEnter: 自分のチームの(指定のタイプの)キャラが場に出たとき、キーワード能力(疾走など)を持つ
  for (const crest of state.crests[u.team]) {
    const oe = crest.onEnter
    if (oe && (oe.atk || oe.hp) && !(oe.type && !hasType(u, oe.type))) { // atk / hp: 場に出たユニットの攻撃力・体力が増減する(マイナスは「-100/-100」)
      if (oe.atk) u.buffs.push({ stat: 'atk', pct: 0, flat: oe.atk, turns: null })
      state.log.push(`【${crest.name}】の効果で、${u.name}は${oe.atk >= 0 ? '+' : ''}${oe.atk || 0}/${(oe.hp || 0) >= 0 ? '+' : ''}${oe.hp || 0}する`)
      if (oe.log) noteAbility(state, 'クレスト', `クレスト：${crest.name}`, '', crest.desc, crest.team, oe.log, `crest:${crest.team}:${crest.name}`, true)
      if (oe.hp) { if (oe.hp < 0) loseHpOf(state, u, -oe.hp, null); else changeMaxHp(state, u, oe.hp, null); if (!u.alive) resolveDeaths(state) } // hp: マイナスは現在HPの減少、プラスは最大HPの増加
    }
    if (!oe || (oe.type && !hasType(u, oe.type)) || !oe.gainKeyword || u.keywords.includes(oe.gainKeyword)) continue
    u.keywords.push(oe.gainKeyword)
    state.log.push(`【${crest.name}】の効果で、${u.name}は【${KEYWORDS[oe.gainKeyword]?.label || oe.gainKeyword}】を持つ`)
    if (oe.log) noteAbility(state, 'クレスト', `クレスト：${crest.name}`, '', crest.desc, crest.team, oe.log, `crest:${crest.team}:${crest.name}`, true) // 左のログ(oe.log があるときだけ)
  }
  // 自分の場の「味方が場に出たとき」(enterType があれば、そのタイプのキャラが出たときだけ)
  for (const a of inFireOrder(state.units.filter((x) => x.alive && x.team === u.team && x.uid !== u.uid))) fire(state, 'allyEnter', a, { other: u })
  fireCrestsOnEnter(state, u)
  seasonEnter(state, u) // シーズン補正
  recalc(state)
  fire(state, 'onEnter', u, {}) // 【場に出たとき】: ファンファーレ(最初の自分のターン開始時)とは違い、出た瞬間に働く
}

// 選択が必要な効果(choose: true)の、選べる対象の一覧
function candidatesOf(state, source, e, ctx = {}) {
  const key = e.target || 'self'
  const T = TARGETS[key]
  let list
  if (T && (T.pick === 'chosen' || T.pick === 'chosenRandom' || T.pick === 'weakest')) {
    // 選べる範囲: cand があればそれ(allyOne はフォロワーまで)、なければ scope と同じ。enemyOne は、フォロワーの能力なら召喚物も、そうでなければ場のキャラ + アミュレット
    const cand = T.cand === 'mainAmulet' ? (e.followers ? 'follower' : 'mainAmulet') : T.cand || T.scope
    list = poolOf(state, source, T.side, cand, e)
    if (T.pool && !T.cand) list = poolOf(state, source, T.side, T.pool, e)
    if (T.other) list = list.filter((u) => u.uid !== source.uid)
    if (T.exclude && ctx.chosenMap?.[T.exclude]) list = list.filter((u) => u.uid !== ctx.chosenMap[T.exclude])
    if (T.side === 'enemy') list = lureFilter(list)
  } else list = resolveTargets(state, source, key, { followers: e.followers, units: e.units })
  const f = filterOf(e, EFFECT_FILTER_KEYS)
  return hasFilter(f) ? list.filter((u) => matchUnit(u, f)) : list
}

// summon の randomPool: { rotation: 'ローテーションの名前' または formation: true(いまの【〇〇編成】), notName?: 'この名前以外' } → 実装されているそのローテーションのキャラ(トークン・アミュレット以外)から、1体ごとにランダムに召喚する。
//   count: 'destroyed' なら、ここまでの効果で破壊した数だけ(「破壊した数だけランダムなユニットを配置する」)
function expandPool(e, ctx, state, source) {
  const rp = e.randomPool
  const rot = rp.formation ? state.formations?.[source.team]?.rotation : rp.rotation // formation: true → いまの【〇〇編成】のローテーション
  const pool = !rot ? [] : CHAR_POOL.filter((c) => !c.token && !c.amulet && c.rotation === rot && (!rp.notName || c.name !== rp.notName))
  return { ...e, randomUnits: pool, count: e.count === 'destroyed' ? (ctx.destroyed || 0) : e.count, ...(pool.length ? {} : { count: 0 }) }
}
// 候補が0体 → 何もしない / 1体 → 自動で選ぶ / 2体以上 → state.pending に残して、選ばれるまで待つ(ファンファーレのときだけ)
// 効果をひとまとまり(能力の効果すべて)で行う間は、【ダメージを受けて破壊されなかったとき】を働かせず、最後にまとめて働かせる
// (「全体に200を3回」のような途中に、能力の表示と反撃が割り込んで、演出のテンポが切れないように)
function runEffects(state, source, effects, ctx = {}) {
  if (state.deferSurvive) return runEffectsInner(state, source, effects, ctx) // すでに、外側のひとまとまりの中
  state.deferSurvive = []
  try { return runEffectsInner(state, source, effects, ctx) } finally {
    const q = state.deferSurvive; state.deferSurvive = null
    flushDeferredHits(state, q)
  }
}
function runEffectsInner(state, source, effects, ctx = {}) {
  // repeat: n … 同じ効果を n 回行う(COSTS のコスト(土の印・墓場)は、最初の1回だけ払う。対象は毎回選び直す)
  if (effects.some((x) => x.repeat > 1)) effects = effects.flatMap((x, gi) => (x.repeat > 1 ? Array.from({ length: x.repeat }, (_, i) => ({ ...x, repeat: undefined, repGroup: `${gi}`, ...(i > 0 ? Object.fromEntries(COST_KEYS.map((k) => [k, undefined])) : null) })) : [x]))
  if (ctx.multi === undefined) ctx = { ...ctx, multi: effects.filter((x) => x.choose).length > 1 } // 「味方1体と相手1体を選ぶ」のように、選ぶ効果が2つ以上あるとき
  let skipGroup = null // コストが払えなかった repeat の組は、残りも行わない
  for (let idx = 0; idx < effects.length; idx++) {
    const e = effects[idx].type === 'summon' && effects[idx].randomPool ? expandPool(effects[idx], ctx, state, source) : effects[idx]
    if (e.repGroup != null && e.repGroup === skipGroup) continue
    if (e.condition && !(e.condition.liberation && ctx.liberation !== undefined ? ctx.liberation && checkCond(state, source, { ...e.condition, liberation: false }) : checkCond(state, source, e.condition))) continue // 特性の効果の【解放奥義】は、使う時点のゲージで見る(使ったぶんでゲージが1増えるため。doTrait の liberationNow)
    if (e.everyTurns > 1 || e.everyTurns === 1) { // 「Nターンに1回」: 自分のターンが来るたびに数えて、N回に1回だけ働く(最初の1回目から働く)
      source.everyCnt = source.everyCnt || {}
      const key = e.everyKey ?? idx
      const n = source.everyCnt[key] || 0
      source.everyCnt[key] = n + 1
      if (n % e.everyTurns !== 0) continue
    }
    if (!(e.type === 'mode' && ctx.mode !== undefined) && !payCosts(state, source, e)) { // (モードを選んだあとの再開では、コストは払い済み)
      skipGroup = e.repGroup ?? null; continue } // コスト(土の印・墓場)が払えないときは、働かない(対象を選ぶ効果とは組み合わせない: 選んだあとの再開で二重に消費するため)
    if (e.timesPerType && !ctx.noRepeat) { // 「自分の場の〇〇タイプの数だけ、この効果を繰り返す」(対象は毎回選び直す)
      const n = typeCount(state, source, e.timesPerType)
      state.log.push(`${e.timesPerType}タイプが${n}体なので、${n}回行う`)
      for (let i = 0; i < n; i++) runEffects(state, source, [{ ...e, timesPerType: undefined }], { ...ctx, noRepeat: true })
      continue
    }
    if (e.optional) { // 「追加でMPを消費すると〜」のように、使うかどうかを選べる効果
      if (ctx.answer === undefined) {
        if (e.mpCost && state.mp[source.team] < e.mpCost) { state.log.push(`MPが足りないので、追加の効果はなし`); continue }
        if (ctx.allowPending) {
          state.pending = { uid: source.uid, effects: effects.slice(idx), candidates: ['yes', 'no'], confirm: true, prompt: e.prompt || '追加の効果を使いますか?', trigger: ctx.trigger || null, nextPassive: ctx.nextPassive ?? null, spell: !!ctx.spell, spellName: ctx.spellName || state.casting || null }
          state.log.push(`${source.name}の効果: ${state.pending.prompt}`)
          recalc(state)
          return
        }
      } else {
        const ans = ctx.answer
        ctx = { ...ctx, answer: undefined }
        if (ans === 'no') continue
      }
    }
    const chosenNow = ctx.multi ? ctx.chosenMap?.[e.target] : ctx.chosen
    if (e.choose && !chosenNow && ctx.allowPending) {
      const cands = candidatesOf(state, source, e, ctx)
      if (cands.length === 0) { state.log.push(`${source.name}の効果の対象がいなかった`); continue }
      if (cands.length > 1) {
        // 選んでもらうために止まる(残りの効果と、あとに続くパッシブは、選ばれたあとに続けて行う)
        state.pending = { uid: source.uid, effects: effects.slice(idx), candidates: cands.map((u) => u.uid), key: e.target, multi: !!ctx.multi, chosenMap: ctx.chosenMap || null, trigger: ctx.trigger || null, nextPassive: ctx.nextPassive ?? null, spell: !!ctx.spell, spellName: ctx.spellName || state.casting || null }
        state.log.push(`${source.name}の効果: 対象を選んでください`)
        recalc(state)
        return
      }
      ctx = { ...ctx, chosen: cands[0].uid, ...(ctx.multi ? { chosenMap: { ...ctx.chosenMap, [e.target]: cands[0].uid } } : {}) } // 1体だけなら自動で選ぶ
    }

    if (e.type === 'pick') continue // 対象を選ぶだけ(選んだものは、このあとの効果の target が、そのまま使う)。選ぶ範囲に絞り込みがかからないよう、絞り込み(onlyType など)は、あとの効果に書く

    if (e.type === 'spendMp') { // MPを好きな数(0〜いまのMP)だけ消費する。消費した数Xは、あとの効果の perMpSpent(damage)で使う
      let x = ctx.mpSpent
      if (x === undefined) {
        const have = state.mp[source.team]
        if (ctx.allowPending && have > 0) {
          state.pending = {
            uid: source.uid, effects: effects.slice(idx), candidates: Array.from({ length: have + 1 }, (_, i) => `mode${i}`), mpPick: true,
            modes: Array.from({ length: have + 1 }, (_, i) => ({ name: `MP${i}`, desc: i === 0 ? '消費しない' : '' })), prompt: e.prompt || '消費するMPの数を選んでください',
            trigger: ctx.trigger || null, nextPassive: ctx.nextPassive ?? null, spell: !!ctx.spell,
          }
          state.log.push(`${source.name}の効果: 消費するMPを選んでください`)
          recalc(state)
          return
        }
        x = have // 選べない場面(CPUの先読みなど)は、あるだけ消費する
      }
      state.mp[source.team] -= x
      state.log.push(`MPを${x}消費した`)
      ctx = { ...ctx, mpSpent: x }
      continue
    }
    if (e.type === 'copyPick') { // 手持ちのアーティファクト・自分の場のフォロワーから、合わせて max 体まで選び、そのコピーを召喚する
      const team = source.team
      const taken = ctx.copyTaken || []
      const opts = []
      for (const a of state.artifacts[team]) if (!a.def.noField && !(e.handOnly && a.def.amulet) && a.cost <= (e.maxCost ?? 99)) opts.push({ key: `art:${a.slot}`, name: `[手持ち] ${a.name}`, def: a.def })
      if (!e.handOnly) for (const u of state.units) if (u.alive && u.team === team && !u.isAmulet) opts.push({ key: `unit:${u.uid}`, name: `[場] ${u.name}`, def: u.charDef })
      const left = opts.filter((o) => !taken.includes(o.key))
      if (!ctx.copyStop && taken.length < (e.max ?? 2) && left.length && ctx.allowPending) {
        state.pending = {
          uid: source.uid, effects: effects.slice(idx), candidates: [...left.map((_, i) => `mode${i}`), `mode${left.length}`],
          modes: [...left.map((o) => ({ name: o.name, desc: '' })), { name: 'やめる', desc: '選ぶのをここまでにする' }], prompt: `コピーするものを選んでください(あと${(e.max ?? 2) - taken.length}体まで)`,
          copy: { taken, keys: left.map((o) => o.key) }, trigger: ctx.trigger || null, nextPassive: ctx.nextPassive ?? null, spell: !!ctx.spell, spellName: ctx.spellName || state.casting || null,
        }
        state.log.push(`${source.name}の効果: コピーするものを選んでください`)
        recalc(state)
        return
      }
      for (const key of taken) { // 選んだものを、1体ずつコピーして召喚する(コピーは「自身の行動終了後の相手のターン終了時、これを破壊。」を持つ)
        const o = opts.find((x) => x.key === key)
        if (!o) continue
        const def = { ...o.def, token: true, passives: [...(o.def.passives || []), ...(e.grant || [])] }
        summon(state, source, def)
      }
      ctx = { ...ctx, copyTaken: undefined, copyStop: undefined }
      continue
    }
    if (e.type === 'discardPick') { // 自分の場・手持ちのユニットを1つ選んで捨てる(選んだものは消える。自分自身は選べない)
      const team = source.team
      let key = ctx.discardKey
      const opts2 = []
      for (const a of state.artifacts[team]) opts2.push({ key: `art:${a.slot}`, name: `[手持ち] ${a.name}` })
      for (const u of state.units) if (u.alive && u.team === team && u.uid !== source.uid) opts2.push({ key: `unit:${u.uid}`, name: `[場] ${u.name}` })
      if (key === undefined) {
        if (!opts2.length) { state.log.push(`${source.name}の効果: 捨てられるものがなかった`); continue }
        if (ctx.allowPending) {
          state.pending = {
            uid: source.uid, effects: effects.slice(idx), candidates: opts2.map((_, i) => `mode${i}`),
            modes: opts2.map((o) => ({ name: o.name, desc: '' })), prompt: e.prompt || '捨てるものを1つ選んでください',
            discard: { keys: opts2.map((o) => o.key) }, trigger: ctx.trigger || null, nextPassive: ctx.nextPassive ?? null, spell: !!ctx.spell, spellName: ctx.spellName || state.casting || null,
          }
          state.log.push(`${source.name}の効果: 捨てるものを選んでください`)
          recalc(state)
          return
        }
        key = opts2[0].key
      }
      if (key && key.startsWith('art:')) {
        const slot = key.slice(4)
        const art = state.artifacts[team].find((x) => String(x.slot) === slot)
        if (art) { state.artifacts[team] = state.artifacts[team].filter((x) => x !== art); state.log.push(`手持ちの${art.name}を捨てた`) }
      } else if (key && key.startsWith('unit:')) {
        const tu = getUnit(state, key.slice(5))
        if (tu && tu.alive) { state.log.push(`${tu.name}を捨てた`); vanishUnit(state, tu) }
      }
      ctx = { ...ctx, discardKey: undefined }
      continue
    }
    if (e.type === 'mode') { // 【モード】1つ選んで、その能力が働く(選ぶまで待つ。選べない場面では先頭のモード)
      let pick = ctx.mode
      if (pick === undefined) {
        if (ctx.allowPending) {
          state.pending = {
            uid: source.uid, effects: effects.slice(idx), candidates: e.modes.map((_, i) => `mode${i}`),
            modes: e.modes.map((m) => ({ name: m.name, desc: m.desc || '' })), prompt: e.prompt || 'モードを1つ選んでください',
            trigger: ctx.trigger || null, nextPassive: ctx.nextPassive ?? null, spell: !!ctx.spell, spellName: ctx.spellName || state.casting || null,
          }
          state.log.push(`${source.name}の効果: モードを選んでください`)
          recalc(state)
          return
        }
        pick = 0
      }
      const m = e.modes[pick]
      if (m) {
        state.log.push(`モード【${m.name}】が働く`)
        if (ctx.spell && m.log) noteAbility(state, 'スペル', source.team === 'A' ? '自分' : '相手', ctx.spellName || state.casting || m.name, m.desc, source.team, m.log) // 選んだモードのログ(左のログ)
        if (!ctx.spell && m.log && ctx.trigger) noteAbility(state, TRIGGER_LABELS[ctx.trigger] ?? ctx.trigger, source.name, '', m.desc, source.team, m.log, source.uid) // 能力(パッシブ)のモード: 選んだモードのログ(能力側は log: false にしておく)
        runEffects(state, source, m.effects, { ...ctx, mode: undefined, chosen: undefined, allowPending: false })
      }
      if (m) {
        // 自分が【モード】を選んだとき(信仰値+1 など)
        if (!state.pending) for (const a of inFireOrder(state.units.filter((x) => x.alive && x.team === source.team && !x.isAmulet))) fire(state, 'allyMode', a, { other: source, opts: ctx.opts })
        if (!state.pending) fireCrests(state, source.team, 'allyMode', source, ctx.opts) // 信仰(クレスト)の【自分が【モード】を選んだとき】
        // 信仰「自分が選ぶ【モード】の数を+N」: ほかのモードを、続けてN個まで選ぶ(選んだものは、もう選べない)
        const extraLeft = e.extraLeft ?? faithModeExtra(state, source.team)
        const restIdx = e.modes.map((_, i) => i).filter((i) => i !== pick)
        if (extraLeft > 0 && restIdx.length) {
          if (ctx.allowPending || ctx.modeMore) {
            const nextE = { ...e, modes: restIdx.map((i) => e.modes[i]), extraLeft: extraLeft - 1, prompt: 'もう1つ、モードを選んでください' }
            state.pending = {
              uid: source.uid, effects: [nextE, ...effects.slice(idx + 1)], candidates: nextE.modes.map((_, i) => `mode${i}`),
              modes: nextE.modes.map((x) => ({ name: x.name, desc: x.desc || '' })), prompt: nextE.prompt,
              trigger: ctx.trigger || null, nextPassive: ctx.nextPassive ?? null, spell: !!ctx.spell, spellName: ctx.spellName || state.casting || null,
            }
            state.log.push(`${source.name}の効果: もう1つ、モードを選んでください`)
            recalc(state)
            return
          }
          for (const i of restIdx.slice(0, extraLeft)) { // 選べない場面では、先頭から順に
            state.log.push(`モード【${e.modes[i].name}】が働く`)
            runEffects(state, source, e.modes[i].effects, { ...ctx, mode: undefined, chosen: undefined, allowPending: false })
          }
        }
      }
      ctx = { ...ctx, mode: undefined, modeMore: undefined }
      continue
    }

    // チーム全体に関わる効果(対象を選ばない)
    if (e.type === 'spellCostUp') { // スペルのコストを amount だけ増やす(そのラウンドの終わりまで)。side: 'enemy' = 相手のスペル / 'ally' = 自分のスペル / 'all' = 両方
      for (const t of ['A', 'B']) {
        const mine = t === source.team
        if (e.side === 'all' || (e.side === 'ally' && mine) || ((e.side ?? 'enemy') === 'enemy' && !mine)) (state.spellCostMods[t] ||= []).push({ amount: e.amount ?? 1, round: state.round })
      }
      state.log.push(`${e.side === 'ally' ? '自分' : e.side === 'all' ? '両チーム' : '相手'}のスペルのコストが+${e.amount ?? 1}された(このラウンド終了時まで)`)
      continue
    }
    if (e.type === 'faithRule') { // 信仰(クレストエリアにある信仰のクレスト)に、新しい効果を足す(rule: 'modeExtra' = 自分が選ぶ【モード】の数を amount だけ増やす)。持ち主のキャラがいなくなっても、続く
      const fc = state.crests[source.team].find((c) => c.faith)
      if (fc && e.rule === 'modeExtra') {
        fc.passives.push({ name: '信仰', trigger: 'faithRule', modeExtra: e.amount ?? 1, desc: `自分が選ぶ【モード】の数を+${e.amount ?? 1}する。`, effects: [] })
        state.log.push(`${fc.name}に「自分が選ぶ【モード】の数を+${e.amount ?? 1}する。」が足された`)
        noteAbility(state, '信仰', fc.name, '', `自分が選ぶ【モード】の数を+${e.amount ?? 1}する。`, source.team, `自分が選ぶ【モード】の数を+${e.amount ?? 1}する。`, `crest:${source.team}:${fc.name}`, true)
      } else state.log.push(`${source.name}の効果: 効果を足せる信仰がなかった`)
      continue
    }
    if (e.type === 'faith') {
      const next = Math.max(0, state.faith[source.team] + (e.amount ?? 1))
      state.log.push(`信仰値が${(e.amount ?? 1) >= 0 ? '+' : ''}${e.amount ?? 1}(${next})`)
      state.faith[source.team] = next
      continue
    }
    if (e.type === 'boostPick') { // 自分の【スペルブースト時】を持つキャラクター・スペルを1つ選んで、それを1回スペルブーストする
      const opts = []
      state.spells[source.team].forEach((sp) => { if (sp.onBoost) opts.push({ kind: 'spell', sp, name: `${sp.name}(いま X=${sp.x})`, desc: 'スペル' }) })
      state.units.forEach((u) => { if (u.alive && u.field === 'main' && u.team === source.team && (u.passiveObjs || []).some((p) => p.trigger === 'onBoost')) opts.push({ kind: 'unit', u, name: u.name, desc: 'キャラクター' }) })
      if (!opts.length) { state.log.push('スペルブーストできるものがなかった'); continue }
      let pick = ctx.mode
      if (pick === undefined) {
        if (opts.length > 1 && ctx.allowPending) {
          state.pending = {
            uid: source.uid, effects: effects.slice(idx), candidates: opts.map((_, i) => `mode${i}`),
            modes: opts.map((o) => ({ name: o.name, desc: o.desc })), prompt: e.prompt || 'スペルブーストするものを1つ選んでください',
            trigger: ctx.trigger || null, nextPassive: ctx.nextPassive ?? null, spell: !!ctx.spell,
          }
          state.log.push('スペルブーストするものを選んでください')
          recalc(state)
          return
        }
        pick = 0
      }
      const o = opts[pick] || opts[0]
      const n = (e.amount ?? 1) + witchBonus(state, source.team, 'boost', e.amount ?? 1)
      if (o.kind === 'spell') {
        state.boost[source.team] += n
        const sp = growSpell(state, source.team, o.sp, n)
      } else {
        boostUnit(state, o.u, n)
      }
      ctx = { ...ctx, mode: undefined }
      continue
    }
    if (e.type === 'boost' && e.target) { // 対象つき: 場のキャラ(と召喚物)それぞれが、ブーストされた回数を数える
      const n = (e.amount ?? 1) + witchBonus(state, source.team, 'boost', e.amount ?? 1)
      for (const t of resolveTargets(state, source, e.target, { ...ctx, followers: e.followers, units: e.units })) {
        boostUnit(state, t, n)
      }
      continue
    }
    if (e.type === 'boost') { // 対象なし: 手札(スペルセット)のスペルが、ブーストされた回数(チーム共通)
      const n = (e.amount ?? 1) + witchBonus(state, source.team, 'boost', e.amount ?? 1)
      state.boost[source.team] += n
      boostSpells(state, source.team, n, ctx.spell ? state.spells[source.team].find((x) => x.slot === state.castingSlot) || null : null) // 発動中のスペル自身は、ブーストされない
      boostFieldUnits(state, source.team, n)
      continue
    }
    if (e.type === 'earth') { // 土の印: 場の土の印の合計(チーム共通)。マイナスで消費(土の秘術)
      const amount = (e.amount ?? 1) + witchBonus(state, source.team, 'earth', e.amount ?? 1)
      // 場に土の印アミュレットがないときに増えるなら、先に「大地の魔片」を召喚して、そこに溜める(満員で出せなければ働かない)
      if (!addEarth(state, source.team, source, amount)) { state.log.push('土の印を溜める【土の印】アミュレットがないので、土の印は増えなかった'); continue }
      state.log.push(`土の印が${amount >= 0 ? '+' : ''}${amount}(${state.earth[source.team]})`)
      continue
    }
    if (e.type === 'clearCrests') { // 場(両チーム)のクレストをすべて消滅させる(消えるときのラストワードは働かない)
      let n = 0
      for (const t of ['A', 'B']) { n += state.crests[t].length; state.crests[t] = [] }
      state.log.push(n ? `場のクレスト${n}つが消滅した` : '消滅させるクレストがなかった')
      recalc(state)
      continue
    }
    if (e.type === 'reanimate') { // 蘇生(speed = リアニメイトの数値)
      reanimate(state, source, e.speed, ctx.opts)
      continue
    }
    if (e.type === 'evidence') { // 自分の場の証拠を増やす(+)・減らす(-)
      const amount = e.amount ?? -1
      if (!addEvidence(state, source.team, source, amount)) { state.log.push('場に証拠がなかった'); continue }
      state.log.push(`証拠が${amount >= 0 ? '+' : ''}${amount}(${state.evidence[source.team]})`)
      emit(state, 'evidence', { amount }) // 証拠の数が変わったことを、画面に見せる(数字が減ってから、次の演出に進む)
      continue
    }
    if (e.type === 'earthSummon') { // 土の印アミュレットを召喚する(amount = 新しいアミュレットの最初の数)
      summonEarth(state, source, e.amount ?? 1)
      continue
    }
    if (e.type === 'graveyard') {
      const amount = e.amount ?? 1
      const next = Math.max(0, state.graveyard[source.team] + amount)
      state.log.push(`墓場が${amount >= 0 ? '+' : ''}${amount}(${next})`)
      state.graveyard[source.team] = next
      continue
    }
    if (e.type === 'summon' && e.fromOwned && e.fromField) { // 自分の場のキャラクター(召喚物・アミュレットは除く)から、速度が コンボ数×10以下(最大10コンボ)のランダム1体と同名を召喚する
      const x = Math.min(e.maxCombo ?? 10, comboOf(state, source))
      const spd = x * (e.speedPerCombo ?? 10)
      const cands = state.units.filter((u) => u.alive && u.team === source.team && u.field === 'main' && !u.isAmulet && u.charDef && u.spd <= spd)
      if (!cands.length) { state.log.push(`コンボ${x}(速度${spd}以下)の場のキャラがいないので、召喚はなし`); continue }
      const rng = ctx.opts?.rng || Math.random
      const pick = cands[Math.floor(rng() * cands.length)]
      state.log.push(`コンボ${x}: 速度${spd}以下の場のキャラから${pick.name}が選ばれた`)
      summon(state, source, pick.charDef)
      continue
    }
    if (e.type === 'summon' && e.fromCatalog) { // 全カードのうち、条件(amulet / class / maxSpd)に合うものから、ランダムに count 種類を召喚する(トークン・テスト用を除く。満員なら出せない)
      const rng = ctx.opts?.rng || Math.random
      const w = e.fromCatalog
      const cands = (state.catalog || []).filter((c) => !c.token && !String(c.id).startsWith('test_') && (w.amulet == null || !!c.amulet === w.amulet) && (!w.class || c.class === w.class) && c.stats.spd <= (w.maxSpd ?? Infinity))
      let n = 0
      for (let i = 0; i < (e.count ?? 1) && cands.length; i++) {
        const c = cands.splice(Math.floor(rng() * cands.length), 1)[0]
        const nu = summon(state, source, c, { defer: true })
        if (nu) afterEnter(state, nu)
        n++
      }
      if (!n) state.log.push('召喚できるものがなかった')
      continue
    }
    if (e.type === 'summon' && e.fromOwned) { // 所持キャラクターから、速度が コンボ数×10(最大10コンボ)のキャラをランダムに1体召喚する
      const x = Math.min(e.maxCombo ?? 10, comboOf(state, source))
      const spd = x * (e.speedPerCombo ?? 10)
      const cands = (state.pool[source.team] || []).filter((c) => !c.amulet && c.stats.spd === spd)
      if (!cands.length) { state.log.push(`コンボ${x}(速度${spd})の所持キャラがいないので、召喚はなし`); continue }
      const rng = ctx.opts?.rng || Math.random
      const pick = cands[Math.floor(rng() * cands.length)]
      state.log.push(`コンボ${x}: 速度${spd}の所持キャラから${pick.name}が選ばれた`)
      summon(state, source, pick)
      continue
    }
    if (e.type === 'summon') {
      const rng0 = ctx.opts?.rng || Math.random
      const sdef = e.fromCrest ? ctx.crest?.originDef : e.copySelf ? source.charDef : e.randomUnits ? e.randomUnits[0] : e.unitId ? CHAR_POOL.find((c) => c.id === e.unitId) : e.unit // copySelf: 自分と同じキャラを召喚する(進化もできる)
      if (e.mpCost) { // 追加でMPを消費すると働く効果(MPが足りなければ働かない)
        if (state.mp[source.team] < e.mpCost) { state.log.push(`MPが足りないので、${sdef.name}の追加召喚はなし`); continue }
        state.mp[source.team] -= e.mpCost
        state.log.push(`MPを${e.mpCost}消費して、追加で召喚する`)
      }
      if (!sdef) continue
      // e.keywords: 召喚するユニットに、キーワード能力(突進など)を足す(unitId で指した定義を書き換えずに使う)
      const sdefK = e.keywords?.length ? { ...sdef, passives: [...(sdef.passives || []), ...e.keywords.filter((k) => !(sdef.passives || []).includes(k))] } : sdef
      // 複数体は、まず全員を一気に召喚して、そのあとで「場に出たとき」の能力・付与(疾走・守護など)を働かせる
      // 続けて書かれた別々の召喚(例: ゴースト1体・バット1体)も、同じようにまとめて先に出す
      const entered = []
      const summonOne = (x, def) => { for (let i = 0; i < (x.count ?? 1); i++) { const base0 = x.randomUnits ? x.randomUnits[Math.floor(rng0() * x.randomUnits.length)] : def; const base = x.copySelf && !x.fresh ? inheritStats(source, base0) : base0; /* copySelf = 「コピーを召喚」: 召喚元の現在のステータス・バフ/デバフを引き継ぐ。fresh: true = 「名前で指定されたユニットの召喚」: そのユニットの初期ステータスで召喚する(別システム) */ const sdef2 = x.statsFromSelf ? { ...base, stats: { ...base.stats, atk: Math.max(0, Math.round(source.atk)), hp: Math.max(1, Math.round(source.hp)) } } : base; const sdef3 = x.plusAtk || x.plusHp ? { ...sdef2, stats: { ...sdef2.stats, atk: Math.max(0, sdef2.stats.atk + (x.plusAtk || 0)), hp: Math.max(1, sdef2.stats.hp + (x.plusHp || 0)) } } : sdef2; /* plusAtk / plusHp: 「それは+50/+0する」 */ const nu = summon(state, source, sdef3, { defer: true }); if (nu) { if (x.noFanfare) nu.noFanfare = true; if (x.gainKeyword && !nu.keywords.includes(x.gainKeyword)) { nu.keywords.push(x.gainKeyword); if (x.gainKeyword === 'barrier' && nu.barrier <= 0) nu.barrier = 1; if (x.gainKeyword === 'stealth') nu.stealth = true; state.log.push(`${nu.name}は【${KEYWORDS[x.gainKeyword]?.label || x.gainKeyword}】を持つ`) } entered.push(nu) } } } // gainKeyword: 召喚したキャラが、そのキーワード能力(疾走など)を持つ // randomUnits: 1体ごとに、候補からランダムに選ぶ
      summonOne(e, sdefK)
      const simple = (x) => x && x.type === 'summon' && !x.condition && !x.mpCost && !COST_KEYS.some((k) => x[k]) && !x.optional && !x.timesPerType && !x.fromCrest && !x.repGroup && (x.unit || x.randomUnits || x.copySelf)
      while (simple(effects[idx + 1])) { idx++; const x = effects[idx]; summonOne(x, x.copySelf ? source.charDef : x.randomUnits ? x.randomUnits[0] : x.unit) }
      for (const nu of entered) afterEnter(state, nu)
      continue
    }
    if (e.type === 'copyFollowersRandom') { // 自分の場のフォロワー(filter に合うもの)から、名前の違うものを count 種類ランダムに選び、それぞれと同名のものを自分の場に召喚する(現在のステータスを引き継ぐ)。満員なら出せない
      const rng = ctx.opts?.rng || Math.random
      const byName = new Map()
      for (const u of state.units) if (u.alive && !u.isAmulet && u.team === source.team && u.uid !== source.uid && matchUnit(u, e.filter || {})) { if (!byName.has(u.name)) byName.set(u.name, []); byName.get(u.name).push(u) }
      const names = [...byName.keys()]
      for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [names[i], names[j]] = [names[j], names[i]] } // 種類をシャッフル
      const entered = []
      for (const nm of names.slice(0, e.count ?? 1)) {
        const list = byName.get(nm), src = list[Math.floor(rng() * list.length)]
        const nu = summon(state, source, inheritStats(src, src.charDef), { defer: true })
        if (nu) entered.push(nu)
      }
      if (!entered.length) state.log.push(`${source.name}の効果: コピーできるフォロワーがいなかった`)
      for (const nu of entered) afterEnter(state, nu)
      continue
    }
    if (e.type === 'copyFollower') { // 選んだ自分のフォロワー(キャラ・召喚物)と同名のものを、自分の場に召喚する。setSpd: 召喚したものの速度をその値にする(満員なら出せない)
      const src = ctx.chosen ? getUnit(state, ctx.chosen) : null
      if (e.fromEnemy) { // 選んだ相手のフォロワー(直前に破壊したもの)と同名のものを、自分の場に召喚する(名前指定の召喚: 初期ステータス)
        if (src && !src.alive && !src.isAmulet && src.team !== source.team && src.charDef) {
          const nu = summon(state, source, src.charDef, { defer: true })
          if (nu) afterEnter(state, nu)
        } else state.log.push(`${source.name}の効果: 同名のフォロワーを召喚できなかった`)
        continue
      }
      if (src && src.alive && !src.isAmulet && src.team === source.team) {
        const inh = inheritStats(src, src.charDef) // コピー = 選んだフォロワーの現在ステータスを引き継ぐ
        const def = e.setSpd ? { ...inh, stats: { ...inh.stats, spd: e.setSpd } } : inh
        const nu = summon(state, source, def, { defer: true })
        if (nu) afterEnter(state, nu)
      } else state.log.push(`${source.name}の効果: コピーできるフォロワーがいなかった`)
      continue
    }
    if (e.type === 'copyAmulet') { // 選んだ自分のアミュレットと同名のアミュレットを、もう1つ場に出す(満員なら出せない)
      // from: 'destroyed' = このバトル中に破壊された自分のアミュレットから(maxSpd: 元の速度が最大のものの中から)ランダムに1つ。消滅したものは含まない
      let src = ctx.chosen ? getUnit(state, ctx.chosen) : null
      if (e.from === 'destroyed') {
        let pool = state.units.filter((u) => !u.alive && u.deathHandled && !u.vanished && u.isAmulet && u.team === source.team)
        if (e.maxSpd && pool.length) { const top = Math.max(...pool.map((u) => u.charDef?.stats?.spd ?? u.base.spd)); pool = pool.filter((u) => (u.charDef?.stats?.spd ?? u.base.spd) === top) }
        const rng = ctx.opts?.rng || Math.random
        src = pool.length ? pool[Math.floor(rng() * pool.length)] : null
        if (src) {
          const nu = summon(state, source, src.charDef, { defer: true })
          if (nu) afterEnter(state, nu)
        } else state.log.push(`${source.name}の効果: 破壊されたアミュレットがいなかった`)
        continue
      }
      if (src && src.alive && src.isAmulet) {
        const nu = summon(state, source, src.charDef, { defer: true })
        if (nu) afterEnter(state, nu)
      }
      continue
    }
    if (e.type === 'crest') {
      placeCrest(state, source, e.crest, !!e.onEnemy) // onEnemy: true なら、相手が持つクレストになる
      continue
    }
    if (e.type === 'ep') {
      state.ep[source.team] = Math.min(EP_MAX, state.ep[source.team] + (e.amount ?? 1))
      continue
    }
    if (e.type === 'growByDead') { // 攻撃力+X / 体力+Y: X・Y は、このターン中に倒された自分の(deadType)タイプのキャラの、元の攻撃力・体力の合計
      const dead = (state.deaths || []).filter((d) => d.turn === state.turns && d.team === source.team && String(d.type || '').split('/').includes(e.deadType))
      const a = dead.reduce((n, d) => n + d.atk, 0)
      const h = dead.reduce((n, d) => n + d.hp, 0)
      if (a > 0) source.buffs.push({ stat: 'atk', pct: 0, flat: a, turns: null })
      if (h > 0 && !source.isAmulet) { source.maxHp += h; source.hp += h }
      state.log.push(`このターンに倒された「${e.deadType}」は${dead.length}体: 攻撃力+${a} / 体力+${h}`)
      recalc(state)
      continue
    }
    if (e.type === 'evolve' && e.target === 'allies') { // 自分の場の進化前のフォロワーすべては進化する(EP・SEPは使わない)。superIfLiberation: 【解放奥義】のときは、進化するのではなく超進化する
      const sup = !!e.superIfLiberation && !!ctx.liberation
      const list = state.units.filter((u) => u.alive && u.team === source.team && !u.isAmulet && (u.field === 'main' || u.field === 'summon') && u.evolvable && !u.evolved)
      for (const tu of list) if (tu.alive && !tu.evolved) { if (sup) doSuperEvolve(state, tu, ctx.opts, true); else doEvolve(state, tu, ctx.opts, true) }
      continue
    }
    if (e.type === 'evolve') { // これは進化する(EPは使わない。すでに進化済み・進化できないキャラ・場にいないときは何もしない)
      { const tu = e.target === 'entered' ? ctx.other : source; if (tu && tu.alive && (tu.field === 'main' || tu.field === 'summon') && tu.evolvable && !tu.evolved) doEvolve(state, tu, ctx.opts, true) }
      continue
    }
    if (e.type === 'mpMax') { // 自分のMP最大値を増やす(上限 MP_CAP まで。いまのMPは変わらない)
      const mm0 = state.mpMax[source.team]
      state.mpMax[source.team] = Math.min(MP_CAP, state.mpMax[source.team] + (e.amount ?? 1))
      seasonMpExtra(state, source.team, mm0, state.mpMax[source.team], MP_CAP)
      if (seasonMpMax(state, source.team, mm0, state.mpMax[source.team], AWAKEN_MP)) recalc(state)
      state.log.push(`MP最大値が${state.mpMax[source.team]}になった`)
      if (state.mpMax[source.team] > mm0) emit(state, 'mpMax', { team: source.team, amount: state.mpMax[source.team] - mm0 }) // 最大値が増えた(音)
      continue
    }
    if (e.type === 'refreshSpells') { // 使用済みのスペルを、すべてもう一度使える状態に戻す(使える回数は増えない)
      for (const sp of state.spells[source.team]) sp.used = false
      state.log.push('すべてのスペルが有効になった')
      continue
    }
    if (e.type === 'mpFull') { // 自分のMPを上限まで回復する
      state.mp[source.team] = state.mpMax[source.team]
      state.log.push(`MPが上限(${state.mpMax[source.team]})まで回復した`)
      continue
    }
    if (e.type === 'cutin') { // ファンファーレの登場演出(画面全体)。名前は BattleScreen の CUTIN_MS と対応
      emit(state, 'cutin', { name: e.name, src: source.uid })
      continue
    }
    if (e.type === 'mp') {
      state.mp[source.team] = Math.min(state.mpMax[source.team], state.mp[source.team] + (e.amount ?? 1))
      continue
    }

    let targets = resolveTargets(state, source, e.target || 'self', { ...ctx, only: e, followers: e.followers, units: e.units })
    const tf = filterOf(e, EFFECT_FILTER_KEYS) // 指定のクラス・タイプ・名前・場(main / summon)だけ
    if (hasFilter(tf)) targets = targets.filter((t) => matchUnit(t, tf))
    targets = targets.filter((t) => t && (t.alive || t.uid === source.uid)) // 破壊されたキャラ・召喚物は、割りふり・ランダム・効果の対象に含めない(ラストワードなど、倒れた本人が自分に使う効果だけは残す)
    if (e.samePrev) targets = (ctx.prevTargets || []).map((id) => getUnit(state, id)).filter((x) => x && x.alive) // 「そのフォロワー」: 直前の効果と同じ対象(ランダムに選んだ同じ相手に、続けて別の効果を与える)
    const eCount = e.countCrests ? (state.crests?.[source.team]?.length || 0) : e.count // countCrests: 「Xは自分のクレストの数」
    if (e.exceptPrev) targets = targets.filter((t) => !(ctx.prevTargets || []).includes(t.uid)) // 「それ以外」: 直前の効果の対象は除く
    // ランダムな相手の人数: count(基本は1体)。comboCount: { combo: 3, count: 3 } なら、コンボが3以上のとき3体(重ならないように選ぶ)
    if (((e.target || 'self') === 'enemyRandom' || e.target === 'enemyFieldRandom') && (e.count != null || e.comboCount)) {
      let n = e.count ?? 1
      if (e.comboCount && comboOf(state, source) >= e.comboCount.combo) n = e.comboCount.count
      const rng = ctx.opts?.rng || Math.random
      const pool = [...enemiesOf(state, source).filter(abilityTargetable), ...(e.target === 'enemyFieldRandom' ? enemiesSummonsOf(state, source).filter(abilityTargetable) : [])]
      targets = []
      while (targets.length < n && pool.length) targets.push(pool.splice(Math.floor(rng() * pool.length), 1)[0])
    }
    else if (!e.samePrev && TARGETS[e.target]?.pick === 'random' && (eCount > 1 || e.countCrests || hasFilter(tf))) { // ランダムに count 体(重ならないように選ぶ。味方側のランダムなど)。絞り込み(onlyName / onlyClass / filter など)をかけてから選ぶ
      const T0 = TARGETS[e.target]
      const rng = ctx.opts?.rng || Math.random
      const pool = poolOf(state, source, T0.side, T0.scope, { followers: e.followers, units: e.units }).filter((u) => matchUnit(u, tf) && (!T0.other || u.uid !== source.uid))
      targets = []
      while (targets.length < (eCount ?? 1) && pool.length) targets.push(pool.splice(Math.floor(rng() * pool.length), 1)[0])
    }
    // 「割りふる」(split)の人数 = 実際に受けとれる対象の数(生きている者。アミュレットは体力がなくダメージも回復も受けないので数えない)。対象が1人だけなら、合計がすべてその1人に入る
    const splitN = Math.max(1, targets.filter((x) => x && x.alive && !x.isAmulet).length)
    let spreadEach = null // 必殺ダメージ割りふりの1人あたりの数字
    let nDestroyed = 0 // この効果で破壊した数。あとの効果の perDestroyed(damage)で使う(「Xはアミュレットを破壊した総数」)
    const ownDefer = e.type === 'damage' && !state.deferSurvive
    if (ownDefer) state.deferSurvive = []
    for (const t of targets) {
      if (!t) continue
      switch (e.type) {
        case 'damage': {
          if (e.summonDestroy && t.field === 'summon') { // 相手が召喚物のときは、ダメージの代わりに破壊する(キャラクターなら、下のダメージ)
            if (e.logSummon && ctx.spell) noteAbility(state, 'スペル', source.team === 'A' ? '自分' : '相手', ctx.spellName || state.casting || '', e.desc || '', source.team, e.logSummon)
            if (!abilityProof(t, state) && t.alive) { t.hp = 0; t.alive = false; state.log.push(`${t.name}は破壊された`) }
            break
          }
          if (e.logChar && ctx.spell) noteAbility(state, 'スペル', source.team === 'A' ? '自分' : '相手', ctx.spellName || state.casting || '', e.desc || '', source.team, e.logChar) // 相手がキャラクターのときのログ
          if (e.perDestroyed != null && !(ctx.destroyed > 0)) break // perDestroyed: 破壊した数 X につき、ダメージが perDestroyed ずつ増える(1つも破壊しなかったら何もしない)
          if (e.perMpSpent != null && !(ctx.mpSpent > 0)) break // perMpSpent: 消費したMP1つにつき、倍率が perMpSpent ずつ増える(MPを使わなかったら何もしない)
          if (e.destroyIfSummon && t.alive && t.field === 'summon' && !abilityProof(t, state)) { t.hp = 0; t.alive = false; state.log.push(`${t.name}は破壊された`); break } // ターゲットが召喚物なら、ダメージは与えず破壊だけ(破壊のエフェクトを2回出さない)
          const ar = ctx.spell ? 1 : (source.abilityRate ?? 1) // 能力のダメージ数値は、スキルレベルで強さが変わる(スペルは変わらない)
          const skill = { stat: e.stat || 'atk', mult: ar * (e.perMpSpent != null ? (e.mult ?? 0) + e.perMpSpent * ctx.mpSpent : e.mult ?? 1) / (e.split && e.mult ? splitN : 1), /* 「割りふる」: 倍率(mult)で書いたダメージも、対象の人数で等分する(add と同じ) */ add: ar * ((e.split && (e.add != null || e.perCrest != null) ? ((e.add || 0) + (e.perCrest != null ? e.perCrest * (state.crests?.[source.team]?.length || 0) : 0)) / splitN : (e.add || 0) + (e.perCrest != null ? e.perCrest * (state.crests?.[source.team]?.length || 0) : 0)) + (e.perDestroyed != null ? e.perDestroyed * (ctx.destroyed || 0) : 0) + perAmount(state, source, e)), type: e.dmgType || 'physical' } // perEarth: 自分の場の土の印1つにつき、add が perEarth ずつ増える / perType: 自分の場の「そのタイプ」のキャラ1体につき、add が perTypeFlat(省くと1)ずつ増える
          // スペルはプレイヤーの能力: ユニットが与えたダメージではない(そのユニットのクリティカル・与ダメ増減・クラス特性・潜伏・撃破の記録は関係しない)
          const { damage } = calcDamage(ctx.spell ? SPELL_DEALER : source, t, skill, ctx.opts)
          state.hitSeq = (TARGETS[e.target]?.pick === 'random' && !(eCount > 1 || e.countCrests || e.comboCount)) || e.repGroup != null // 「ランダム1体にダメージ」を何回も書いた(5回など)/「N回行う」は、画面で1回ずつ区切って見せる(トン・トン・トンのテンポ)。「ランダムN体に」と1つの効果で書いたものは、同時に流す
          state.spellHit = ctx.spell ? source.team : null // スペルのダメージは、演出で「プレイヤーから飛ばす」ために印を付ける
          const dealt = applyDamage(state, source, t, damage, skill.type === 'true', skill.type)
          state.spellHit = null
          state.hitSeq = false
          if (ctx.spell) { if (!t.alive) t.killedBy = null } else loseStealth(source) // 能力でダメージを与えたら潜伏を失う(スペルは失わない)
          if (dealt > 0) state.log.push(ctx.spell ? `スペルで${t.name}に${Math.round(dealt)}ダメージ` : `${source.name}の効果で${t.name}に${Math.round(dealt)}ダメージ`)
          if (e.destroyIfSummon && t.alive && t.field === 'summon' && !abilityProof(t, state)) { t.hp = 0; t.alive = false; state.log.push(`${t.name}は破壊された`) } // ターゲットが召喚物だったときは、それを破壊する
          break
        }
        case 'finisherSpread': { // 必殺ダメージの割りふり: 対象の総最大HP ÷ 対象の人数 = 平均最大HP の15%を、全員に必殺ダメージとして与える(防御無視)
          if (!t.alive || t.isAmulet) break
          if (spreadEach == null) { // 最初に1回だけ計算(途中で倒れても、割りふりの数字は変わらない)
            const live = targets.filter((x) => x && x.alive && !x.isAmulet)
            spreadEach = Math.floor((live.reduce((a, x) => a + x.maxHp, 0) / Math.max(1, live.length)) * FINISHER_RATE) // 総最大HP÷人数 を「最大HP」とみなし、その15%(必殺)
          }
          const each = spreadEach
          if (each <= 0) break
          const dealt = applyDamage(state, source, t, each, true, 'finisher')
          if (dealt > 0) state.log.push(`【必殺】${t.name}に${each}の必殺ダメージ`)
          break
        }
        case 'heal': {
          const hb = (st, tt, n) => heal(st, tt, n * (1 + (source.healUp || 0) / 100)) // 治癒量%(遺物)
          if (e.pctMax != null) hb(state, t, (t.maxHp * e.pctMax) / 100) // 回復される本人の最大HPの○%
          else if (e.pctPerSummon != null) hb(state, t, (t.maxHp * e.pctPerSummon * summonsOf(state, source).length) / 100) // 回復する本人の最大HPの(pctPerSummon×召喚物の数)%
          else if (e.split && e.flat != null) hb(state, t, e.flat / splitN) // 回復量を、対象の人数で等分に割りふる(全体で合計 flat)
          else hb(state, t, (e.flat ?? (e.stat === 'maxHp' ? source.maxHp : source.atk) * (e.mult ?? 1)) + perAmount(state, source, e))
          break
        }
        case 'buff':
          if (t.isAmulet && e.stat !== 'spd') break // アミュレットは、速度以外のバフ・デバフを受けない(演出・ログも出さない)
          const bf = { stat: e.stat, pct: (e.pct || 0) + graveBonus(state, source, e), flat: (e.flat || 0) + perAmount(state, source, e, ['perGraveyard']), turns: e.turns ?? null, ...(e.turnsBy === 'source' ? { owner: source.uid } : {}), ...(e.untilRound ? { round: state.round } : {}) } // perCombo: コンボ1つにつき、flat がその分だけ増える
          t.buffs.push(bf)
          if (state.rec) recalc(state) // 再生用の記録に、強化したあとの数字を入れる(画面は強化の演出に合わせて数字を上げる)
          emit(state, 'buff', { target: t.uid, stat: e.stat, text: `${statLabel(e.stat)}${bf.flat ? ` ${bf.flat >= 0 ? '+' : ''}${bf.flat}${e.stat === 'dmgUp' ? '%' : ''}` : ''}${bf.pct ? ` ${bf.pct >= 0 ? '+' : ''}${bf.pct}%` : ''}`.replace(/\s+/g, ' ') })
          state.log.push(`${t.name}の${statLabel(e.stat)}が上がった`)
          break
        case 'swapStats': { // 攻撃力と体力を入れ替える: 攻撃力 = いまのHP / 最大HP・HP = いまの攻撃力(HPは満タン)。アミュレットには体力がない
          if (t.isAmulet || !t.alive) break
          const oldAtk = Math.round(t.atk)
          const oldHp = Math.round(t.hp)
          t.buffs.push({ stat: 'atk', pct: 0, flat: oldHp - oldAtk, turns: null }) // 攻撃力を、いまのHPにそろえる(ずっと続く)
          recalc(state)
          // 最大HPを、元の攻撃力にそろえて、HPは満タンにする。changeMaxHp は通さない(最大HPが減るとき、いまのHPからも同じだけ引かれて、HPが低いと入れ替えただけで倒れてしまうため)
          const newMax = Math.max(1, oldAtk)
          if (newMax < t.maxHp) t.hpDown = 'effect' // 最大値が減った(ダメージではないのでオレンジ)
          t.maxHp = newMax
          t.hp = newMax
          recalc(state)
          emit(state, 'swap', { target: t.uid }) // 画面は、このイベントで入れ替えの演出(青と赤の円弧)を流す
          state.log.push(`${t.name}の攻撃力と体力が入れ替わった(攻撃力${oldHp} / 体力${oldAtk})`)
          break
        }
        case 'crestCount': { // 自分のクレストすべてのカウント(カウントダウン)を amount だけ動かす(カウントダウンのないクレストは変わらない)
          for (const c of state.crests?.[source.team] || []) {
            if (c.countdown == null) continue
            c.countdown += e.amount ?? 1
            state.log.push(`クレスト【${c.name}】のカウントが${c.countdown}になった`)
          }
          break
        }
        case 'countdown': { // カウントダウンを amount(負の数で減らす)だけ動かす。0になったら破壊される(カウントダウンを持つものだけ)
          if (t.countdown == null) break
          t.countdown += e.amount ?? -1
          if ((e.amount ?? -1) < 0 && t.isAmulet && seasonCountdown(state, t.team)) recalc(state) // シーズン補正(ビショップ)
          emit(state, 'countdown', { target: t.uid, amount: e.amount ?? -1 })
          state.log.push(`${t.name}のカウントダウンが${t.countdown <= 0 ? 0 : t.countdown}になった`)
          if (t.countdown <= 0) { t.hp = 0; t.alive = false; t.killedBy = source.uid }
          break
        }
        case 'loseHp': { // 現在体力を直接減らす(ダメージではないので、防御・アーマー・バリアは関係なく、墓場も増えない)
          if (t.isAmulet || !t.alive) break
          const before = t.hp
          // to を書くと「現在体力が to になる」(いまの体力が to 以下なら、変わらない = 回復はしない)。amount を書くと、その分だけ減る
          const lost = loseHpOf(state, t, e.to != null ? Math.max(0, t.hp - Math.max(0, e.to)) : (e.amount || 0), source)
          state.log.push(`${t.name}の現在体力が${Math.round(lost)}減った`)
          break
        }
        case 'maxHp': { // 最大HPを元のHPの+%だけ増やす(現在HPも同じだけ増える。アミュレットには体力がない)
          if (t.isAmulet) break
          const up = Math.round((t.baseMaxHp * (e.pct || 0)) / 100) + (e.flat || 0) + perAmount(state, source, e)
          changeMaxHp(state, t, up, source)
          state.log.push(up >= 0 ? `${t.name}の最大HPが${up}増えた` : `${t.name}の最大HPが${-up}減った`)
          break
        }
        case 'armor':
        case 'shield': { // 'shield' は昔の書き方(アーマーと同じ)
          const amount = (e.flat ?? (e.stat === 'maxHp' ? source.maxHp : source.atk) * (e.mult ?? 1)) + perAmount(state, source, e)
          t.armor += amount
          t.armorRate = e.rate ?? 1
          state.log.push(`${t.name}は${Math.round(amount)}のアーマーを得た(吸収${Math.round((e.rate ?? 1) * 100)}%)`)
          break
        }
        case 'barrier':
          t.barrier = 1
          state.log.push(`${t.name}はバリアを得た`)
          break
        case 'enableTrait': { // 特性を使えるようにする(回数つき)。回数は「指定した速度の味方の数」(自分以外・場のキャラと召喚物)
          const n = e.perAllySpeed ? allyFieldOf(state, source).filter((u) => u.uid !== source.uid && e.perAllySpeed.includes(Math.round(u.spd))).length : (e.charges ?? 1)
          state.log.push(`${source.name}は特性【${e.trait.name}】を${n}回使えるようになった`)
          if (n <= 0) break
          const have = source.traits.find((x) => x.id === e.trait.id)
          if (have) have.charges = (have.charges ?? 0) + n
          else source.traits.push({ ...structuredClone(e.trait), charges: n })
          break
        }
        case 'giveArtifact': { // アーティファクトを手持ちに付与する(手持ちが MAX_HAND(9)で満杯なら、付与できない)
          const list = state.artifacts[source.team]
          const n = e.count ?? 1
          let given = 0
          for (let i = 0; i < n; i++) {
            if (list.length >= MAX_HAND) { state.log.push(`手持ちが満杯で、アーティファクト【${e.artifact.name}】は付与できなかった`); break }
            const next = Math.max(-1, ...list.map((x) => Number(x.slot.slice(2)))) + 1
            list.push(makeArtifact(e.artifact, next)); given++
          }
          if (given) state.log.push(`アーティファクト【${e.artifact.name}】が手持ちに${given}つ付与された`)
          break
        }
        case 'enableSpell': { // スペルを1回分有効化する(スペルセットの最大回数には数えない。すぐに使える)
          const list = state.spells[source.team]
          // perAllySpeed: 指定した速度の味方(自分以外・場のキャラと召喚物)の数だけ、使えるようにする
          const n = e.perAllySpeed ? allyFieldOf(state, source).filter((u) => u.uid !== source.uid && e.perAllySpeed.includes(Math.round(u.spd))).length : (e.count ?? 1)
          // fromOrigin: 召喚するのは、このスペルを加えたキャラ自身(カードのファイルどうしが読み合う循環を避けるため、スペル側にはキャラを書かず、加えるときに入れる)。名前指定の召喚なので初期ステータス
          const spDef = e.spell.effects?.some((x) => x.fromOrigin) ? { ...e.spell, effects: e.spell.effects.map((x) => (x.fromOrigin ? { ...x, unit: source.charDef } : x)) } : e.spell
          for (let i = 0; i < n; i++) list.push(makeSpell(spDef, list.length))
          state.log.push(`スペル【${e.spell.name}】が${n}回使えるようになった`)
          break
        }
        case 'setMaxHp': // 体力の最大値を value にする(いまの体力が、それより多ければ、最大値まで減る。ダメージではない。アミュレットには体力がない)
          if (t.isAmulet || !t.alive) break
          t.maxHp = Math.max(1, e.value)
          if (t.hp > t.maxHp) { t.hp = t.maxHp; t.hpDown = 'effect' }
          state.log.push(`${t.name}の体力の最大値は${t.maxHp}になった`)
          break
        case 'setHp': // HPを value にする(最大HPまで。体力の概念のないアミュレットには効かない)
          if (t.isAmulet || !t.alive) break
          if (e.value < t.hp) t.hpDown = 'effect'
          t.hp = Math.min(t.maxHp, e.value)
          state.log.push(`${t.name}のHPは${Math.round(t.hp)}になった`)
          break
        case 'setAtk': { // 攻撃力を value にする(いまの攻撃力との差を、ずっと続く強化・弱体として足す。このあとの強化・弱体は、その上にかかる)
          if (t.isAmulet || !t.alive) break
          const bf = { stat: 'atk', pct: 0, flat: 0, turns: null }
          t.buffs.push(bf); recalc(state)
          const a0 = t.atk; bf.flat = 1; recalc(state)
          const slope = t.atk - a0 // 他の%補正(シーズン補正など)がかかるので、1あたりに攻撃力がどれだけ変わるかを測って、ちょうど value になる値を求める
          bf.flat = slope > 0 ? (e.value - a0) / slope : e.value - a0
          recalc(state)
          state.log.push(`${t.name}の攻撃力は${e.value}になった`)
          break
        }
        case 'setBaseSpd': // 基礎速度を value に変える(バフ・デバフは、その上にかかる)
          if (t.isAmulet) break
          t.base.spd = e.value
          state.log.push(`${t.name}の基礎速度は${e.value}に変化した`)
          break
        case 'gainCombo': { // 自分の【コンボ】を+amount する(βは味方チーム共有のカウント、従来は本人のカウント)
          const n = e.amount ?? 1
          const cb = state.comboCount[source.team]
          state.comboCount[source.team] += n
          if (seasonComboUp(state, source.team, cb, state.comboCount[source.team])) recalc(state)
          state.log.push(`${source.name}の【コンボ】が${n}増えた(いま${comboOf(state, source)})`)
          break
        }
        case 'gainDoubleSkill': // 【アクティブ】1ターンに2回スキルを発動できる(2回目はMPを消費)
          t.doubleSkill = { mpCost: e.mpCost ?? 1, ...(e.turnOnly ? { turnOnly: true } : {}) } // turnOnly: そのターン中だけ(ターンが終わると消える)
          state.log.push(e.turnOnly ? `${t.name}はそのターン中、2回スキルを発動できる` : `${t.name}は1ターンに2回スキルを発動できるようになった(2回目はMP${t.doubleSkill.mpCost})`)
          break
        case 'gainKeyword': { // キーワード能力(必殺など)を得る
          const k = e.keyword
          if (k === 'barrier' && t.barrier <= 0) t.barrier = 1 // バリアは、持つだけでなく、いま1回分が張られた状態にする
          if (k === 'stealth' && !t.stealth) t.stealth = true // 潜伏は持っているだけでなく、いま潜伏している状態にする
          if (!t.keywords.includes(k)) {
            t.keywords.push(k)
            if (e.untilTurnEnd) t.tempKeywords = [...(t.tempKeywords || []), k] // untilTurnEnd: 対象自身のターンが終わるときまで
            if (e.untilEnemyTurnsEnd) { // 相手のキャラクターすべての、ターンが終わるまで(いま場にいる相手のキャラが、1体ずつターンを終えるたびに待つ数が減る。全員終えたら、無くなる)
              const wait = state.units.filter((x) => x.alive && x.team !== t.team && x.field === 'main' && !x.isAmulet).map((x) => x.uid)
              if (wait.length) t.tempEnemyKw = [...(t.tempEnemyKw || []), { k, wait }]; else t.keywords = t.keywords.filter((x) => x !== k)
            }
            state.log.push(`${t.name}は【${KEYWORDS[k]?.label || k}】を持つ`)
            emit(state, 'keyword', { target: t.uid, keyword: k, label: KEYWORDS[k]?.label || k })
          }
          break
        }
        case 'gainPassive': { // 能力(パッシブ)を得る。e.passive は、キャラのパッシブと同じ書き方(戦闘中ずっと持つ)
          t.passiveObjs = [...(t.passiveObjs || []), JSON.parse(JSON.stringify(e.passive))]
          state.log.push(`${t.name}は「${e.passive.desc || e.passive.name}」を持つ`)
          break
        }
        case 'loseKeyword': { // キーワード能力(守護など)を失わせる
          const k = e.keyword || 'guard'
          if (t.keywords.includes(k)) {
            t.keywords = t.keywords.filter((x) => x !== k)
            state.log.push(`${t.name}は【${KEYWORDS[k]?.label || k}】を失った`)
          } else state.log.push(`${t.name}は【${KEYWORDS[k]?.label || k}】を持っていなかった`)
          break
        }
        case 'vanish': // 消滅させる(破壊とは違い、墓場に行かず、ラストワードも働かない)
          if (e.cutin) emit(state, 'cutin', { name: e.cutin, src: source.uid }) // ファンファーレ演出: 相手を選んだあとに流す
          vanishUnit(state, t, true, !!e.blast, e.fx || null, source && source.uid)
          break
        case 'destroy': // 破壊する(召喚物の「自身を破壊」など)
          if (abilityProof(t, state)) break // 土の印・「能力によって破壊できない」は、能力で破壊できない
          if (t.alive) { t.hp = 0; t.alive = false; nDestroyed++; state.log.push(`${t.name}は破壊された`) }
          if (e.settle) resolveDeaths(state, ctx.opts) // settle: 破壊の処理(ラストワード・倒された記録)を、次の効果より先に済ませる
          break
        case 'transform': { // 変身: 対象は、unit(キャラのデータ)に変わる。ステータス・HP・状態は新しいキャラのものになる(いる場所・チーム・uid はそのまま)。入場の能力は働かない
          const { ct } = t
          const from = t.name
          Object.assign(t, makeUnit(e.unit, t.team, 0, t.field, t.uid), { ct })
          recalc(state)
          state.log.push(`${from}は${t.name}に変身した`)
          break
        }
        case 'reenter': // 入場し直す: 入場直後の状態に戻る(次の自分のターン開始時にファンファーレがもう一度働き、そのターンはスキル攻撃ができない)
          { // 再出場: ステータス・HP・行動値・バフ・状態(進化など)がすべて初期値に戻る(いる場所・チーム・uid・クラス特性はそのまま)
            const { ct } = t
            Object.assign(t, makeUnit(t.charDef, t.team, 0, t.field, t.uid), { ct })
            if (state.active === t.uid || state.active?.uid === t.uid) t.reenteredNow = true // 自分のターン中に再出場した: 場を離れて入場し直したので、そのターンはここで終わる(ファンファーレは次の自分のターン開始時)
            recalc(state)
          }
          state.log.push(`${t.name}は再出場した`)
          afterEnter(state, t) // 再出場 = 場を離れて、もう一度出場する: 【場に出たとき】や味方の「場に出たとき」も働く(【ファンファーレ】は、次の自分のターン開始時にもう一度働く)
          break
        case 'advance': // 行動順アップ: いまの行動値(curAV)を、基準の行動値(baseAV)の pct% ぶん減らす(0未満にはならない)。
          // 減らすのはその1回だけ。そのキャラが行動すると行動値は基準に戻る(curAV = baseAV)ので、アップはそのターンにしか効かない
          advanceAV(state, t, (t.baseAV * (e.pct ?? 0)) / 100) // すでに行動値0で待っているユニットは、飛び越えられない
          state.log.push(`${t.name}の行動順が早まった`)
          emit(state, 'av', { target: t.uid, dir: 'up', pct: e.pct ?? 0 }) // アクションバーのエフェクト用
          break
        case 'delay': // 行動順ダウン: いまの行動値が、基準の行動値の pct% ぶん増える(行動が遅くなる)
          t.curAV = t.curAV + (t.baseAV * (e.pct ?? 0)) / 100
          state.log.push(`${t.name}の行動順が遅れた`)
          emit(state, 'av', { target: t.uid, dir: 'down', pct: e.pct ?? 0 })
          break
        default:
          break
      }
    }
    if (ownDefer) { const q = state.deferSurvive; state.deferSurvive = null; flushDeferredHits(state, q) } // 【ダメージを受けて破壊されなかったとき】は、全員へのダメージのあとに
    ctx = { ...ctx, prevTargets: targets.filter(Boolean).map((t) => t.uid), ...(nDestroyed ? { destroyed: (ctx.destroyed || 0) + nDestroyed } : {}) }
  }
  recalc(state)
}

// 【土の秘術_N】が最初の効果にあるのに、土の印が足りない能力は、発動しない(ログも出さない)
const earthShort = (state, team, effects) => { const e = effects && effects[0]; return !!(e && COST_KEYS.some((k) => e[k] && COSTS[k].quietShort && COSTS[k].have(state, team) < e[k])) }

// 左のログに出す文。logIf: [{ condition, log }, ...] は、条件(condition と同じ書き方: combo / awaken など)に合う最初のものを、log の代わりに出す
//   log を書かなかった能力は、desc から作る(deriveLog)
function logOf(state, unit, p) {
  const hit = (p.logIf || []).find((l) => checkCond(state, unit, l.condition))
  if (hit) return hit.log
  if (p.log === undefined && typeof p.desc === 'string') return deriveLog(state, unit, p.desc)
  return p.log
}

// desc から、左のログの文を作る(log を書いていない能力用)
//   1. 先頭の【コンボ_N】と、きっかけの前置き(「これが進化したとき、」「自分の兵士・フォロワーが場に出たとき、」)を削る
//   2. 「【条件】なら、a ではなく、b。」「【条件】a ではなく b。」は、あらかじめ文に組み込まれた置き換え。
//      条件を満たすときだけ、元の文の a を b に置き換える。満たさないときは、その文ごと出さない
//   3. 「X×50」「10×X」は、倍率が計算済みなので「X」だけにする。「(重なる)」は削る
const LOG_COND_TAGS = [[/^【コンボ_(\d+)】$/, (m) => ({ combo: +m[1] })], [/^【覚醒】$/, () => ({ awaken: true })], [/^【土の秘術_(\d+)】$/, (m) => ({ earth: +m[1] })]]
const condOfTag = (tag) => { for (const [re, f] of LOG_COND_TAGS) { const m = tag.match(re); if (m) return f(m) } return null }
function deriveLog(state, unit, desc) {
  let t = String(desc).replace(/[(（]重なる[)）]/g, '')
  const swaps = []
  t = t.replace(/(【[^】]+】)(?:なら、)?([^。]+?)ではなく、?([^。]+?)。/g, (m, tag, a, b) => { const cond = condOfTag(tag); if (cond) { swaps.push({ cond, a, b }); return '' } return m })
  t = t.replace(/^【コンボ_\d+】/, '').replace(/^[^。、]*(とき|たび)、/, '').replace(/自分のターン終了まで、/, '')
  for (const sw of swaps) if (checkCond(state, unit, sw.cond) && t.includes(sw.a)) t = t.replace(sw.a, sw.b)
  return t.replace(/X×\d+/g, 'X').replace(/\d+×X/g, 'X').trim()
}

// トリガー型パッシブ(ファンファーレ・攻撃時・交戦時・進化時・ラストワード)を発動する
function fire(state, trigger, unit, ctx = {}, from = 0) {
  if (!unit.alive && trigger !== 'lastWord') return
  for (let i = from; i < unit.passiveObjs.length; i++) {
    const p = unit.passiveObjs[i]
    if (p.trigger !== trigger || !checkCond(state, unit, p.condition)) continue
    const pf = filterOf(p, PASSIVE_FILTER_KEYS) // 出た / 倒れたユニット(ctx.other)の絞り込み
    if (hasFilter(pf) && !matchUnit(ctx.other, pf)) continue
    if (earthShort(state, unit.team, p.effects)) continue // 土の印が足りない【土の秘術】の能力は、発動しない(ログなし)
    if (p.everyTurns > 1) { p.everyCnt = (p.everyCnt || 0) + 1; if ((p.everyCnt - 1) % p.everyTurns !== 0) continue } // everyTurns: 条件に合った回数を数えて、N回に1回だけ働く(1回目から)
    if (p.oncePerTurn) { if (p.usedSeq === (state.turnSeq || 0)) continue; p.usedSeq = state.turnSeq || 0 } // oncePerTurn: true の能力は、1ターンに1回まで(「それぞれのキャラクターのターンごとに1回」)
    state.log.push(`${unit.name}の${bracket(p.name || TRIGGER_LABELS[trigger])}`)
    noteAbility(state, passiveLabel(p), unit.name, p.name && p.name !== passiveLabel(p) ? p.name : '', p.desc, unit.team, (logOf(state, unit, p) || (unit.fanfareEnhance && trigger === 'fanfare' ? '' : logOf(state, unit, p))) + (trigger === 'fanfare' && unit.fanfareEnhance && logOf(state, unit, p) ? [...unit.traits.filter((t) => isEnhance(t) && t.cost < unit.fanfareEnhance.cost), unit.fanfareEnhance].sort((a, b) => a.cost - b.cost).map((t) => t.log ?? '').join('') : ''), unit.uid, isFlagPassive(p))
    runEffects(state, unit, p.effects, { ...ctx, trigger, nextPassive: i + 1 })
    if (state.pending) return // 選ぶのを待つ。続きは、選ばれたあとに行う
  }
}

// クレストのトリガー(ラウンド開始時・味方のターン開始時)
// subject があるトリガー(自分のターン開始・終了 / 味方のターン開始・終了)は、subject が働く本人になる。
//   持ち主のターンのもの(turnStart / turnEnd)は、そのクレストを置いたキャラ自身のターンのときだけ働く
const CREST_OWNER_TRIGGERS = ['turnStart', 'turnEnd']
const CREST_SUBJECT_TRIGGERS = ['turnStart', 'turnEnd', 'allyTurnStart', 'allyTurnEnd']
function fireCrests(state, team, trigger, subject, opts) {
  if (trigger === 'allyTurnStart') for (const c of state.crests[team]) { c.healUsed = false; c.enterUsed = false; c.surviveUsed = false; for (const k in c.healCd || {}) c.healCd[k] = Math.max(0, c.healCd[k] - 1) } // 【味方が回復したとき】【味方が召喚したとき】(oncePerTurn)の回数をリセット
  for (const crest of [...state.crests[team]]) {
    if (CREST_OWNER_TRIGGERS.includes(trigger) && crest.sourceUid !== subject.uid) continue
    for (const p of crest.passives) {
      if (p.trigger !== trigger) continue
      const source = CREST_SUBJECT_TRIGGERS.includes(trigger) ? subject : crestSource(state, crest)
      if (!source || !checkCond(state, source, p.condition) || earthShort(state, crest.team, p.effects)) continue
      if (p.everyTurns > 1) { // 「Nターンに1回有効」: 条件に合った回数を、クレストごとに数えて、N回に1回だけ働く(最初の1回目から)
        crest.everyCnt = crest.everyCnt || {}
        const n = crest.everyCnt[p.name] || 0
        crest.everyCnt[p.name] = n + 1
        if (n % p.everyTurns !== 0) continue
      }
      runCrestPassive(state, crest, p, source, { opts })
    }
  }
}

// クレストのカウントダウンを1つ進める(0になったら消える)
function tickCrest(state, crest, opts) {
  if (crest.countdown == null) return
  crest.countdown -= 1
  if (crest.countdown <= 0) {
    state.crests[crest.team] = state.crests[crest.team].filter((c) => c !== crest)
    state.log.push(`クレスト【${crest.name}】は役目を終えて消えた`)
    recalc(state) // クレストの常時効果がなくなった分を反映
    // クレストのラストワード(消えるときに働く)
    for (const p of crest.passives) {
      if (p.trigger !== 'lastWord') continue
      const src = crestSource(state, crest)
      if (!src) continue
      runCrestPassive(state, crest, p, src, { opts, crest }, 'クレスト・ラストワード', `クレスト【${crest.name}】の【ラストワード】`)
    }
  }
}

// 倒れたユニットの後始末(ラストワード)。連鎖して倒れた場合も処理する
function resolveDeaths(state, opts) {
  for (let i = 0; i < 50; i++) {
    const dead = state.units.filter((u) => !u.alive && !u.deathHandled)
    if (!dead.length) return
    for (const u of dead) {
      const leave = (u.passiveObjs || []).find((p) => p.trigger === 'onLeave') // 【場を離れる場合、これを消滅】: 破壊されず、消滅する(倒れた扱いにならない。墓場・ラストワード・味方が倒れたときの能力は働かない)
      if (leave) {
        // 退場するときは、破壊ではなく、必ず消滅になる(墓場・ラストワード・味方の戦闘不能の能力は働かない)
        u.deathHandled = true
        u.vanished = true
        u.buffs = []; u.armor = 0; u.barrier = 0; u.stealth = false
        state.log.push(`${u.name}は消滅した`)
        emit(state, 'vanish', { target: u.uid })
        fireAllyVanish(state, u)
        noteAbility(state, TRIGGER_LABELS.onLeave, u.name, leave.name && leave.name !== TRIGGER_LABELS.onLeave ? leave.name : '', leave.desc, u.team, logOf(state, u, leave), u.uid)
        continue
      }
      u.deathHandled = true
      u.buffs = []
      u.armor = 0
      u.barrier = 0
      u.stealth = false
      state.log.push(`${u.name}は倒れた`)
      emit(state, 'destroy', { target: u.uid, grave: true, evid: !!u.isAmulet && u.keywords.includes('evidence'), lw: (u.passiveObjs || []).some((p) => p.trigger === 'lastWord') }) // lw: ラストワードを持っている(ドクロの演出)。持っていないと、金色の粒になって散る
      // このターン中に倒されたキャラの記録(元の攻撃力・体力つき)。【場に出たとき】の growByDead が使う。前のターンの記録は捨てる
      state.deaths = (state.deaths || []).filter((d) => d.turn === state.turns)
      state.deaths.push({ turn: state.turns, team: u.team, type: u.type, atk: u.charDef?.stats?.atk ?? u.base.atk, hp: u.charDef?.stats?.hp ?? u.baseMaxHp })
      state.graveyard[u.team] += GRAVE_PER_DEATH; seasonGrave(state, u.team, GRAVE_PER_DEATH) // ユニットが破壊されると墓場が1増える
      if (seasonDestroyed(state, u)) recalc(state) // シーズン補正(ナイトメア)
      const killer = u.killedBy ? getUnit(state, u.killedBy) : null
      fire(state, 'lastWord', u, { other: killer, opts })
      // 場のキャラが倒れたら、同じチームの生き残り(自分以外)の「味方が戦闘不能になったとき」が働く
      if (u.field === 'main') for (const a of inFireOrder(state.units.filter((x) => x.alive && x.team === u.team && x.uid !== u.uid))) fire(state, 'allyDeath', a, { other: u, opts })
    }
    recalc(state)
  }
}

// ---------- 行動の一覧 ----------

export function attackableTargets(state, actor) {
  if (hasKw(actor, 'noAttackFollower')) return [] // 「フォロワーを攻撃できない」: 攻撃できる相手(キャラ・召喚物はみなフォロワー)がいない
  // スキル攻撃は、相手の場のキャラと召喚物を選べる(アミュレットは選べない)
  const candidates = state.units.filter(
    (u) => u.alive && u.team !== actor.team && !u.isAmulet && !u.stealth && !hasKw(u, 'intimidate') && !(hasKw(actor, 'noAttackChar') && u.field === 'main')
  )
  // 場に出たターンの攻撃: 【疾走】と進化したフォロワーは、だれでも攻撃できる。【突進】だけのときは、召喚物しか攻撃できない
  const enterOnly = !actor.hasActed && !hasKw(actor, 'dash') && !actor.evolved
  const pool = enterOnly ? candidates.filter((u) => u.field === 'summon') : candidates
  // 守護は、突進だけの攻撃でも有効: 守護がいるなら、守護しか攻撃できない(守護が場のキャラで、突進では届かないなら、攻撃できる相手はいない)
  const guards = candidates.filter((u) => hasKw(u, 'guard'))
  return guards.length ? guards.filter((u) => pool.includes(u)) : pool
}

function traitTargets(state, actor, trait) {
  const all = traitTargetsAll(state, actor, trait)
  if (!trait.filter) return all
  return all.filter((id) => matchUnit(getUnit(state, id), trait.filter)) // 特性の filter: 選べる対象を絞る(例: ロイヤルで速度90以上のフォロワー)
}
function traitTargetsAll(state, actor, trait) {
  switch (trait.target) {
    case 'allyOne': return alliesOf(state, actor).map((u) => u.uid)
    case 'otherAllyOne': return alliesOf(state, actor).filter((u) => u.uid !== actor.uid).map((u) => u.uid)
    case 'allyFieldOne': return [...alliesOf(state, actor), ...summonsOf(state, actor)].map((u) => u.uid) // 自分の場(場のキャラ + 召喚物・アミュレット)から1体
    case 'enemyOne': return enemyOneList(state, actor).map((u) => u.uid)
    case 'enemies': return enemiesOf(state, actor).some(abilityTargetable) ? [null] : []
    default: return [null]
  }
}

function accelActions(state, actor) {
  const ac = actor.accel
  const list = []
  if (state.mp[actor.team] >= (ac.cost ?? 0) && checkCond(state, actor, ac.condition)) {
    for (const target of traitTargets(state, actor, ac)) list.push({ type: 'accelerate', trait: ac.id, target })
  }
  return list
}

// 使えるスペル(プレイヤー能力)。自分のキャラの通常のターン中、まだ使っていない枠で、MPが足りているもの
function spellActions(state, actor) {
  const mp = state.mp[actor.team]
  const full = summonsOf(state, actor).length >= seasonSummonMax(state, actor.team, SUMMON_MAX)
  return state.spells[actor.team]
    .filter((sp) => !sp.used && mp >= spellCostOf(state, actor.team, sp))
    .filter((sp) => !(full && sp.effects.every((e) => e.type === 'summon'))) // 召喚物が満員なら、召喚だけのスペルは使えない
    .flatMap((sp) => [{ type: 'spell', spell: sp.slot }, ...(sp.enhance && mp >= sp.enhance.cost + (spellCostOf(state, actor.team, sp) - sp.cost) ? [{ type: 'spell', spell: sp.slot, enhance: true }] : [])]) // 【エンハンス_N】: MPがNあるときは、エンハンスして使う選択肢も出る
}

// 今行動するユニットが選べる行動の一覧
//  skill = スキル攻撃(ターン終了) / trait = 特性(MPを使う。ターンは続く)
//  evolve = 進化(EPを使う。ターンは続く) / endTurn = 何もせず終える
//  accelerate = アクセラレートの実行(アクセラレートの番のときだけ。実行すると本体の行動を消費する)
// ---------- 1ターンにスキルを発動できる回数 ----------
// 基本は1回。【アクティブ】「1ターンに2回スキルを発動できる」(gainDoubleSkill)を持つと2回(2回目はMPを消費)。
// クレストの常時効果 { type: 'extraSkill', times: N, onlyName } があると、N回まで発動できる(MPは消費しない)。
//   onlyName を書くと、自分の場のその名前のキャラすべてが対象。書かないと、そのクレストを置いたキャラだけ。クレストが消えると元に戻る
function crestSkillMax(state, u) {
  let max = 1
  for (const crest of state.crests[u.team]) {
    const src = crestSource(state, crest)
    if (!src) continue
    for (const p of crest.passives) {
      if (p.trigger !== 'constant' || !checkCond(state, src, p.condition)) continue
      for (const e of p.effects) {
        if (e.type !== 'extraSkill') continue
        const sf = filterOf(e, EFFECT_FILTER_KEYS)
        if (hasFilter(sf) ? matchUnit(u, sf) : u.uid === src.uid) max = Math.max(max, e.times ?? 2)
      }
    }
  }
  return max
}
export const skillLimit = (state, u) => Math.max(u.doubleSkill ? 2 : 1, crestSkillMax(state, u))
// すでに done 回スキルを発動したあと、次の1回に必要なMP(クレストで増えた回数はMPなし、【アクティブ】の2回目はMPを消費)
const nextSkillMp = (state, u, done) => (done === 0 || done < crestSkillMax(state, u) ? 0 : u.doubleSkill ? u.doubleSkill.mpCost : 0)

export function legalActions(state) {
  const actor = getActiveUnit(state)
  if (!actor || state.winner || !actor.alive) return []
  // 効果の対象を選ぶ場面(ファンファーレなど): 選べる対象だけが行動になる
  if (state.pending) return state.pending.candidates.map((uid) => ({ type: 'choose', target: uid }))
  // アクセラレートの番: 実行する(特性を使う) か、見送る(endTurn)
  if (state.activeKind === 'accel') return [...accelActions(state, actor), { type: 'endTurn' }]
  const actions = []
  // 「1ターンにN回スキルを発動できる」(skillLimit)。2回目以降に必要なMPは nextSkillMp
  const skillsDone = actor.skillsThisTurn || 0
  const moreOk = skillsDone >= 1 && skillsDone < skillLimit(state, actor) && state.mp[actor.team] >= nextSkillMp(state, actor, skillsDone)
  const canUseSkill = !actor.isAmulet && !hasKw(actor, 'silence') && (actor.hasActed || hasKw(actor, 'rush') || hasKw(actor, 'dash') || actor.evolved) && (skillsDone === 0 || moreOk)
  const targets = attackableTargets(state, actor)
  if (canUseSkill) for (const t of targets) actions.push({ type: 'skill', target: t.uid })

  if (state.actionsThisTurn < MAX_ACTIONS_PER_TURN) {
    for (const tr of actor.traits) {
      if (tr.charges != null && tr.charges <= 0) continue // 回数つきの特性は、使い切ったら使えない
      if (tr.wait > 0) continue // 『Nターンに一度』の特性は、待ち時間が終わるまで使えない
      if (!tr.repeatable && actor.usedTraits.includes(tr.id)) continue // 同じ特性は1ターンに1回(連続使用できる特性は除く)
      if (state.mp[actor.team] < tr.cost) continue
      if (!checkCond(state, actor, tr.condition)) continue
      for (const target of traitTargets(state, actor, tr)) actions.push({ type: 'trait', trait: tr.id, target, ...(tr.fusion ? { fusion: true } : {}) })
      if (tr.fusion) for (const sp of state.spells[actor.team]) if (!sp.used) actions.push({ type: 'trait', trait: tr.id, target: null, spell: sp.slot, fusion: true }) // 【融合】の素材: 手札のスペル(使わずに消える)
    }
    if (actor.evolvable && !actor.evolved && !state.evoThisTurn && state.ep[actor.team] >= 1 && state.round >= EP_GRANT_ROUND) actions.push({ type: 'evolve' }) // 進化・超進化は、1ターンに合わせて1回
    if (EXPERIMENTAL.superEvolve && actor.evolvable && !actor.evolved && !state.evoThisTurn && state.sep[actor.team] >= 1 && state.round >= SUPER_ROUND) actions.push({ type: 'superEvolve' })
  }
  if (EXPERIMENTAL.extraMp && !state.xmp[actor.team].used && state.xmp[actor.team].count < 2 && actions.length > 0) actions.push({ type: 'extraMp' })
  { const x = EXPERIMENTAL.extraMp && state.xmp[actor.team]; if (x && x.used && x.uid === actor.uid && x.at === state.actionsThisTurn && x.mpAfter === state.mp[actor.team]) actions.push({ type: 'cancelExtraMp' }) } // もう一度押すと取り消せる(MPを使うまで・行動するまで)
  // エクストラMP: 行動を消費しない(ほかに選べる行動があるとき。なにもできないターンは、自動で終わる)
  actions.push(...spellActions(state, actor)) // スペルはキャラの行動を消費しない
  actions.push(...artifactActions(state, actor)) // アーティファクトの【融合】・場に出す(これもキャラの行動を消費しない)
  actions.push({ type: 'endTurn' }) // ターン終了(スキル攻撃ができるときも、攻撃せずに終えられる。CPUは、攻撃できるなら攻撃を選ぶ)
  return actions
}

const sameAction = (a, b) =>
  a.type === b.type && (a.target ?? null) === (b.target ?? null) && (a.trait ?? null) === (b.trait ?? null) && (a.spell ?? null) === (b.spell ?? null) && (a.artifact ?? null) === (b.artifact ?? null) && (a.materials ?? []).join() === (b.materials ?? []).join()

// ---------- ターンとラウンドの進行 ----------

function startRound(state, opts) {
  state.round += 1
  for (const t of ['A', 'B']) if (state.spellCostMods?.[t]) state.spellCostMods[t] = state.spellCostMods[t].filter((m) => m.round >= state.round) // 「このラウンド終了時まで」のコスト増は、ラウンドが変わると終わる
  for (const u of state.units) if (u.buffs.some((b) => b.round != null && b.round < state.round)) u.buffs = u.buffs.filter((b) => !(b.round != null && b.round < state.round)) // untilRound の強化・弱体も同じ
  for (const team of ['A', 'B']) {
    const mm1 = state.mpMax[team]
    state.mpMax[team] = Math.min(MP_CAP, state.mpMax[team] + 1 + (state.round === 1 && state.classTrait?.[team] === 'ドラゴン' ? 1 : 0)) // ドラゴン(クラス特性): ラウンド1の最大MP増加量+1
    seasonMpExtra(state, team, mm1, state.mpMax[team], MP_CAP) // シーズン補正②(ドラゴン)
    seasonMpMax(state, team, mm1, state.mpMax[team], AWAKEN_MP) // シーズン補正(ドラゴン)。この後の recalc で反映される
    state.mp[team] = state.mpMax[team]
  }
  if (state.round === EP_GRANT_ROUND) state.log.push(`ラウンド${EP_GRANT_ROUND}: 進化できるようになった`)
  if (state.round === SUPER_ROUND && EXPERIMENTAL.superEvolve) state.log.push(`ラウンド${SUPER_ROUND}: 超進化できるようになった`)
  if (state.round === EXTRA_MP_RESET_ROUND) for (const t of ['A', 'B']) if (state.xmp[t].used) { state.xmp[t].used = false; state.log.push('エクストラMPをもう一度使えるようになった') } // 使用済みなら、再使用できる
  const waiting0 = new Set(state.units.filter((u) => u.alive && u.curAV < WAIT_AV).map((u) => u.uid)) // ラウンドの頭にすでに待っていた者(疾走の人どうしは、これまでどおり速度で並ぶ)
  for (const u of state.units) {
    if (u.alive && !EXPERIMENTAL.dashNoAv && hasKw(u, 'dash')) { advanceAV(state, u, u.baseAV, waiting0); emit(state, 'av', { target: u.uid, dir: 'up', pct: 100 }) } // 疾走: 行動順100%アップ
  }
  for (const team of ['A', 'B']) {
    fireCrests(state, team, 'roundStart', null, opts)
  }
  resolveDeaths(state, opts)
  recalc(state) // ラウンドが進むと奥義ゲージも変わる
}

function beginTurn(state, unit, opts) {
  state.handoff = null
  state.actionsThisTurn = 0
  state.evoThisTurn = false
  state.turnSeq = (state.turnSeq || 0) + 1 // ターンの通し番号(oncePerTurn の能力が、ターンごとに1回までを数えるため)
  emit(state, 'turn', { uid: unit.uid, name: unit.name, team: unit.team })
  if (state.evolveReadyShown && !state.evolveReadyShown[unit.team] && state.round >= EP_GRANT_ROUND) {
    state.evolveReadyShown[unit.team] = true // 味方は味方のターン、敵は敵のターンの頭に、それぞれ1回
    if (state.ep[unit.team] >= 1) emit(state, 'evolveReady', { team: unit.team })
  }
  unit.usedTraits = []
  unit.skillsThisTurn = 0
  for (const tr of unit.traits || []) if (tr.wait > 0) tr.wait -= 1
  if (unit.stealthEvery && !unit.stealth && unit.stealthTimer != null) {
    unit.stealthTimer += 1
    if (unit.stealthTimer >= unit.stealthEvery) { unit.stealth = true; unit.stealthTimer = null; state.log.push(`${unit.name}は再び【潜伏】した`) }
  }
  recalc(state) // アクティブ(自ターン中だけ有効)をここで反映

  // カウントダウン: 自分のターン開始時に1つ進み、0になったら破壊される
  if (unit.countdown != null) {
    unit.countdown -= 1
    if (unit.isAmulet && seasonCountdown(state, unit.team)) recalc(state) // シーズン補正(ビショップ)
    emit(state, 'countdown', { target: unit.uid, amount: -1 }) // 演出: 青い球と白い光(カウントダウンが進むたび)
    if (unit.countdown <= 0) {
      state.log.push(`${unit.name}のカウントダウンが0になり、破壊された`)
      unit.hp = 0
      unit.alive = false
      resolveDeaths(state, opts)
      return
    }
  }
  checkSupport(state, unit, opts) // 【支援】: 支援フィールドのキャラが、条件を満たしたら【直接召喚】される
  fireCrests(state, unit.team, 'turnStart', unit, opts) // クレストの【(持ち主の)ターン開始時】: カウントダウンを進める前に働く(カウントダウン_2なら2回働く)
  for (const crest of [...state.crests[unit.team]]) {
    if (crest.sourceUid === unit.uid) tickCrest(state, crest, opts)
  }
  fireCrests(state, unit.team, 'allyTurnStart', unit, opts)
  fire(state, 'turnStart', unit, { opts }) // 【自分のターン開始時】(バリア_N など)
  if (!unit.hasActed && !unit.noFanfare) {
    // ファンファーレのときに、エンハンスのコストを払えるなら、同時に発動する(ファンファーレ → 下位 → 上位の順。左のログは1つにまとめる)。
    // 自分で対象を選ぶ特性(target が 'self' 以外)は、自動では使わない
    const enh = unit.traits.filter((t) => isEnhance(t) && t.target === 'self' && t.cost <= state.mp[unit.team] && !unit.usedTraits.includes(t.id) && checkCond(state, unit, t.condition)).sort((a, b) => b.cost - a.cost)[0]
    unit.fanfareEnhance = enh && unit.passiveObjs.some((p) => p.trigger === 'fanfare') ? enh : null
    fire(state, 'fanfare', unit, { opts, allowPending: true }) // 最初のターン開始時だけ(選ぶ効果は、プレイヤーが選ぶまで待つ)
    const fe = unit.fanfareEnhance
    unit.fanfareEnhance = null
    if (fe && !state.pending && unit.alive && state.mp[unit.team] >= fe.cost) doTrait(state, unit, { trait: fe.id, target: null, withFanfare: true }, opts)
  }
  resolveDeaths(state, opts)
}

// 行動中のアミュレット(証拠・土の印)が、新しいものに統合されて消えたとき: ターンは終わらず、新しいアミュレットが引き継いで、またアクトできる
// (アクトしたかどうかは、アミュレット1つずつ数える。新しいものは、まだ何もしていない)
function takeOver(state) {
  const id = state.handoff
  state.handoff = null
  if (!id || state.winner) return null
  const nu = getUnit(state, id)
  if (!nu || !nu.alive) return null
  state.active = nu.uid
  state.activeKind = 'main'
  nu.usedTraits = []
  nu.skillsThisTurn = 0
  state.actionsThisTurn = 0
  state.evoThisTurn = false
  recalc(state)
  return nu
}
function afterVanishedActor(state, opts) {
  const nu = takeOver(state)
  if (!nu) return advance(state, opts)
  const acts = legalActions(state)
  if (acts.length === 1 && acts[0].type === 'endTurn' && !state.keepTurn?.[nu.team]) { endTurn(state, nu); return advance(state, opts) }
  return state
}

function endTurn(state, actor) {
  if (actor.doubleSkill?.turnOnly) actor.doubleSkill = null // 「そのターン中」の2回スキルは、ターン終了で消える
  actor.hasActed = true
  if (!actor.isAmulet && actor.field === 'main') checkSupport(state, actor, {}, 'turnEnd') // 【支援】: 味方のターン終了時に、条件を満たしたら【直接召喚】
  if (actor.alive) { // クレストの【ターン終了時】: そのクレストを持つキャラ自身のターンが終わるときに働く
    fireCrests(state, actor.team, 'turnEnd', actor, undefined)
    fireCrests(state, actor.team, 'allyTurnEnd', actor, {}) // クレストの【味方のターン終了時】: 味方(自分のチームのキャラ・召喚物)のターンが終わるとき
    resolveDeaths(state)
  }
  if (actor.alive) { // 【ターン終了時】(自分のターンが終わるとき): 場のキャラ・召喚物自身の能力
    fire(state, 'turnEnd', actor, {})
    resolveDeaths(state)
  }
  for (const f of seasonFairies(state, actor.team)) { // シーズン補正②(エルフ): 自分のターン終了時に、フェアリーがすべて進化する
    if (f.alive && !f.evolved) doEvolve(state, f, {}, true)
  }
  resolveDeaths(state)
  for (const u of inFireOrder(state.units)) { // 【味方のターン終了時】: 味方のキャラのターンが終わるとき、場の味方(キャラ・召喚物・アミュレット)の能力が働く
    if (!u.alive || u.team !== actor.team) continue
    fire(state, 'allyTurnEnd', u, { other: actor })
  }
  resolveDeaths(state)
  for (const u of inFireOrder(state.units)) { // 【相手のターン終了時】: 相手のキャラのターンが終わるときに、場のキャラ・召喚物の能力が働く
    if (!u.alive || u.team === actor.team) continue
    fire(state, 'enemyTurnEnd', u, {})
  }
  resolveDeaths(state)
  actor.curAV = actor.baseAV
  actor.acts = (actor.acts || 0) + 1
  if (actor.tempKeywords?.length) { // 「自分のターン終了時まで」持つキーワード(スキル発動不可など)は、ここで無くなる
    actor.keywords = actor.keywords.filter((k) => !actor.tempKeywords.includes(k))
    actor.tempKeywords = []
  }
  for (const w of state.units) { // 「相手のキャラクターすべてのターン終了まで」持つキーワード: 相手のキャラ(いまターンを終えた actor)を、待つ一覧から外す。全員終えた(または倒れた)ら、無くなる
    if (!w.tempEnemyKw?.length || w.team === actor.team) continue
    for (const en of w.tempEnemyKw) en.wait = en.wait.filter((id) => id !== actor.uid && state.units.find((x) => x.uid === id)?.alive)
    for (const en of w.tempEnemyKw.filter((x) => !x.wait.length)) { w.keywords = w.keywords.filter((x) => x !== en.k); state.log.push(`${w.name}の【${KEYWORDS[en.k]?.label || en.k}】はなくなった`) }
    w.tempEnemyKw = w.tempEnemyKw.filter((x) => x.wait.length)
  }
  tickBuffs(state, actor)
  state.turns += 1
  state.active = null
  state.activeKind = null
  recalc(state)
}

// 効果ターンの数え方: ふつうは、効果を持っている本人のターンが終わるたびに1減る。
// turnsBy: 'source' の効果(owner が付いている)は、かけた本人のターンが終わるたびに減る。かけた本人が倒れたら、消える
function tickBuffs(state, actor) {
  const ownerAlive = (uid) => state.units.some((x) => x.uid === uid && x.alive)
  for (const u of state.units) {
    u.buffs = u.buffs
      .map((b) => {
        if (b.turns == null) return b
        const mine = b.owner ? b.owner === actor.uid : u === actor
        return mine ? { ...b, turns: b.turns - 1 } : b
      })
      .filter((b) => (b.turns == null || b.turns > 0) && (!b.owner || ownerAlive(b.owner)))
  }
}

// 行動順アップ(%アップ・疾走など、すべて共通): 行動値を amount 減らす(0未満にはならない)。
// ただし、すでに行動値0付近で行動を待っているほかのユニットは飛び越えられない(その直後に並ぶ)。
// only を渡すと、待っている者をその中のユニットだけに限る
const WAIT_AV = 1e-4 // これより小さい行動値は「行動を待っている」
const WAIT_STEP = 1e-6 // 待っている者のすぐ後ろ(同じ行動値だと速度で追い越せてしまうので、わずかに後ろにする)
export function advanceAV(state, unit, amount, only = null) {
  if (unit.curAV < WAIT_AV) return // 自分がすでに待っているなら、そのまま
  let floor = 0
  const wait = (av) => { if (av < WAIT_AV && av + WAIT_STEP > floor) floor = av + WAIT_STEP }
  for (const o of state.units) {
    if (!o.alive || o === unit || o.uid === state.active || (only && !only.has(o.uid))) continue // 今まさに行動している者は、待っているとは数えない
    wait(o.curAV)
    if (o.accel && !o.accelSpent) wait(o.accel.curAV)
  }
  unit.curAV = Math.max(floor, unit.curAV - amount)
}

// 行動バー上の全員の行動値を同じだけ進める(本体もアクセラレートも)
function shiftAV(state, amount) {
  for (const u of state.units) {
    if (!u.alive) continue
    u.curAV = Math.max(0, u.curAV - amount)
    if (u.accel && !u.accelSpent) u.accel.curAV = Math.max(0, u.accel.curAV - amount)
  }
  for (const team of ['A', 'B']) {
    const cr = state.comboReset[team]
    if (cr) cr.curAV = Math.max(0, cr.curAV - amount)
    if (state.fate?.[team]) state.fate[team].curAV = Math.max(0, state.fate[team].curAV - amount)
    for (const c of state.crests[team]) if (c.slot) c.slot.curAV = Math.max(0, c.slot.curAV - amount)
  }
}

// アクセラレートの行動が終わったとき。実行したなら本体の行動も消費し、本体とアクセラレートの行動値を初期値に戻す
// (見送ったときは、アクセラレートの行動値だけ初期値に戻る)
function endAccel(state, unit, executed) {
  unit.accel.curAV = unit.accel.baseAV
  unit.accelActs = (unit.accelActs || 0) + 1
  unit.accelSpent = true // アクセラレートは、バトル中1ユニットにつき最初の1回だけ(実行しても見送っても、行動バーから消える)
  if (executed) { unit.curAV = unit.baseAV; unit.acts = (unit.acts || 0) + 1 }
  state.turns += 1
  state.active = null
  state.activeKind = null
  recalc(state)
}

function checkWinner(state) {
  // 勝敗は場のキャラだけで決まる(召喚物は数えない。ただし、【直接召喚】されたユニットは含まれる)
  const inGame = (team) => state.units.some((u) => u.team === team && u.alive && (u.field === 'main' || u.directSummoned))
  const aAlive = inGame('A')
  const bAlive = inGame('B')
  if (aAlive && bAlive) return null
  if (aAlive) return 'A'
  if (bAlive) return 'B'
  return 'draw'
}

// 次に行動するユニットを決める。選べる行動がない(終了のみ)ときは自動で飛ばす
function advance(state, opts) {
  for (let guard = 0; guard < 3000; guard++) {
    const winner = checkWinner(state)
    if (winner) {
      state.winner = winner
      state.active = null
      return state
    }
    if (state.turns > MAX_TURNS) {
      state.log.push('決着がつかないため、引き分けになりました')
      state.winner = 'draw'
      state.active = null
      return state
    }
    const alive = state.units.filter((u) => u.alive)
    // 行動バー上の枠: キャラ本体と、アクセラレート(あれば)は別々の枠
    const slots = []
    for (const u of alive) {
      slots.push({ u, kind: 'body', av: u.curAV, spd: u.base.spd }) // 行動値が同じときは、基礎速度が高いほうが先(速度バフなどの一時的な変化は見ない)
      if (u.accel && !u.accelSpent) slots.push({ u, kind: 'accel', av: u.accel.curAV, spd: u.accel.speed })
    }
    // βのコンボリセット: 味方のアクションバーに並ぶシステムターン(同じ行動値なら、キャラの行動のあとに回る)
    for (const team of ['A', 'B']) {
      const cr = state.comboReset[team]
      if (cr) slots.push({ u: null, kind: 'comboReset', team, av: cr.curAV, spd: -1 })
    }
    // 死神ユニット・勝利ユニット(プレイヤーごと。キャラの行動のあとに回る)
    for (const team of ['A', 'B']) if (state.fate?.[team]) slots.push({ u: null, kind: 'fate', team, av: state.fate[team].curAV, spd: -3 })
    // 持ち主のいないクレストのカウントダウン(元の持ち主の速度で並ぶ。コンボリセットと同じく、キャラの行動のあとに回る)
    for (const team of ['A', 'B']) for (const c of state.crests[team]) if (c.slot) slots.push({ u: null, kind: 'crest', crest: c, team, av: c.slot.curAV, spd: -2 })
    let slot = slots[0]
    for (const sl of slots) {
      const tie = Math.abs(sl.av - slot.av) <= EPS
      if (sl.av < slot.av - EPS || (tie && (sl.spd > slot.spd || (sl.spd === slot.spd && ((sl.kind === 'accel' && slot.kind === 'body') || (sl.kind === slot.kind && sl.u && slot.u && actionRate(state, sl.u) > actionRate(state, slot.u))))))) slot = sl
    }
    const next = slot.u // コンボリセットのときは null

    // ラウンドの境目が先に来るなら、先にラウンドを進める
    const toBoundary = state.round * ROUND_AV - state.totalAV
    if (toBoundary <= slot.av + EPS) {
      shiftAV(state, toBoundary)
      state.totalAV += toBoundary
      startRound(state, opts)
      continue
    }

    shiftAV(state, Math.max(0, slot.av))
    state.totalAV += Math.max(0, slot.av)

    if (slot.kind === 'fate') { // 死神ユニット(そのプレイヤーは敗北)・勝利ユニット(そのプレイヤーは勝利)の番。同時に来たら、勝利が先(同じ種類どうしは引き分け)
      const due = ['A', 'B'].filter((t) => state.fate[t].curAV <= EPS)
      const wins = due.filter((t) => state.fate[t].kind === 'victory'), loses = due.filter((t) => state.fate[t].kind === 'reaper')
      const win = wins.length === 1 ? wins[0] : loses.length === 1 && !wins.length ? (loses[0] === 'A' ? 'B' : 'A') : null
      for (const t of due) state.log.push(state.fate[t].kind === 'victory' ? `${t === 'A' ? '自分' : '相手'}側の勝利ユニットのターンが来た` : `${t === 'A' ? '自分' : '相手'}側の死神ユニットのターンが来た`)
      state.winner = win || 'draw'
      state.active = null
      return state
    }

    if (slot.kind === 'crest') { // 持ち主のいないクレストの番: カウントダウンが1つ進む(行動は選ばない)
      slot.crest.slot.curAV = slot.crest.slot.baseAV
      state.log.push(`クレスト【${slot.crest.name}】のカウントダウンが進んだ`)
      tickCrest(state, slot.crest, opts)
      resolveDeaths(state, opts)
      continue
    }

    if (slot.kind === 'comboReset') { // システムターン: コンボ持ちの味方全員のコンボ数を0に戻す(行動は選ばない)
      const holders = comboHolders(state, slot.team)
      const before = state.comboCount[slot.team]
      state.comboCount[slot.team] = 0 // コンボカウントはチーム共有
      if (seasonComboReset(state, slot.team)) recalc(state)
      state.log.push(`${slot.team === 'A' ? '自分' : '相手'}側のコンボリセット(コンボ${before}→0)`)
      const cr = state.comboReset[slot.team]
      cr.curAV = cr.baseAV
      continue
    }

    state.active = next.uid
    state.activeKind = slot.kind

    if (slot.kind === 'accel') {
      recalc(state)
      if (legalActions(state).length === 1) { // 実行できないときは見送る
        state.log.push(`${next.name}のアクセラレートは使えず、見送った`)
        endAccel(state, next, false)
        continue
      }
      return state
    }

    beginTurn(state, next, opts)

    if (checkWinner(state)) continue
    if (!next.alive) {
      state.active = null
      state.activeKind = null
      recalc(state)
      continue
    }
    const actions = legalActions(state)
    if (actions.length === 1 && actions[0].type === 'endTurn' && !state.keepTurn?.[next.team]) {
      state.log.push(`${next.name}は様子を見ている(入場直後はスキルを使えない)`)
      endTurn(state, next)
      continue
    }
    return state
  }
  throw new Error('バトルが終わりませんでした')
}

// ---------- 行動の実行 ----------

// 潜伏を失う。【潜伏_N】は、自分のターンがN回始まると潜伏が戻る(【潜伏】だけなら二度と戻らない)
function loseStealth(u) {
  if (!u.stealth) return
  u.stealth = false
  if (u.stealthEvery) u.stealthTimer = 0
}

function doSkill(state, actor, targetUid, opts) {
  const target = getUnit(state, targetUid)
  const skill = actor.skill
  loseStealth(actor) // 攻撃したら潜伏を失う
  state.atkTurn = { ...(state.atkTurn || {}), [actor.team]: state.turns }

  // 攻撃時・交戦時の能力(ダメージ計算の前に働く)
  fire(state, 'onAttack', actor, { other: target, opts })
  fireCrestsOnAttack(state, actor, target, opts)
  if (!target.alive) { // 攻撃時の能力で、ターゲットがもう破壊されていた(メドゥーサなど): 破壊だけで済ませ、スキルの攻撃は出さない(破壊のエフェクトを2回出さない)
    recalc(state)
    resolveDeaths(state, opts)
    if (actor.field === 'main') countLink(state, actor, opts)
    emit(state, 'sync')
    return
  }
  fire(state, 'onEngage', actor, { other: target, opts })
  fire(state, 'onEngage', target, { other: actor, opts })
  recalc(state)

  emit(state, 'attack', { src: actor.uid, target: target.uid, skill: skill.name })
  state.means = skill.name // これから与えるダメージの攻撃手段(攻撃時の能力が働いたあとに決める)
  const { damage, isCrit } = calcDamage(actor, target, skill, { ...opts, bySkill: true })
  // 必殺: 攻撃で相手の召喚物にダメージを与えたとき、残り体力に関係なく破壊する(最大HPの割合ダメージはない)
  const finDealt = 0
  const dealt = applyDamage(state, actor, target, damage, skill.type === 'true', skill.type)
  if (dealt > 0 || finDealt > 0) {
    if (dealt > 0) {
      if (isCrit && state.rec) { const ev = [...state.events].reverse().find((e) => e.type === 'damage' && e.target === target.uid && e.means !== '必殺'); if (ev) ev.crit = true }
      state.log.push(`${actor.name}の「${skill.name}」! ${target.name}に${Math.round(dealt)}ダメージ${isCrit ? '(クリティカル!)' : ''}`)
    } else {
      state.log.push(`${actor.name}の「${skill.name}」!`)
    }
    const total = dealt + finDealt
    if (hasKw(actor, 'drain') || seasonDrain(state, actor)) allocateHeal(state, actor.team, total) // ドレイン: 自分のキャラクターに割りふって回復
  } else {
    state.log.push(`${actor.name}の「${skill.name}」!`)
  }
  if (hasKw(actor, 'finisher') && target.field === 'summon' && !target.isAmulet) { // 必殺: ダメージが0でも、相手の召喚物は破壊される
    if (target.alive) {
      target.hp = 0
      target.alive = false
      target.killedBy = target.killedBy || actor.uid
      state.log.push(`【必殺】${target.name}は破壊された`)
      for (const e of state.events) if (e.type === 'damage' && e.target === target.uid && e.src === actor.uid) e.noNum = true // 必殺の破壊が働いたときは、ダメージの数字を画面に出さない(計算・ログは、そのまま)
    }
  }
  if (actor.superEvolved && !target.alive && target.uid !== actor.uid) { // 超進化: 攻撃して相手のフォロワーを破壊したとき(必殺などの能力で破壊したときも)、相手のキャラクターに100ダメージを割りふる
    state.log.push(`【超進化】${target.name}を破壊したので、相手のキャラクターに${SUPER_SPLASH}ダメージを割りふる`)
    const keep = state.means; state.means = '超進化'
    allocateDamage(state, actor, SUPER_SPLASH, 'chars', 'true')
    state.means = keep
  }
  { // シーズン補正②: ビショップの装破ダメージ(防御力の75%。防御・アーマー・耐性を無視)・ロイヤルの次回強化・ウィッチの耐性ダウン
    const pierce = seasonPierce(state, actor, target)
    if (pierce > 0) {
      target.hp -= pierce; target.hpDown = 'damage'
      if (target.hp <= 0) { target.hp = 0; target.alive = false; target.killedBy = actor.uid }
      emit(state, 'damage', { src: actor.uid, target: target.uid, amount: pierce, means: '装破', dmgType: 'finisher' })
      state.log.push(`【装破】${target.name}に${pierce}の装破ダメージ`)
    }
    if (seasonSkillHit(state, actor, target, skill)) recalc(state)
  }
  resolveDeaths(state, opts)
  if (actor.field === 'main') countLink(state, actor, opts) // 連携は場のキャラのスキルだけ数える
  emit(state, 'sync')
}

// 連携: 味方がスキルを発動した回数を数える。【連携_N】は、回数がNに達したときに働く
function countLink(state, actor, opts) {
  state.link[actor.team] += 1
  const count = state.link[actor.team]
  for (const u of state.units) {
    if (!u.alive || u.team !== actor.team) continue
    for (const p of u.passiveObjs) {
      if (p.trigger !== 'link' || p.min !== count || !checkCond(state, u, p.condition)) continue
      state.log.push(`${u.name}の【連携_${p.min}】`)
      runEffects(state, u, p.effects, { opts })
    }
  }
  resolveDeaths(state, opts)
}

// 味方の特性が使われたとき、コンボを持つ味方のカウントを1つ進める
// (コンボ持ちのターンが終わってから、次にそのキャラのターンが来るまでの間に使われた特性を数える)
function countCombos(state, actor, opts) {
  const cb0 = state.comboCount[actor.team]
  state.comboCount[actor.team] += 1 // コンボカウントはプレイヤー(チーム)に蓄積する(特性を使ったのが誰でも数える)
  if (seasonComboUp(state, actor.team, cb0, cb0 + 1)) recalc(state)
  for (const u of state.units) {
    if (!u.alive || u.team !== actor.team) continue
    const combos = u.passiveObjs.filter((p) => p.trigger === 'combo')
    if (!hasComboAbility(u)) continue
    const count = comboOf(state, u)
    for (const p of combos) {
      if (p.min !== count || !checkCond(state, u, p.condition)) continue
      state.log.push(`${u.name}の${bracket(p.name || 'コンボ')}(${count}コンボ)`)
      runEffects(state, u, p.effects, { opts })
    }
  }
}

function doTrait(state, actor, action, opts) {
  const trait = actor.traits.find((t) => t.id === action.trait)
  const liberationNow = gaugeOf(state, actor.team) >= LIBERATION_GAUGE // 使う時点の【解放奥義】(このあと、使ったぶんでゲージが1増えるので、先に控える)
  state.mp[actor.team] -= trait.cost
  state.traitCount[actor.team] += 1 // 奥義ゲージに数えられる
  actor.usedTraits.push(trait.id)
  if (trait.charges != null) trait.charges -= 1
  if (trait.cooldown) trait.wait = trait.cooldown // 使ったあと、自分のターンが cooldown 回まわってくるまで使えない
  recalc(state)
  state.log.push(`${actor.name}の特性【${trait.name}】(MP${trait.cost})`)
  if (actor.isAmulet && trait.id === 'act') emit(state, 'act', { target: actor.uid }) // アミュレットの【アクト】の演出・音(動画 12/19 222628)
  // 【エンハンス】は、上位を発動すると、下位(同じキャラの、コストが低いエンハンス)もすべて発動する(汎用の仕様)。下位 → 上位の順に効果を行い、下位も、このターンは使い済みにする
  const lowers = isEnhance(trait) ? actor.traits.filter((t) => isEnhance(t) && t.id !== trait.id && t.cost < trait.cost).sort((a, b) => a.cost - b.cost) : []
  // 左のログは1つにまとめる(下位 → 上位の順に、文をつなげる。発動したぶんだけ出る)
  if (!action.withFanfare) noteAbility(state, '特性', actor.name, trait.name, trait.desc, actor.team, lowers.length ? [...lowers, trait].map((t) => t.log ?? '').join('') : trait.log, actor.uid)
  if (isEnhance(trait)) seasonEnhance(state, actor.team) // シーズン補正(ロイヤル)。エンハンス1回につき1回(下位の累積では増えない)
  for (const lo of lowers) {
    if (!actor.usedTraits.includes(lo.id)) actor.usedTraits.push(lo.id)
    state.log.push(`${actor.name}の特性【${lo.name}】(エンハンスの累積)`)
    runEffects(state, actor, lo.effects, { opts, chosen: action.target })
  }
  if (trait.fusion) { // 【融合】: 選んだ素材(自分の場のユニット / 手札のスペル)は消える。そのあと、これの【融合したとき】が働く
    let mat = null
    if (action.spell != null) {
      const sp = state.spells[actor.team].find((x) => x.slot === action.spell)
      if (sp) { sp.used = true; state.log.push(`スペル【${sp.name}】を素材に融合した`) }
    } else if (action.target != null) {
      mat = getUnit(state, action.target)
      if (mat && mat.alive) { state.log.push(`${mat.name}を素材に融合した`); vanishUnit(state, mat) }
    }
    fire(state, 'onFuse', actor, { opts, other: mat })
  }
  runEffects(state, actor, trait.effects, { opts, chosen: action.target, liberation: liberationNow })
  if (!state.pending) for (const a of inFireOrder(state.units.filter((x) => x.alive && x.team === actor.team && !x.isAmulet))) fire(state, 'allyTrait', a, { other: actor, opts }) // 味方が特性を発動したとき(自分の特性も含む)
  // アミュレットの【アクト】をしたとき: 同じ側の場のキャラの【味方がアミュレットをアクトしたとき】が働く
  if (actor.isAmulet) fireCrestsOnAmuletAct(state, actor, opts) // クレストの【味方がアミュレットをアクトしたとき】
  if (actor.isAmulet) for (const a of inFireOrder(state.units.filter((x) => x.alive && x.team === actor.team && !x.isAmulet))) fire(state, 'allyAmuletAct', a, { other: actor, opts })
  countCombos(state, actor, opts)
  resolveDeaths(state, opts)
  emit(state, 'sync')
}

// スペルを使う: MPを払い、効果を行う。キャラの行動(スキル・特性)は消費しない。特性として数えられる(奥義ゲージ・コンボが増える)
function doSpell(state, actor, action, opts) {
  const sp0 = state.spells[actor.team].find((x) => x.slot === action.spell)
  const enh = action.enhance && sp0.enhance ? sp0.enhance : null // 【エンハンス_N】で使うとき: コストは N、効果は「ふつうの効果 + エンハンスの効果」
  const sp = enh ? { ...sp0, cost: enh.cost + (spellCostOf(state, actor.team, sp0) - sp0.cost), effects: [...sp0.effects, ...enh.effects], desc: `${sp0.desc} ${enh.desc || ''}`.trim(), log: [sp0.log, enh.log].filter(Boolean).join(' ') || undefined } : sp0
  state.mp[actor.team] -= sp.cost
  state.traitCount[actor.team] += 1
  sp0.used = true
  // スペルブーストが起きるとき(1) スペルという能力を発動したとき(基本): 発動したスペル自身は除く、スペルセットの【スペルブースト時】持ちと、場の【スペルブースト時】持ちのキャラが、1回スペルブーストする
  //   (2) 「スペルブーストする」という能力が働いたとき → runEffects の boost / boostPick
  state.boost[actor.team] += 1
  boostSpells(state, actor.team, 1, sp0)
  boostFieldUnits(state, actor.team, 1)
  state.log.push(`${actor.team === 'A' ? '自分' : '相手'}のスペル【${sp.name}】(MP${sp.cost})`)
  state.casting = sp.name
  state.castingSlot = sp.slot
  noteAbility(state, 'スペル', actor.team === 'A' ? '自分' : '相手', sp.name, sp.desc, actor.team, sp.log)
  recalc(state)
  runEffects(state, actor, sp.effects, { opts, spell: true, allowPending: true })
  state.casting = null
  state.castingSlot = null
  if (state.pending) { emit(state, 'sync'); return } // モードを選んだあとに、続きを行う
  countCombos(state, actor, opts)
  resolveDeaths(state, opts)
  emit(state, 'sync')
}

// アクセラレートを実行する(特性と同じようにMPを使い、特性の発動回数として数える)
function doAccelerate(state, actor, action, opts) {
  const ac = actor.accel
  state.mp[actor.team] -= ac.cost ?? 0
  state.traitCount[actor.team] += 1
  recalc(state)
  state.log.push(`${actor.name}の【${ac.name}】(MP${ac.cost ?? 0})`)
  noteAbility(state, `アクセラレート_${ac.speed}`, actor.name, ac.name, ac.desc, actor.team)
  runEffects(state, actor, ac.effects, { opts, chosen: action.target })
  countCombos(state, actor, opts)
  resolveDeaths(state, opts)
  emit(state, 'sync')
}

// 進化: EPを1つ使い、HPと攻撃力が+200、突進と同じ効果(進化したターンからスキルを使える)を得る
const EVOLVE_BONUS = 200 // 進化で増える攻撃力・体力
// 【支援】: 支援フィールドのキャラ(まだ場にいない)の、直接召喚のきっかけ。passives の trigger: 'support' に書く
//   when: 'slowestTurnStart' = 自分の場の元の速度最小のキャラクターのターン開始時 / 'allyTurnEnd' = 味方のターン終了時 / 省略時 = 自分のキャラのターン開始時すべて
//   condition: 通常の条件(evolveTotal など)
// 【支援】の when: 'summoned' = 自分のフォロワーが召喚されたとき(その召喚のファンファーレなどが済んだあと)に条件を見る。直接召喚のなかでの召喚では、もう一度見ない
function checkSupportOnSummon(state, team, opts) {
  if (state.supportBusy || !state.support?.[team]?.length) return
  const rep = state.units.find((x) => x.team === team && x.alive && x.field === 'main' && !x.isAmulet)
  if (!rep) return
  state.supportBusy = true
  try {
    for (const def of [...state.support[team]]) {
      const p = (def.passives || []).find((x) => x && x.trigger === 'support')
      if (!p || p.when !== 'summoned' || !checkCond(state, rep, p.condition || {})) continue
      directSummon(state, team, def, opts)
    }
  } finally { state.supportBusy = false }
}

function checkSupport(state, unit, opts, phase = 'turnStart') {
  if (unit.isAmulet || unit.field !== 'main') return
  for (const def of [...(state.support?.[unit.team] || [])]) {
    const p = (def.passives || []).find((x) => x && x.trigger === 'support')
    if (!p) continue
    if ((p.when === 'allyTurnEnd' ? 'turnEnd' : 'turnStart') !== phase) continue // when: 'allyTurnEnd' = 味方のターン終了時 / それ以外 = ターン開始時
    const c = { ...(p.condition || {}), ...(p.when === 'slowestTurnStart' ? { lowestBaseSpd: true } : {}) }
    if (!checkCond(state, unit, c)) continue
    directSummon(state, unit.team, def, opts)
  }
}

// 【直接召喚】: 支援フィールドのキャラを、召喚フィールドに配置する(召喚物フィールドが満員のときは出せず、支援フィールドに残る)
// 直接召喚されたユニットは、勝利条件に含まれる(主キャラクターが全員倒されても、生きているあいだは戦闘が終わらない = checkWinner)
function directSummon(state, team, def, opts) {
  const u = summon(state, { team, name: def.name }, def, {})
  if (!u) return null
  state.support[team] = state.support[team].filter((d) => d !== def)
  u.directSummoned = true
  state.log.push(`${def.name}が【直接召喚】された`)
  fire(state, 'directSummon', u, { opts })
  const sp = (def.passives || []).find((x) => x && x.trigger === 'support')
  if (sp?.effects?.length) { // 【支援】に書かれた効果は、直接召喚されたときに働く
    noteAbility(state, passiveLabel(sp), u.name, '', sp.desc, u.team, sp.log || '')
    runEffects(state, u, sp.effects, { opts })
  }
  return u
}

// 超進化: SEPを1つ消費して、攻撃力・体力+300。場に出たターンでも攻撃できる。自分のターン中は、受けるダメージが0で、能力で破壊されない。攻撃して相手のフォロワーを破壊したとき、相手のキャラクターに100ダメージを割りふる
function doSuperEvolve(state, actor, opts, free = false) { // free: 能力の効果で超進化する(SEPは使わない。進化と同じく、【進化時】は働かない)
  noteAbility(state, '超進化', actor.name, '', `攻撃力・体力+${SUPER_BONUS}。自分のターン中、受けるダメージを0にして、能力によって破壊できない。`, actor.team)
  if (!free) { state.sep[actor.team] -= 1; state.evoThisTurn = true }
  actor.evolved = true
  actor.superEvolved = true // 超進化したフォロワーは、進化したフォロワーとしても扱う
  if (!actor.isAmulet) state.evolveCount[actor.team] = (state.evolveCount[actor.team] || 0) + 1
  actor.maxHp += SUPER_BONUS
  actor.hp += SUPER_BONUS
  actor.buffs.push({ stat: 'atk', pct: 0, flat: SUPER_BONUS, turns: null })
  state.log.push(`${actor.name}は超進化した!(攻撃力・体力+${SUPER_BONUS})`)
  recalc(state)
  emit(state, 'evolve', { target: actor.uid, super: true })
  if (!free) fire(state, 'onEvolve', actor, { opts, allowPending: true }) // 【進化時】は、超進化でも働く(能力の効果での超進化は除く)
  if (!free && !state.pending) fire(state, 'onSuperEvolve', actor, { opts, allowPending: true })
  if (!state.pending) fire(state, 'onEvolved', actor, { opts, allowPending: true })
  if (!free && !state.pending) resolveDeaths(state, opts)
  emit(state, 'sync')
}

function doEvolve(state, actor, opts, free = false) { // free: 能力の効果で進化する(EPは使わない。死亡の処理は、呼び出し元がまとめて行う)
  noteAbility(state, '進化', actor.name, '', '攻撃力・体力+200、【突進】を得る。', actor.team) // 能力の表示は、数値が変わる前の盤面で出す(演出の前に強くならないように)
  if (!free) { state.ep[actor.team] -= 1; state.evoThisTurn = true }
  actor.evolved = true
  if (!actor.isAmulet) state.evolveCount[actor.team] = (state.evolveCount[actor.team] || 0) + 1
  actor.maxHp += EVOLVE_BONUS
  actor.hp += EVOLVE_BONUS
  actor.buffs.push({ stat: 'atk', pct: 0, flat: EVOLVE_BONUS, turns: null })
  state.log.push(`${actor.name}は進化した!(攻撃力・体力+${EVOLVE_BONUS})`)
  recalc(state)
  emit(state, 'evolve', { target: actor.uid }) // 進化の演出(盤面の数字も、ここで進化後になる)
  if (!free) fire(state, 'onEvolve', actor, { opts, allowPending: true }) // 【進化時】は、EPを使った進化のときだけ働く。選ぶ効果は、プレイヤーが選ぶまで待つ
  if (!state.pending) fire(state, 'onEvolved', actor, { opts, allowPending: true }) // 【進化したとき】(これが進化したとき)は、EPを使わない進化でも働く
  if (!free && !state.pending) resolveDeaths(state, opts)
  emit(state, 'sync')
}

// 行動を実行して、次の行動待ちの状態を返す(元の状態は書き換えない)
//  特性・進化を使った場合は、同じユニットのターンが続く
let seasonRng = Math.random // シーズン補正(ウィッチ)の確率用。applyAction の opts.rng を使う
// 対象を続けて選ぶ(「相手2体を選ぶ」など): targets を1体ずつ choose として順に行う。最後まで選んだあとに、まとめて効果が働く。
// 起きたことの記録(events)は、全部つなげて返す。途中で選べない対象があれば、全体が失敗する(状態は変わらない)
function applyChooseMany(prev, action, opts) {
  const targets = Array.isArray(action.targets) ? action.targets : []
  if (!prev.pending || prev.pending.modes || prev.pending.confirm || targets.length < 1 || targets.length > 8 || targets.some((t) => typeof t !== 'string')) throw new Error('その行動は選べません')
  let st = prev
  const events = []
  for (let i = 0; i < targets.length; i++) {
    if (!st.pending) throw new Error('その行動は選べません') // 選ぶ数が多すぎる
    st = applyAction(st, { type: 'choose', target: targets[i] }, opts)
    events.push(...(st.events || []))
  }
  if (st.pending && st.pending.candidates) throw new Error('その行動は選べません') // まだ選び終わっていない
  return { ...st, events }
}

export function applyAction(prev, action, opts = {}) {
  if (action && action.type === 'chooseMany') return applyChooseMany(prev, action, opts)
  seasonRng = opts.rng || Math.random
  setSeasonRng(seasonRng)
  const state = applyActionInner(prev, action, opts)
  if (state !== prev && state.active && !state.pending && !state.winner) { // 自分のターン中に自分が再出場したら、スキルを使わせずにターンを終える
    const actor = getActiveUnit(state)
    if (actor?.reenteredNow) {
      actor.reenteredNow = false
      state.log.push(`${actor.name}は入場し直したので、ターンが終わった`)
      endTurn(state, actor)
      actor.hasActed = false // 入場し直したので、まだ行動していない扱い(次の自分のターン開始時に、ファンファーレがもう一度働く)
      return advance(state, opts)
    }
  }
  return state
}
function applyActionInner(prev, action, opts = {}) {
  if (prev.winner || !prev.active) return prev
  const state = structuredClone(prev)
  state.events = [] // 今回の行動で起きたことだけを記録する
  state.rec = !opts.expected
  const actor = getActiveUnit(state)
  if (!legalActions(state).some((a) => sameAction(a, action))) throw new Error('その行動は選べません')

  if (state.activeKind === 'accel') {
    const executed = action.type === 'accelerate'
    if (executed) doAccelerate(state, actor, action, opts)
    else state.log.push(`${actor.name}はアクセラレートを見送った`)
    endAccel(state, actor, executed)
    return advance(state, opts)
  }

  if (action.type === 'spell') {
    doSpell(state, actor, action, opts)
    if (checkWinner(state) || !actor.alive) return advance(state, opts)
    return state // スペルを使っても、そのキャラのターンは続く
  }

  if (action.type === 'fuse') {
    doFuse(state, actor, action)
    return state // 融合しても、そのキャラのターンは続く
  }
  if (action.type === 'playArtifact') {
    doPlayArtifact(state, actor, action, opts)
    if (checkWinner(state) || !actor.alive) return advance(state, opts)
    return state
  }

  if (action.type === 'choose') {
    const p = state.pending
    state.pending = null
    if (p.copy) { // コピーするものを1つ選んだ(「やめる」なら、そこまでで召喚する)
      const idx = Number(String(action.target).replace('mode', ''))
      const stop = idx >= p.copy.keys.length
      state.log.push(stop ? 'コピーを選ぶのをやめた' : `${p.modes[idx]?.name}を選んだ`)
      const taken = stop ? [...p.copy.taken, '__stop'] : [...p.copy.taken, p.copy.keys[idx]]
      runEffects(state, actor, p.effects, { opts, copyTaken: taken.filter((k) => k !== '__stop'), copyStop: stop, trigger: p.trigger, spell: p.spell, spellName: p.spellName, allowPending: !!p.spell })
      if (p.spell && !state.pending) countCombos(state, actor, opts)
    } else if (p.discard) { // 捨てるものを1つ選んだ
      const idx = Number(String(action.target).replace('mode', ''))
      state.log.push(`${p.modes[idx]?.name}を選んだ`)
      runEffects(state, actor, p.effects, { opts, discardKey: p.discard.keys[idx], trigger: p.trigger, spell: p.spell, spellName: p.spellName, allowPending: true })
      if (p.spell && !state.pending) countCombos(state, actor, opts)
    } else if (p.modes) {
      const idx = Number(String(action.target).replace('mode', ''))
      state.log.push(p.mpPick ? `MPを${idx}消費することにした` : `モード【${p.modes[idx]?.name}】を選んだ`)
      runEffects(state, actor, p.effects, { opts, mode: p.mpPick ? undefined : idx, mpSpent: p.mpPick ? idx : undefined, modeMore: !p.mpPick, trigger: p.trigger, spell: p.spell, spellName: p.spellName })
      if (p.spell && !state.pending) countCombos(state, actor, opts) // スペルは特性として数える
    } else if (p.confirm) {
      state.log.push(action.target === 'yes' ? '使うことにした' : '使わないことにした')
      runEffects(state, actor, p.effects, { opts, answer: action.target, trigger: p.trigger, spell: p.spell, allowPending: true })
      if (p.spell && !state.pending) countCombos(state, actor, opts)
    } else {
      state.log.push(`${getUnit(state, action.target).name}を選んだ`)
      runEffects(state, actor, p.effects, { opts, chosen: action.target, ...(p.multi ? { multi: true, chosenMap: { ...p.chosenMap, [p.key]: action.target } } : {}), trigger: p.trigger, spell: p.spell, spellName: p.spellName, allowPending: true })
      if (p.spell && !state.pending) countCombos(state, actor, opts)
    }
    if (p.trigger && p.nextPassive != null) fire(state, p.trigger, actor, { opts, allowPending: true }, p.nextPassive) // 続きのパッシブ
    if (!state.pending) resolveDeaths(state, opts)
    if (checkWinner(state)) return advance(state, opts)
    if (!actor.alive) return afterVanishedActor(state, opts)
    if (p.spell) return state // スペルのあとも、そのキャラのターンは続く
    const acts = legalActions(state)
    if (acts.length === 1 && acts[0].type === 'endTurn') {
      state.log.push(`${actor.name}は様子を見ている(入場直後はスキルを使えない)`)
      endTurn(state, actor)
      return advance(state, opts)
    }
    return state
  }

  if (action.type === 'skill') {
    const done = actor.skillsThisTurn || 0
    if (done >= 1) { // 2回目以降のスキル発動(【アクティブ】の2回目はMPを消費する)
      const mp = nextSkillMp(state, actor, done)
      state.mp[actor.team] -= mp
      state.log.push(`${actor.name}は${done + 1}回目のスキルを発動${mp > 0 ? `(MP${mp})` : ''}`)
    }
    actor.skillsThisTurn = done + 1
    doSkill(state, actor, action.target, opts)
    // まだ発動できる回数が残っていて、打てるなら、ターンが続く
    if (actor.alive && !checkWinner(state) && actor.skillsThisTurn < skillLimit(state, actor) && legalActions(state).some((a) => a.type === 'skill')) return state
    endTurn(state, actor)
    return advance(state, opts)
  }
  if (action.type === 'extraMp') { // エクストラMP: そのターン中に使えるMPを1増やす(ターンは消費しない)
    const x = state.xmp[actor.team]
    x.used = true; x.count += 1
    state.mp[actor.team] += 1
    x.uid = actor.uid; x.at = state.actionsThisTurn; x.mpAfter = state.mp[actor.team]
    state.log.push(`${actor.name}はエクストラMPを使った(MP+1)`)
    emit(state, 'sync')
    return state
  }
  if (action.type === 'cancelExtraMp') { // エクストラMPの取り消し(使った分を戻し、回数も戻す)
    const x = state.xmp[actor.team]
    x.used = false; x.count = Math.max(0, x.count - 1); x.uid = null
    state.mp[actor.team] -= 1
    state.log.push(`${actor.name}はエクストラMPを取り消した(MP-1)`)
    emit(state, 'sync')
    return state
  }
  if (action.type === 'trait' || action.type === 'evolve' || action.type === 'superEvolve') {
    state.actionsThisTurn += 1
    if (action.type === 'trait') doTrait(state, actor, action, opts)
    else if (action.type === 'superEvolve') doSuperEvolve(state, actor, opts)
    else doEvolve(state, actor, opts)
    if (checkWinner(state)) return advance(state, opts)
    if (!actor.alive) return afterVanishedActor(state, opts)
    const actions = legalActions(state)
    if (actions.length === 1 && actions[0].type === 'endTurn') {
      endTurn(state, actor)
      return advance(state, opts)
    }
    return state
  }
  state.log.push(`${actor.name}はターンを終えた`)
  endTurn(state, actor)
  return advance(state, opts)
}

// テスト用(画面からは使わない): 土の印の内部処理
export const _earthTest = { addEarth, summonEarth, vanishUnit }

// テスト戦の検証用: 召喚物フィールドの空きを、ゴースト(トークン)で埋め続ける。mode = 'A' | 'B' | 'both'(自分 / 相手 / 両方)
// 行動のあとに呼ぶ。出た分の 'summon' イベントが、そのまま画面で1体ずつ再生される
export function addGhosts(state, mode) {
  if (!state || state.winner || !mode || mode === 'none') return state
  for (const team of mode === 'both' ? ['A', 'B'] : [mode]) {
    const src = state.units.find((u) => u.alive && u.team === team && u.field !== 'summon')
    if (!src) continue
    for (let n = 0; n < SUMMON_MAX && summonsOf(state, src).length < SUMMON_MAX; n++) if (!summon(state, src, ghostToken, {})) break
  }
  return state
}
export { fire as fireTrigger } // テスト用: きっかけ(trigger)を直接働かせる
export const beginTurnForTest = (state, unit, opts = {}) => beginTurn(state, unit, opts) // テスト用: 指定のユニットのターン開始の処理を直接呼ぶ
export const endTurnForTest = (state, actor) => endTurn(state, actor) // テスト用: 指定のユニットのターン終了の処理を直接呼ぶ
export const noteEnteredForTest = (state, u) => noteEntered(state, u) // テスト用
export const _candidatesForTest = (state, source, e) => candidatesOf(state, source, e, {}) // テスト用: 能力の対象の候補
export const summonForTest = (state, source, def, opts = {}) => summon(state, source, def, opts) // テスト用: ユニットを召喚する(召喚回数・【支援】の確認)
export const makeUnitForTest = (def, team, idx, field, uid) => makeUnit(def, team, idx, field, uid) // テスト用
export const checkWinnerForTest = (state) => checkWinner(state) // テスト用
