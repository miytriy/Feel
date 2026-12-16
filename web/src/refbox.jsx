import { useId } from 'react'
import { StatIcon } from './icons.jsx'
import { TermText } from './terms.jsx'
import { C } from './ui.js'

const SI = ({ k }) => <StatIcon stat={k} style={{ fontSize: '1em', verticalAlign: '-0.14em', margin: '0 2px 0 0' }} />

// 画像の実物から読み取った寸法で描く(単位: 元画像の画素。クレストは 52×61、信仰は 56×60 の中)
// 信仰の星: 長い角4本(半径16.5)と短い角4本(斜め・半径12.4)、その間は内側へくぼむ(半径6.6)。中心(27.7, 30.4)
const faithStar = (cx, cy, rl, rs, rv, k) => {
  const pt = (r, deg) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)]
  const v = []
  for (let i = 0; i < 8; i++) { v.push(pt(i % 2 ? rs : rl, i * 45)); v.push(pt(rv, i * 45 + 22.5)) }
  let d = `M${v[0][0].toFixed(2)} ${v[0][1].toFixed(2)}`
  for (let i = 1; i <= v.length; i++) { const q = v[i % v.length], c = v[i - 1]; const mx = (q[0] + c[0]) / 2, my = (q[1] + c[1]) / 2; d += ` Q${(mx + (cx - mx) * k).toFixed(2)} ${(my + (cy - my) * k).toFixed(2)} ${q[0].toFixed(2)} ${q[1].toFixed(2)}` }
  return d + ' Z'
}
const FAITH_STAR = faithStar(27.7, 30.4, 17.5, 12.6, 5.4, 0.1)
// 左右・上下が対のとがった外枠(上下の頂点、ゆるい波の肩)
const CREST_OUTLINE = (() => { // 丸みのある外枠: 楕円(横23・縦25.5)に、上下のとがった先(+3.2)と、その両脇のくびれ、斜めの肩のふくらみを足す
  const out = []
  for (let a = 0; a < 360; a += 2) {
    const t = (a * Math.PI) / 180, sx = Math.sin(t), cy = Math.cos(t)
    let r = 1 / Math.sqrt((sx / 25.4) ** 2 + (cy / 24.4) ** 2)
    const d = Math.min(a % 180, 180 - (a % 180)) // 上下の頂点からの角度(0〜90)
    r += 3.6 * Math.exp(-((d / 5.5) ** 2)) - 1.3 * Math.exp(-(((d - 13) / 5) ** 2)) + 0.9 * Math.exp(-(((d - 40) / 9) ** 2))
    out.push(`${(26.2 + r * sx).toFixed(2)} ${(30.7 - r * cy).toFixed(2)}`)
  }
  return `M${out.join(' L')} Z`
})()
// クレストの印: 上下がとがった銀の枠(幅3の縁)→ 暗い灰色の輪 → オリーブ色の円盤(中心に四つの光)→ 円盤の下側を囲む白い三日月
export const CrestMark = ({ size = '1.5em' }) => {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="-1.2 1 54.8 57" height={size} width={`calc(${size} * 0.961)`} style={{ verticalAlign: '-0.4em', marginRight: 6, overflow: 'visible' }} aria-hidden="true" data-testid="crest-mark">
      <defs>
        <linearGradient id={`${id}r`} x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stopColor="#fbfaf2" /><stop offset="0.55" stopColor="#d6d3c6" /><stop offset="1" stopColor="#9c998c" /></linearGradient>
        <radialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.55"><stop offset="0" stopColor="#6a6c63" /><stop offset="0.8" stopColor="#585a52" /><stop offset="1" stopColor="#40423b" /></radialGradient>
        <radialGradient id={`${id}d`} cx="0.5" cy="0.45" r="0.6"><stop offset="0" stopColor="#b3b190" /><stop offset="1" stopColor="#8c8a6c" /></radialGradient>
        <mask id={`${id}m`}><rect x="-2" width="56" height="61" fill="#000" /><circle cx="26.3" cy="31" r="13.6" fill="#fff" /><circle cx="26.2" cy="28.4" r="10.7" fill="#000" /></mask>
      </defs>
      <path d={CREST_OUTLINE} fill={`url(#${id}r)`} stroke="#6b685d" strokeWidth="0.5" strokeLinejoin="round" />
      <path d={CREST_OUTLINE} transform="translate(26.2 30.7) scale(0.9 0.91) translate(-26.2 -30.7)" fill={`url(#${id}g)`} stroke="#3c3d37" strokeWidth="0.5" strokeLinejoin="round" />
      <g transform="translate(26.2 30) scale(1.17) translate(-26.2 -30)">
      <circle cx="26.2" cy="28.8" r="10.4" fill={`url(#${id}d)`} />
      <circle cx="26.2" cy="28.7" r="8.6" fill="none" stroke="#7c7a5f" strokeWidth="0.5" opacity="0.8" />
      <circle cx="26.3" cy="31" r="13.6" fill="#fffff7" mask={`url(#${id}m)`} />
      <path d="M26.2 21.2 C26.6 25.4 27.1 27.9 34.2 28.8 C27.1 29.7 26.6 32.4 26.2 38 C25.8 32.4 25.3 29.7 18.2 28.8 C25.3 27.9 25.8 25.4 26.2 21.2 Z" fill="#f4f1de" opacity="0.92" /><circle cx="26.2" cy="28.8" r="1.7" fill="#fff" /></g>
    </svg>
  )
}
// 信仰の印: 細い銅色の輪(上と下で割れて、先が外へ反る・左右に小さなこぶ)→ 茶色から橙になる円盤 → クリーム色の縁の八つ角の星(橙の菱形が中心)
export const FaithMark = ({ size = '1.5em' }) => {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 56 60" height={size} width={`calc(${size} * 0.933)`} style={{ verticalAlign: '-0.4em', marginRight: 6, overflow: 'visible' }} aria-hidden="true" data-testid="faith-mark">
      <defs>
        <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe6c8" /><stop offset="0.5" stopColor="#d9a070" /><stop offset="1" stopColor="#a8683a" /></linearGradient>
        <radialGradient id={`${id}d`} cx="0.5" cy="0.5" r="0.55"><stop offset="0" stopColor="#bb6b22" /><stop offset="0.55" stopColor="#8a4a1a" /><stop offset="1" stopColor="#47220f" /></radialGradient>
        <radialGradient id={`${id}s`} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#f0a44e" /><stop offset="1" stopColor="#d98634" /></radialGradient>
      </defs>
      <ellipse cx="27.7" cy="30.4" rx="25" ry="24.2" fill={`url(#${id}d)`} />
      <g fill="none" strokeLinecap="round" stroke={`url(#${id}r)`}>
        <path d="M23.7 5.9 A26.6 25.4 0 0 0 24.2 55" strokeWidth="1.5" />
        <path d="M32.9 6.3 A26.6 25.4 0 0 1 32.1 55" strokeWidth="1.5" />
      </g>
      <g fill={`url(#${id}r)`}>
        <path d="M23.7 5.9 C25 4.6 26.6 4.6 27.1 5.6 C25.8 6 24.9 6.9 24.6 8 Z" /><path d="M32.9 6.3 C31.6 4.9 30 5 29.5 6 C30.8 6.3 31.7 7.1 32 8.2 Z" />
        <path d="M24.2 55 C25.4 56.3 27 56.3 27.4 55.3 C26.2 54.9 25.3 54.2 25 53 Z" /><path d="M32.1 55 C30.9 56.3 29.4 56.3 29 55.3 C30.2 54.9 31 54.2 31.4 53 Z" />
        <ellipse cx="1.9" cy="31" rx="1.1" ry="2.2" /><ellipse cx="53.5" cy="31" rx="1.1" ry="2.2" />
      </g>
      <path d={FAITH_STAR} fill={`url(#${id}s)`} stroke="#ffe8c8" strokeWidth="1.5" strokeLinejoin="round" />
      <path d={FAITH_STAR} fill="none" stroke="#fffaf0" strokeWidth="0.6" opacity="0.8" strokeLinejoin="round" />
    </svg>
  )
}

