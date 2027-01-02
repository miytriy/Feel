import { sfx } from './sfx.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { C, FONT } from './ui.js'
import { UnitCard, VANISH_SLOW } from './BattleScreen.jsx'
import { createBattle } from './battle/engine.js'
import { ODIN_HIT_MS, OdinCutin, ODIN_CUTIN_MS } from './OdinFx.jsx'

// ルール画面の「エフェクト一覧」: 戦闘画面と同じエフェクトのコード(UnitCard)を、そのまま繰り返し再生する。
// 動画ではなくコードで動くので、エフェクトを直したら、ここも自動で同じに変わる(新しいエフェクトは、ここにも足すこと)。

const SK = { name: '攻撃', stat: 'atk', type: 'physical', mult: 1 }
const DEF = (id, name) => ({ id, name, class: 'ニュートラル', rarity: 'bronze', stats: { hp: 100, atk: 30, def: 0, spd: 50 }, skill: SK, passives: [] })

// 戦闘で使う本物のユニット(カードが読む項目がそろっている)を、エンジンから作る
const baseUnit = (() => {
  const s = createBattle([DEF('fx_demo', 'デモ')], [DEF('fx_demo_b', '相手')], {})
  return s.units.find((u) => u.team === 'A')
})()

const dmg = (text, dmgType, crit = false) => ({ kind: 'damage', text, crit, parts: [{ text, dmgType }] })

