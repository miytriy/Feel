// 攻撃力・体力を入れ替える演出(参考動画 11/29 の手札のカードを、60コマ/秒で1コマずつ見て作成。約0.56秒)
// 輪を重ねる強化の演出とは別物。「色の面」と「ふとい三日月」と「数字の入れ替わり」が主役。
// ①0〜0.1秒: カード全体が青紫の光に包まれる(絵が青く透ける)。左から青白い太い三日月が現れる。
// ②0.1〜0.3秒: 青い三日月(白い芯・先が尖る)が、カードの下から上へ、渦を巻くように横切る。細い楕円の線が、その軌跡を追う。細い縦線が出る。
// ③0.18〜0.4秒: 左側が赤い光に変わる。赤い三日月(白桃色の芯)が、左下から右上へ彗星のように走り、桃色の粒が尾を引く。青は右側へ残る。
// ④0.1〜0.45秒: 攻撃力(青)と体力(赤)の数字が、残像を引きながら、上下で入れ替わる。⑤0.45〜0.56秒: 光が引く。
// 描くのはCSSの勾配・影・縁と、焼き込み画像(縦線 fx/buff/streaks.webp)だけ。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
const FXB = `${import.meta.env?.BASE_URL || '/'}fx/buff/`
const BLUE = '96,150,255'
const RED = '255,76,104'
// 桃色の粒(赤い三日月の尾): [横%, 縦%, 遅れms, 大きさ, 色(0=青 1=赤)]
const SPARKS = [[16, 74, 210, 3, 1], [24, 62, 230, 2, 1], [32, 52, 250, 3, 1], [40, 42, 270, 2, 1], [20, 52, 240, 2, 1], [30, 70, 260, 2, 1], [46, 34, 290, 3, 1],
  [60, 30, 120, 2, 0], [72, 44, 150, 3, 0], [54, 60, 170, 2, 0], [80, 62, 190, 2, 0]]

// 太い三日月: 楕円の内側に、上へずらした影をつけて、真ん中が太く、両端が尖る形にする
const Crescent = ({ color, core, thick, a, b, x0, x1, delay, ms, top, h = 66 }) => (
  <span style={{ ...abs, left: '-14%', top: `${top}%`, width: '128%', height: `${h}%`, borderRadius: '50%', boxShadow: `inset 0 ${thick}px ${thick * 0.5}px -${thick * 0.35}px rgba(${core},0.98), 0 -${thick * 0.5}px ${thick * 2}px rgba(${color},0.85)`, ['--a']: `${a}deg`, ['--b']: `${b}deg`, ['--x0']: `${x0}%`, ['--x1']: `${x1}%`, animation: ani('feel-sw-sweep', ms, delay, 'cubic-bezier(0.3, 0.1, 0.25, 1)') }} />
)
// 軌跡を追う細い楕円(一部だけ)
const Trail = ({ color, a, b, x0, x1, delay, ms, top, arc }) => (
  <span style={{ ...abs, left: '-20%', top: `${top}%`, width: '140%', height: '60%', borderRadius: '50%', border: `1px solid rgba(${color},0.9)`, WebkitMaskImage: `conic-gradient(from 160deg, transparent 0deg, #000 ${arc}deg, transparent ${arc + 1}deg)`, maskImage: `conic-gradient(from 160deg, transparent 0deg, #000 ${arc}deg, transparent ${arc + 1}deg)`, ['--a']: `${a}deg`, ['--b']: `${b}deg`, ['--x0']: `${x0}%`, ['--x1']: `${x1}%`, animation: ani('feel-sw-sweep', ms, delay, 'cubic-bezier(0.3, 0.1, 0.25, 1)') }} />
)
// 数字の残像: 青い攻撃力は上から下へ、赤い体力は下から上へ(残像を3つ引く)
const Num = ({ v, color, edge, from, to, delay, shape }) => (
  [0, 1, 2].map((n) => (
    <span key={n} style={{ ...abs, left: '38%', top: '50%', width: 26, height: 26, marginLeft: -13, marginTop: -13, display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: 17, color: '#fff', textShadow: `0 0 5px rgba(${color},1), 0 0 2px #000`, background: `rgba(${color},0.55)`, border: `2px solid rgba(${edge},0.95)`, borderRadius: shape === 'shield' ? '4px 4px 13px 13px' : 4, rotate: shape === 'diamond' ? '0deg' : '0deg', ['--y0']: `${from}px`, ['--y1']: `${to}px`, ['--o']: 0.8 - n * 0.22, animation: ani('feel-sw-num', 300, delay + n * 28, 'cubic-bezier(0.4, 0, 0.3, 1)') }}>{v}</span>
  ))
)

