// Feel - キャラの絵: キャラの id → 絵のファイル。絵があるキャラは、四角いブロック模様のかわりに、この絵が出る
// 絵のファイルは web/public/art/ に置く(縦横は、ほぼ正方形がおすすめ。顔が真ん中より少し上だと、丸いアイコンもきれいに切れる)
// ★絵のファイルは、なくてもよい: ファイルが読み込めなかったキャラは、自動で、四角いブロック模様にもどる
//   (絵をGitHubに上げないときも、そのまま動く)
// fx / fy = 顔の中心の位置(絵の左上からの%)。丸いアイコンで、顔をアップにするときに使う
import { useSyncExternalStore } from 'react'
import { unlockLevel } from './unlock.js'

const base = (import.meta.env && import.meta.env.BASE_URL) || '/'

export const CHAR_ART = {
  elf_01: { src: `${base}art/elf_01.webp`, fx: 56, fy: 27 }, // 純粋なるウォーターフェアリー
  dragon_8_01: { src: `${base}art/dragon_8_01.webp`, fx: 46, fy: 32 }, // 金銀絢爛・リュミオール&アルジェンテ
  royal_2_01: { src: `${base}art/royal_2_01.webp`, fx: 50, fy: 22 }, // 静寂のアナテマ・ギルダリア
  royal_8_07: { src: `${base}art/royal_8_07.webp`, fx: 65, fy: 25 }, // 焦がれし炎将・マーズ
  witch_12: { src: `${base}art/witch_12.webp`, fx: 54, fy: 28 }, // 五行の果て・クオン
  witch_token_07: { src: `${base}art/witch_token_07.webp`, fx: 51, fy: 20 }, // 式神・天后
  neutral_06: { src: `${base}art/neutral_06.webp`, fx: 53, fy: 30 }, // 最果ての罪・サタン
  elf_10: { src: `${base}art/elf_10.webp`, fx: 62, fy: 25 }, // 自然の妖精姫・アリア
  dragon_7_01: { src: `${base}art/dragon_7_01.webp`, fx: 40, fy: 26 }, // 焦灰のアナテマ・バーンドナイト
  dragon_3_02: { src: `${base}art/dragon_3_02.webp`, fx: 66, fy: 29 }, // 侮蔑の継承者・アジュラフリート
  dragon_5_01: { src: `${base}art/dragon_5_01.webp`, fx: 56, fy: 33 }, // 律する《正義》・イランツァ
  neutral_2_06: { src: `${base}art/neutral_2_06.webp`, fx: 28, fy: 40 }, // 運命の黄昏・オーディン
  dragon_12: { src: `${base}art/dragon_12.webp`, fx: 58, fy: 22 }, // 灼熱のアナテマ・バーンドナイト
  nightmare_12_01: { src: `${base}art/nightmare_12_01.webp`, fx: 47, fy: 33 }, // 月夜の吸血姫・ヴァンピィ
  royal_6_01: { src: `${base}art/royal_6_01.webp`, fx: 56, fy: 26 }, // 勇烈の兵士
  royal_6_06: { src: `${base}art/royal_6_06.webp`, fx: 62, fy: 15 }, // 凄烈の剣王・ロードノエル四世
  witch_10: { src: `${base}art/witch_10.webp`, fx: 45, fy: 25 }, // マナリアフレンズ・アン&グレア
  royal_10_01: { src: `${base}art/royal_10_01.webp`, fx: 51, fy: 29 }, // 無垢なる新聞売り
  royal_10_02: { src: `${base}art/royal_10_02.webp`, fx: 44, fy: 26 }, // 安穏の好事家
  royal_10_04: { src: `${base}art/royal_10_04.webp`, fx: 46, fy: 28 }, // チーキーデザイナー
  royal_10_03: { src: `${base}art/royal_10_03.webp`, fx: 40, fy: 38 }, // 表裏探偵・ノー・ライフ
  royal_amulet_02: { src: `${base}art/royal_amulet_02.webp`, fx: 50, fy: 52 }, // 神域の物証(アミュレット)
  nemesis_08: { src: `${base}art/nemesis_08.webp`, fx: 53, fy: 41 }, // プロシードハート・オーキス
  nemesis_token_04: { src: `${base}art/nemesis_token_04.webp`, fx: 46, fy: 30 }, // ロイド
  nemesis_2_01: { src: `${base}art/nemesis_2_01.webp`, fx: 50, fy: 25 }, // シンフォニアハート・ツヴァイ
  nemesis_token_03: { src: `${base}art/nemesis_token_03.webp`, fx: 22, fy: 37 }, // ヴィクトリア(仮面の顔)
  nemesis_3_01: { src: `${base}art/nemesis_3_01.webp`, fx: 46, fy: 26 }, // 奏絶の顕現・リーシェナ
  nemesis_3_02: { src: `${base}art/nemesis_3_02.webp`, fx: 51, fy: 31 }, // 破壊の継承者・アクシア
  nemesis_amulet_03: { src: `${base}art/nemesis_amulet_03.webp`, fx: 46, fy: 47 }, // 新約・白の章(アミュレット)
  nemesis_amulet_02: { src: `${base}art/nemesis_amulet_02.webp`, fx: 55, fy: 62 }, // 新約・黒の章(アミュレット)
  nemesis_spell_06: { src: `${base}art/nemesis_spell_06.webp`, fx: 50, fy: 25 }, // 奏絶の独唱(スペル)
  bishop_12: { src: `${base}art/bishop_12.webp`, fx: 52, fy: 31 }, // 純白の聖女・ジャンヌ
  bishop_3_02: { src: `${base}art/bishop_3_02.webp`, fx: 45, fy: 26 }, // 安息の継承者・ヒメカ
  nemesis_12_01: { src: `${base}art/nemesis_12_01.webp`, fx: 50, fy: 33 }, // ウィンターハート・オーキス&ツヴァイ
  royal_token_01: { src: `${base}art/royal_token_01.webp`, fx: 50, fy: 29 }, // ナイト
  royal_token_02: { src: `${base}art/royal_token_02.webp`, fx: 55, fy: 23 }, // スティールナイト
  witch_amulet_01: { src: `${base}art/witch_amulet_01.webp`, fx: 50, fy: 62 }, // 大地の魔片(アミュレット)
  nightmare_9_01: { src: `${base}art/nightmare_9_01.webp`, fx: 50, fy: 22 }, // ガロダートVSゼット
}