// [題, 説明, 演出の長さ(ms), (再生中か) => { unit, fx }]
const LIST = [
  ['ダメージ(物理)', '白い数字。', 900, (p) => ({ unit: { ...baseUnit, hp: p ? 70 : 100 }, fx: p ? dmg('30', 'physical') : null })],
  ['ダメージ(魔法)', '発動側に紫の魔法陣と光の玉 → 光の柱が相手へ伸びる → 星形の光条の爆発(数字はここで出る) → 紫のもやと回る弧。', 900, (p) => ({ unit: { ...baseUnit, hp: p ? 70 : 100 }, fx: p ? { ...dmg('30', 'magic'), magic: true } : null })],
  ['ダメージ(魔法・500以上)', '爆発・もや・弧が約1.25倍、光条の層が1つ増える。', 900, (p) => ({ unit: { ...baseUnit, hp: p ? 70 : 100 }, fx: p ? { ...dmg('600', 'magic'), magic: true, heavy: true } : null })],
  ['ダメージ(確定)', '虹色の数字。', 900, (p) => ({ unit: { ...baseUnit, hp: p ? 70 : 100 }, fx: p ? dmg('30', 'true') : null })],
  ['クリティカル', '数字の後ろに「!!」が付く。', 900, (p) => ({ unit: { ...baseUnit, hp: p ? 40 : 100 }, fx: p ? dmg('60!!', 'physical', true) : null })],
  ['名前の縮小', '名前が枠に入り切らないときは、2行にせず、1行に収まるまで文字が小さくなる(動かない)。', 600, () => ({ unit: { ...baseUnit, name: 'アドベンチャーエルフ・メイ' }, fx: null })],
  ['必殺(前半)', '参考動画の再現。対象に、鎌のマーク入りの桃色の球が広がり、鎌が反時計回りに回って止まり、球が暗い紫になって白い雲に変わる(約0.44秒)。紫の数字は、鎌が止まるころから出る。', 440, (p) => ({ unit: baseUnit, fx: p ? { kind: 'finisher', text: '', finAmount: 15, hasMain: true } : null })],
  ['必殺(後半)', '白い閃光 → 輪と光の筋 → ガラスのような破片が飛び散る → 暗い紫のもやと星(約0.5秒)。ダメージの数字と一緒に出る。', 900, (p) => ({ unit: { ...baseUnit, hp: p ? 55 : 100 }, fx: p ? { kind: 'damage', text: '30 15', crit: false, finisher: true, parts: [{ text: '30', dmgType: 'physical' }, { text: '15', dmgType: 'finisher' }], hasMain: true } : null })],
  ['回復', '緑の大きな数字。白い光の球が広がり、緑の球になって消える。', 1350, (p) => ({ unit: { ...baseUnit, hp: 100 }, fx: p ? { kind: 'heal', text: '+30' } : null })],
  ['強化', '攻撃力などが上がる。', 900, (p) => ({ unit: baseUnit, fx: p ? { kind: 'buff', text: '攻撃力+30↑', buffs: [{ stat: 'atk', label: '攻撃力', val: '+30' }] } : null })],
  ['攻撃力・体力の入れ替え', '参考動画の再現(11/29)。青い半円が左から上をまわって右へ、赤い半円が右から上をまわって左へ、円を描くように入れ替わる(約0.5秒)。強化の演出は含まない(動画では同時に流れていた)。', 520, (p) => ({ unit: baseUnit, fx: p ? { kind: 'swap', text: '' } : null })],
  ['入れ替え + 強化', '攻撃力・体力を入れ替えて、さらに強化もするとき。強化のエフェクトを下、入れ替えのエフェクトを上に重ねて流す。', 900, (p) => ({ unit: baseUnit, fx: p ? { kind: 'buff', swap: true, atk: 30, hp: 60, text: '攻撃力+100↑', buffs: [{ stat: 'atk', label: '攻撃力', val: '+100' }] } : null })],
  ['能力付与', '【守護】などの能力を得る。', 900, (p) => ({ unit: baseUnit, fx: p ? { kind: 'keyword', text: '【守護】獲得' } : null })],
  ['召喚', 'ユニットが場に出る。', 800, (p) => ({ unit: baseUnit, fx: p ? { kind: 'summon', text: '登場!' } : null })],
  ['攻撃を防ぐ', 'バリアや回避で、ダメージが入らない。', 800, (p) => ({ unit: baseUnit, fx: p ? { kind: 'block', text: '' } : null })],
  ['進化', '虹色の波紋と光の筋、白い光の球、鎖状の輪(参考動画の再現。ユニットは回転しない)。', 1000, (p) => ({ unit: baseUnit, fx: p ? { kind: 'evolve', text: '' } : null })],
  ['カウントダウン', '参考動画の再現。カウントダウンが進むたびに、カードを中心に半透明の水色の球が広がり、白い光の筋が真上から時計回りに順に光る。複数あるときは、順にずらして出す。', 780, (p) => ({ unit: { ...baseUnit, countdown: p ? 2 : 3 }, fx: p ? { kind: 'countdown', text: '', delay: 0 } : null })],
  ['ダメージ+破壊', '倒れるときも、ダメージの数字は暗くならず、そのまま見える。', 900, (p) => ({ unit: p ? { ...baseUnit, hp: 0, alive: false } : baseUnit, fx: p ? { kind: 'damage', text: '30', crit: false, parts: [{ text: '30', dmgType: 'physical' }], die: 'destroy', lw: false } : null })],
  ['破壊(ラストワードなし)', '金白の閃光から、金色の粒になって散る。', 800, (p) => ({ unit: p ? { ...baseUnit, hp: 0, alive: false } : baseUnit, fx: p ? { kind: 'none', text: '', die: 'destroy', lw: false } : null })],
  ['破壊(ラストワードあり)', '赤い円とドクロ。そのあと、ラストワードが発動する。', 800, (p) => ({ unit: p ? { ...baseUnit, hp: 0, alive: false } : baseUnit, fx: p ? { kind: 'none', text: '', die: 'destroy', lw: true } : null })],
  ['消滅', '電気の輪が広がって縮み、光の粒になる。', Math.round(950 * VANISH_SLOW), (p) => ({ unit: p ? { ...baseUnit, hp: 0, alive: false } : baseUnit, fx: p ? { kind: 'none', text: '', die: 'vanish' } : null })],
  ['ファンファーレ演出(オーディン・試作)', '画面全体の登場演出(約2.15秒。押すと画面いっぱいに流れる)。暗転と煙 → 金色に光る馬が左下から右上へ駆ける → 細い槍が落ちる → 赤橙の大きな爆発と金の光条 → 赤い光の柱と金の球。このあとに相手を選ぶ。', ODIN_CUTIN_MS, (p) => ({ unit: baseUnit, fx: null, extra: p ? <OdinCutin key="cut" /> : null })],
  ['消滅(オーディン・試作)', '選ばれた相手の消滅。濃い青の球に金の光条 → 水色の輪がまわり金の尾が右へ流れる → 水色の粉が散る(約0.9秒)。', ODIN_HIT_MS + Math.round(950 * VANISH_SLOW), (p) => ({ unit: p ? { ...baseUnit, hp: 0, alive: false } : baseUnit, fx: p ? { kind: 'none', text: '', die: 'vanish', vfx: 'odin' } : null })],
]

