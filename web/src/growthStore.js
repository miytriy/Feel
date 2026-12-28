// Feel - 自分のキャラの育成(Lv・昇進・スキルLv)を、ゲーム内のどこでも同じに使うための入れ物(署名の強化の enhance.js と同じ作り)
// 最高権限(マスターパスワード2)の設定: 自分のユニットを最高レベルに / 相手のレベルを味方のレベルに合わせる
import { growthOf, growthAtLevel, recLevelOf, growStats, maxLevel } from './growth.js'
import { unlockLevel } from './unlock.js'

let data = null
export const setGrowthData = (d) => { data = d || null }

const KEY = 'feel.growthMode'
export const getGrowthMode = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }
export const setGrowthMode = (m) => { try { localStorage.setItem(KEY, JSON.stringify(m)) } catch { /* 保存できなくても動く */ } }
const mode = () => (unlockLevel() >= 2 ? getGrowthMode() : {})

// 自分のキャラの育成。ログインしていない人は、Lv1・昇進0回(最高権限の設定がオンなら、最高レベル)
export const myGrowth = (id) => (mode().maxMine ? growthAtLevel(maxLevel()) : growthOf(data, id))
export const withGrowth = (def) => (def && def.stats && !def.amulet ? { ...def, growth: myGrowth(def.id) } : def)
// 画面に出す、育成を反映したステータス
export const grownStats = (def) => (def && def.stats && !def.amulet ? growStats(def.stats, myGrowth(def.id)) : def?.stats)

// 相手(CPU)のキャラへ: 推奨レベル(CPU Lv.n)。「相手を味方のレベルに合わせる」がオンなら、味方のレベルの平均
import { pickStageUnitLevel } from './battle/cpuStage.js'
export function withEnemyGrowth(enemyDefs, cpuLevel, myDefs = []) {
  let lv = recLevelOf(cpuLevel)
  if (mode().matchEnemy) {
    const ls = (myDefs || []).filter((d) => d && d.stats && !d.amulet).map((d) => myGrowth(d.id).lv)
    if (ls.length) lv = Math.round(ls.reduce((a, b) => a + b, 0) / ls.length)
  }
  const g = growthAtLevel(lv)
  const fixed = mode().matchEnemy // 味方のレベルに合わせるときは、全員同じ。ふつうは、CPUのレベルの範囲(cpuStage.js)で、ユニットごとにランダム
  return (enemyDefs || []).map((d) => (d && d.stats && !d.amulet ? { ...d, growth: fixed ? g : growthAtLevel(pickStageUnitLevel(cpuLevel)) } : d))
}