// 「クレスト」「信仰」などの区画: 金茶から暗く流れる見出しの帯(アイコン + 点線の下線つきの名前)と、暗い灰色の本文
// themed: テーマ(明るい/暗い)の色に合わせる(Wiki など)。ふつうは、戦闘中と同じ暗い見た目
export function RefBox({ box: b, big = false, themed = false }) {
  const col = themed
    ? { bg: C.card, ink: C.ink, band: `linear-gradient(90deg, color-mix(in srgb, #c9a95a 60%, ${C.card}) 0%, color-mix(in srgb, #c9a95a 25%, ${C.card}) 55%, ${C.card} 100%)`, shadow: 'none', sub: C.mute, line: C.line }
    : { bg: '#313338', ink: '#f1f1f4', band: 'linear-gradient(90deg, #8b7d5f 0%, #5d584b 45%, #34353a 100%)', shadow: '0 1px 2px rgba(0,0,0,0.5)', sub: '#ddd5c0', line: '#66676d' }
  const icon = b.icon === 'crest' ? <CrestMark size={big ? '1.7em' : '1.55em'} /> : b.icon === 'faith' ? <FaithMark size={big ? '1.7em' : '1.55em'} /> : <SI k="spd" />
  return (
    <div style={{ background: col.bg, color: col.ink, lineHeight: 1.65, border: themed ? `1px solid ${C.line}` : undefined }}>
      <div style={{ display: 'flex', alignItems: 'center', padding: big ? '8px 12px' : '6px 10px', background: col.band, fontWeight: 800, fontSize: big ? 17 : 15, textShadow: col.shadow }}>
        {icon}{b.lead != null && <span style={{ marginRight: '0.3em' }}>{b.lead}</span>}<span style={{ textDecoration: 'underline dotted', textUnderlineOffset: 4, whiteSpace: 'nowrap' }}>{b.title}</span>{b.sub && <span style={{ fontWeight: 500, fontSize: '0.85em', color: col.sub, marginLeft: 8 }}>{b.sub}</span>}
      </div>
      <div style={{ padding: big ? '10px 14px 12px' : '8px 12px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {b.parts.map((lines, pi) => (
          <div key={pi} style={pi ? { borderTop: `1px solid ${col.line}`, paddingTop: 8 } : undefined}>
            {lines.map((l, li) => <div key={li}><TermText text={l} tone={themed ? 'auto' : 'dark'} /></div>)}
          </div>
        ))}
      </div>
    </div>
  )
}


// 信仰(クレストエリアにある信仰のクレスト、またはカードの faith)を、「信仰」の区画にする: 決まり(rules)と、能力(passives)を、線で区切って並べる
export const faithBox = (f) => ({ icon: 'faith', title: '信仰', sub: f.name ? `『${f.name}』` : undefined, parts: [[...(f.rules || [])], ...(f.passives || []).filter((p) => p.desc).map((p) => [p.desc])].filter((x) => x.length) })