// 読み込めなかった絵(ファイルがない など)
const missing = new Set()
const listeners = new Set()
function markMissing(id) {
  if (missing.has(id)) return
  missing.add(id)
  listeners.forEach((f) => f())
}
// 絵があるキャラか(読み込めなかったものは「ない」)
export const artOf = (id) => (CHAR_ART[id] && !missing.has(id) ? CHAR_ART[id] : null)
// 絵の有無を、画面が見ていられるようにする(読み込めないと分かったとき、画面を描き直す)
export function useArtStatus() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb) },
    () => missing.size,
  )
}

// 絵(枠いっぱいに広げる)。zoom を入れると、顔を真ん中にして、その倍率でアップにする
export function ArtImg({ id, zoom = 0 }) {
  const a = artOf(id)
  if (!a) return null
  const style = { objectPosition: `${a.fx}% ${a.fy}%` }
  if (zoom) {
    style.transformOrigin = `${a.fx}% ${a.fy}%`
    style.transform = `translate(${50 - a.fx}%, ${50 - a.fy}%) scale(${zoom})`
  }
  return <img className="art" src={a.src} alt="" draggable={false} decoding="async" style={style} onError={() => markMissing(id)} />
}

// ---- 開発者設定: 盤面のユニットの見た目('art' = イラスト / 'text' = 文章だけ) ----
export const UNIT_LOOK_KEY = 'feel.dev.unitLook'
const lookListeners = new Set()
export function loadUnitLook() {
  try { return globalThis.localStorage.getItem(UNIT_LOOK_KEY) === 'text' ? 'text' : 'art' } catch { return 'art' }
}
export function saveUnitLook(v) {
  try { globalThis.localStorage.setItem(UNIT_LOOK_KEY, v === 'text' ? 'text' : 'art') } catch { /* 保存できなくても続ける */ }
  lookListeners.forEach((f) => f())
}
const effectiveLook = () => (unlockLevel() >= 2 ? loadUnitLook() : 'text')
export function useUnitLook() {
  return useSyncExternalStore((cb) => { lookListeners.add(cb); return () => lookListeners.delete(cb) }, effectiveLook)
}