// 画面に見えているときだけ動かす(13個が同時に動いて重くならないように)
function useInView(ref) {
  const [on, setOn] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { rootMargin: '80px' })
    io.observe(el)
    return () => io.disconnect()
  }, [ref])
  return on
}

const CYCLE = 3000 // 全部のデモが、同じ時計で同時に再生を始める(ずらさない)

function Demo({ title, note, ms, make, tick }) {
  const [phase, setPhase] = useState(false) // 再生中か
  const box = useRef(null)
  const visible = useInView(box)
  useEffect(() => {
    // 見えていないときは再生しない(スクロールで外れたまま「再生中」で止まって、消えたままになるのを防ぐ)
    if (!visible) { setPhase(false); return undefined }
    setPhase(true)
    const t = setTimeout(() => setPhase(false), ms + 150)
    return () => clearTimeout(t)
  }, [tick, visible, ms])
  const n = tick
  const { unit, fx, extra } = make(phase)
  return (
    <div ref={box} style={{ display: 'flex', gap: 12, padding: 10, background: C.paper, borderRadius: 8, alignItems: 'center' }}>
      <div style={{ width: 104, flex: '0 0 auto', position: 'relative' }}>
        <UnitCard key={phase ? `p${n}` : `i${n}`} unit={unit} fx={fx} tick={n} />
        {extra}
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.7 }}><b>{title}</b><div style={{ color: C.mute, fontSize: 12 }}>{note}</div></div>
    </div>
  )
}

const SOUNDS_TEST = [['odin', 'オーディン(録音まるごと)'], ['odinA', 'オーディン A: 蹄(左下→右上)'], ['odinA2', 'オーディン A2: いななき・槍・爆発(本体の位置)'], ['odinB', 'オーディン B: 雷(相手の位置で鳴らす)'], ['summon', '召喚 A(いま)'], ['summonB', '召喚 B つながる'], ['summonC', '召喚 C 登場感・余韻'], ['summonD', '召喚 D 低い太鼓'], ['summonAmulet', 'アミュレット召喚'], ['merge', 'アミュレットが集まる'], ['evidence', '証拠 増加'], ['flagGlow', '緑旗が光る'], ['evolve', '進化'], ['spell', 'スペル'], ['hit', '物理'], ['hitMagic', '魔法'], ['heal', '回復'], ['destroy', '破壊']]

export default function EffectGallery() {
  const [tick, setTick] = useState(0)
  useEffect(() => { const t = setInterval(() => setTick((k) => k + 1), CYCLE); return () => clearInterval(t) }, [])
  return (
    <div>
      <p style={{ fontSize: 13, color: C.mute, lineHeight: 1.7, margin: '4px 0 10px' }}>戦闘画面と同じエフェクトを、繰り返し再生しています。【守護】【潜伏】などの能力の盤面エフェクトは、7-2 の動画を見てください。</p>
      <div style={{ margin: '0 0 12px', padding: 10, border: `1px solid ${C.line || '#8884'}`, borderRadius: 10 }}>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>効果音の試聴(タップで鳴る)</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {SOUNDS_TEST.map(([k, label]) => <button key={k} onClick={() => sfx(k)} style={{ padding: '8px 12px', fontSize: 13, borderRadius: 8, border: '1px solid #8886', background: 'transparent', color: 'inherit', cursor: 'pointer' }}>{label}</button>)}
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 10 }}>
        {LIST.map(([title, note, ms, make]) => <Demo key={title} title={title} note={note} ms={ms} make={make} tick={tick} />)}
      </div>
    </div>
  )
}
