// 3D盤面のカード(板)。UnitCard が「いまの見た目のデータ」を出し、3D盤面(board3d.js)が、それを板の絵(canvas)に描く。
// 3Dの板が出ているあいだは、UnitCard の枠・イラスト・数字の絵は透明にして(操作・演出・テスト用の要素は残す)、板に任せる。
import { useSyncExternalStore } from 'react'

const cards = new Map() // uid → 見た目のデータ
let active = false
const subs = new Set()
const emit = () => subs.forEach((f) => f())

const changeSubs = new Set()
const changed = () => changeSubs.forEach((f) => f())
export const onCardsChange = (f) => { changeSubs.add(f); return () => changeSubs.delete(f) }
export const publishCard = (uid, d) => { if (cards.get(uid) !== d) { cards.set(uid, d); changed() } }
export const removeCard = (uid) => { if (cards.delete(uid)) changed() }
export const cardOf = (uid) => cards.get(uid)
export const setCards3D = (on) => { if (active !== on) { active = on; emit() } }
export const useCards3D = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => active, () => false)
