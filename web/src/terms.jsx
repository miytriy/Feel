import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { CHAPTERS, KW1 } from './rulesData.js'
import { C } from './ui.js'
import { KEYWORDS } from './battle/engine.js'
import { ALL_CHARACTERS } from './battle/characters/index.js'
import { ABILITY_DETAILS } from './abilityDetails.js'
import { ALL_SPELLS } from './battle/spells/index.js'

// このゲーム特有の固有名詞(用語・キーワード・『カード名』)に、下点線をつける。押すと説明が出る。
// 説明は、ルール(rulesData.js)と KEYWORDS から集める。足したい用語は、ルールの文に足すか、下の EXTRA に書く。
const PICK = ['クレスト', '信仰値', '信仰', '奥義ゲージ', 'コンボ', 'スペルブースト', '土の秘術', '土の印', '証拠', '覚醒', 'ネクロマンス', 'リアニメイト', 'ファンファーレ', 'ラストワード', '進化時', '攻撃時', '交戦時', 'エンハンス', 'アクセラレート', '結晶', 'モード', '融合', 'アクト', '奥義', '連携', '必殺ダメージ', 'カウントダウン']
const EXTRA = {
  墓場: 'HPが0以下になるか、破壊の効果を受けてフィールドから退場すると増える数値。【ネクロマンス_N】などで消費する。攻撃されただけでは増えない。',
}

function buildGlossary() {
  const g = new Map()
  const put = (k, v) => { if (k && v && (!g.has(k) || g.get(k).length < v.length)) g.set(k, v) }
  const walk = (x) => {
    if (!Array.isArray(x)) return
    if (x.length === 2 && typeof x[0] === 'string' && typeof x[1] === 'string') { if (PICK.includes(x[0])) put(x[0], x[1]); return }
    x.forEach(walk)
  }
  walk(CHAPTERS)
  for (const [name, text] of KW1) if (name && text && text !== '(説明は準備中です)') put(name, text)
  for (const k of Object.values(KEYWORDS)) if (!g.has(k.label)) put(k.label, k.desc)
  for (const [k, v] of Object.entries(EXTRA)) put(k, v)
  for (const [k, v] of ABILITY_DETAILS) g.set(k, v) // 能力詳細は、他の説明より優先(長さに関係なく上書き)
  return g
}
const GLOSS = buildGlossary()
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const TERM_RE = new RegExp(`『([^』]+)』|(${[...GLOSS.keys()].sort((a, b) => b.length - a.length).map(esc).join('|')})`, 'g')
const CARDS = new Map([...ALL_CHARACTERS, ...ALL_SPELLS].map((d) => [d.name, d]))

function cardText(d) {
  const lines = []
  const meta = [d.class && String(d.class).split('/')[0], d.type, d.unitType].filter(Boolean).join(' / ')
  if (meta) lines.push(meta)
  if (d.cost != null && d.desc) lines.push(`消費MP ${d.cost}: ${d.desc}`)
  else if (d.stats) lines.push(`攻撃力${d.stats.atk ?? 0} / HP${d.stats.hp ?? 0} / 防御力${d.stats.def ?? 0} / 速度${d.stats.spd ?? 0}`)
  for (const p of d.passives || []) if (typeof p === 'object' && p.desc) lines.push(p.desc)
  for (const t of d.traits || []) if (t.desc) lines.push(t.desc)
  if (!d.cost && d.desc && !(d.passives || []).length) lines.push(d.desc)
  return lines.join('\n')
}
const explain = (key, card) => (card ? cardText(CARDS.get(key)) : GLOSS.get(key) || '')

function TermModal({ title, body, onClose, auto }) {
  const col = auto
    ? { bg: C.card, ink: C.ink, band: `linear-gradient(90deg, color-mix(in srgb, #c9a95a 60%, ${C.card}) 0%, color-mix(in srgb, #c9a95a 25%, ${C.card}) 55%, ${C.card} 100%)`, btn: C.soft, btnLine: C.line }
    : { bg: '#313338', ink: '#f1f1f4', band: 'linear-gradient(90deg, #8b7d5f 0%, #5d584b 45%, #34353a 100%)', btn: '#4a4638', btnLine: '#8b7d5f' }
  return createPortal(
    <div role="dialog" aria-label="用語の説明" data-testid="term-modal" onClick={(e) => { e.stopPropagation(); onClose() }} style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(480px, 100%)', maxHeight: '80vh', display: 'flex', flexDirection: 'column', background: col.bg, color: col.ink, borderRadius: 4, overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,0.5)', lineHeight: 1.7, fontSize: 14 }}>
        <div style={{ padding: '8px 14px', fontWeight: 800, fontSize: 16, background: col.band }}><span style={{ textDecoration: 'underline dotted', textUnderlineOffset: 4 }}>{title}</span></div>
        <div style={{ padding: '12px 16px', overflowY: 'auto', whiteSpace: 'pre-wrap' }}>{body}</div>
        <div style={{ padding: '0 16px 12px', textAlign: 'center' }}>
          <button type="button" aria-label="閉じる" onClick={onClose} style={{ padding: '7px 26px', border: `1px solid ${col.btnLine}`, background: col.btn, color: col.ink, borderRadius: 4, fontWeight: 700, cursor: 'pointer' }}>閉じる</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// 文の中の固有名詞に、下点線をつける(文字列以外は、そのまま返す)。tone: 'dark'(暗い面)/'light'(明るい面)
export function TermText({ text, tone = 'dark' }) {
  const [open, setOpen] = useState(null)
  const parts = useMemo(() => {
    if (typeof text !== 'string') return null
    const out = []
    let last = 0
    for (const m of text.matchAll(TERM_RE)) {
      const card = m[1] != null
      const key = card ? m[1] : m[2]
      if (card && !CARDS.has(key)) continue // 見つからない『…』は、ふつうの文字のまま
      if (m.index > last) out.push(text.slice(last, m.index))
      out.push({ key, card, shown: card ? key : m[0], pre: card ? '『' : '', post: card ? '』' : '' })
      last = m.index + m[0].length
    }
    if (!out.length) return null
    if (last < text.length) out.push(text.slice(last))
    return out
  }, [text])
  if (!parts) return text
  const color = tone === 'dark' ? '#d4bf8c' : `color-mix(in srgb, #c49a3a 65%, ${C.ink})`
  return (
    <>
      {parts.map((p, i) => (typeof p === 'string' ? p : (
        <span key={i}>{p.pre}<button type="button" data-testid="term" onClick={(e) => { e.stopPropagation(); setOpen(p) }} style={{ all: 'unset', cursor: 'pointer', color, textDecoration: 'underline dotted', textUnderlineOffset: 3 }}>{p.shown}</button>{p.post}</span>
      )))}
      {open && <TermModal title={open.card ? `『${open.key}』` : open.key} body={explain(open.key, open.card) || '(説明は準備中です)'} onClose={() => setOpen(null)} auto={tone !== 'dark'} />}
    </>
  )
}
