// Feel Battle - スペルのデータが正しい書き方かをチェックする
import { validateEffects, RARITIES, CLASSES } from '../characters/validate.js'

const isStr = (x) => typeof x === 'string' && x.length > 0
// スペルは「キャラ」ではなくプレイヤーの能力なので、キャラ自身を指す対象や、対象を選ぶ効果は使えない
const BAD_TARGETS = ['self', 'allyOne', 'otherAllyOne', 'entered']

export function validateSpell(def, opts = {}) {
  const depth = opts.depth || 0
  const errs = []
  const label = def && def.name ? `「${def.name}」` : '(名前なし)'
  const add = (m) => errs.push(`${label}: ${m}`)
  if (!def || typeof def !== 'object') return ['スペルのデータがオブジェクトではありません']
  if (!isStr(def.id)) add('id がありません')
  if (opts.expectedId && def.id !== opts.expectedId) add(`id「${def.id}」がファイル名「${opts.expectedId}」と違います`)
  if (!isStr(def.name)) add('name(名前)がありません')
  const k = String(def.class || '').split('/')
  if (k.length !== 2 || k[1] !== 'スペル' || !CLASSES.includes(k[0])) add(`class は「クラス名/スペル」の形で書いてください(例: エルフ/スペル)`)
  if (def.type != null && !isStr(def.type)) add('type は文字で書いてください(例: マナリア)')
  if (isStr(def.type) && /トークン|スペル/.test(def.type)) add('type には、トークン・スペルは書けません(ユニットタイプは自動で決まります。編成に入れないスペルは token: true)')
  if (def.token != null && typeof def.token !== 'boolean') add('token は true か false で書いてください')
  if (def.rarity != null && !RARITIES.includes(def.rarity)) add(`rarity「${def.rarity}」は使えません`)
  if (typeof def.cost !== 'number' || !Number.isFinite(def.cost) || def.cost < 0) add('cost(MP)は0以上の数字で書いてください')
  if (!Array.isArray(def.effects) || def.effects.length === 0) add('effects は1つ以上の配列で書いてください')
  else {
    errs.push(...validateEffects(def.effects, `${label}`))
    const checkBad = (effects, prefix) => (effects || []).forEach((e, i) => {
      if (e && BAD_TARGETS.includes(e.target)) add(`${prefix}効果${i + 1}: スペルでは対象「${e.target}」は使えません`)
      if (e && e.type === 'mode' && Array.isArray(e.modes)) e.modes.forEach((m, j) => checkBad(m && m.effects, `${prefix}モード${j + 1}の`))
    })
    checkBad(def.effects, '')
    def.effects.forEach((e, i) => {
      if (e && e.type === 'enableSpell' && e.spell && depth < 2) errs.push(...validateSpell(e.spell, { depth: depth + 1 }).map((m) => `${label}の有効化するスペル → ${m}`))
      if (e && e.choose && !['enemyOne', 'enemyFieldOne', 'enemyFollowerOne', 'enemyCharOne', 'allyFollowerOne', 'allyFieldOne'].includes(e.target)) add(`効果${i + 1}: スペルでは「対象を選ぶ(choose)」は、相手1体(enemyOne)・相手の場1体(enemyFieldOne)・相手のフォロワー1体(enemyFollowerOne)・自分のフォロワー1体(allyFollowerOne)・自分の場1体(allyFieldOne)のときだけ使えます`)
    })
  }
  if (def.enhance != null) { // 【エンハンス_N】: { cost: N(MP。スペルのコストより大きい数), desc, log, effects: [ふつうの効果のあとに、追加で働く効果] }
    const en = def.enhance
    if (typeof en !== 'object' || Array.isArray(en)) add('enhance はオブジェクトで書いてください')
    else {
      if (typeof en.cost !== 'number' || !Number.isFinite(en.cost) || en.cost <= (def.cost ?? 0)) add('enhance.cost(MP)は、スペルのコストより大きい数字で書いてください')
      if (!Array.isArray(en.effects) || en.effects.length === 0) add('enhance.effects は1つ以上の配列で書いてください')
      else errs.push(...validateEffects(en.effects, `${label}のエンハンス`))
    }
  }
  return errs
}