export default function SwapFx({ big = false, atk, hp }) {
  const s = big ? 1.3 : 1
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible', borderRadius: 'inherit' }}>
      {/* ①カード全体の青紫の光(絵が青く透ける) → ③左側は赤い光に変わる */}
      <span style={{ ...abs, inset: 0, borderRadius: 'inherit', background: `linear-gradient(160deg, rgba(${BLUE},0.45) 0%, rgba(120,100,255,0.36) 55%, rgba(${BLUE},0.28) 100%)`, animation: ani('feel-sw-wash', 520, 0, 'ease-in-out') }} />
      <span style={{ ...abs, left: 0, top: 0, bottom: 0, width: '68%', borderRadius: 'inherit', background: `linear-gradient(90deg, rgba(${RED},0.55) 0%, rgba(255,110,140,0.4) 55%, rgba(${RED},0) 100%)`, animation: ani('feel-sw-wash2', 400, 180, 'ease-in-out') }} />
      {/* ②青い三日月(下から上へ、渦を巻くように横切る)と、軌跡の細い線 */}
      <Crescent color={BLUE} core="225,240,255" thick={8 * s} a={-24} b={20} x0={-26} x1={22} delay={40} ms={330} top={20} />
      <Trail color="200,225,255" a={-30} b={24} x0={-30} x1={26} delay={70} ms={330} top={34} arc={210} />
      <Trail color="170,205,255" a={-18} b={30} x0={-34} x1={22} delay={100} ms={340} top={26} arc={150} />
      {/* ③赤い三日月(左下から右上へ、彗星のように)と、桃色の粒の尾 */}
      <Crescent color={RED} core="255,232,238" thick={9 * s} a={34} b={-14} x0={-30} x1={18} delay={170} ms={330} top={32} />
      <Trail color="255,200,212" a={30} b={-18} x0={-32} x1={14} delay={200} ms={320} top={44} arc={190} />
      {/* 縦線(髪の毛ほど細い) */}
      <span style={{ ...abs, left: '4%', width: '92%', top: '-2%', height: '104%', backgroundImage: `url(${FXB}streaks.webp)`, backgroundSize: '100% 100%', opacity: 0, animation: ani('feel-sw-streak', 330, 110, 'ease-in-out') }} />
      {/* ④数字(攻撃力=青 / 体力=赤)が、残像を引いて上下で入れ替わる */}
      {atk != null && <Num v={atk} color={BLUE} edge="200,225,255" from={-34} to={34} delay={100} shape="diamond" />}
      {hp != null && <Num v={hp} color={RED} edge="255,210,218" from={34} to={-34} delay={100} shape="shield" />}
      {SPARKS.map(([x, y, d, z, c], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: z + (big ? 1 : 0), height: z + (big ? 1 : 0), borderRadius: '50%', background: c ? '#ffd6dc' : '#dcecff', boxShadow: `0 0 6px 2px rgba(${c ? RED : BLUE},0.9)`, opacity: 0, animation: ani('feel-sw-spark', 300, d, 'ease-out') }} />
      ))}
    </span>
  )
}
