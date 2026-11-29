// 攻撃力・体力を入れ替える演出(参考動画 11/29 の手札のカードを、60コマ/秒で1コマずつ見て作成。約0.45秒)
// 動画には、強化の演出(青・赤の三日月・縦線・光の粒)が同時に流れている。それは強化のほうの演出なので、ここには入れない。
// 入れ替えそのものは、数字のバッジ(攻撃力=青いひし形 / 体力=赤い盾)だけ:
// ①0〜0.08秒: バッジのまわりに、黄緑のやわらかい光が出る。
// ②0.05〜0.3秒: 2つのバッジが、残像(3つ)を引きながら、上下で入れ替わる。残像は、紫に金の縁の数字。
// ③0.3〜0.45秒: 光が引いて、バッジは、入れ替わったあとの数字(青・赤)になる。
// 動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
const BLUE = '96,150,255'
const RED = '255,76,104'

// 数字のバッジの残像: 先頭(n=0)が本体。あとの2つは、紫に金の縁の残像
const Badge = ({ v, shape, from, to, top, size }) => (
  [0, 1, 2].map((n) => {
    const main = n === 0
    const col = shape === 'diamond' ? BLUE : RED
    return (
      <span key={n} style={{ ...abs, left: '9%', top: `${top}%`, width: size, height: size, display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: size * 0.68, color: '#fff', textShadow: `0 0 4px rgba(${col},1), 0 0 2px #000`,
        background: main ? `rgba(${col},0.75)` : 'rgba(110,80,200,0.55)', border: `2px solid ${main ? `rgba(255,255,255,0.9)` : 'rgba(240,200,90,0.95)'}`, borderRadius: shape === 'shield' ? '4px 4px 50% 50%' : 5, rotate: shape === 'diamond' ? '0deg' : '0deg',
        ['--y0']: `${from}px`, ['--y1']: `${to}px`, ['--o']: main ? 1 : 0.62 - n * 0.2, animation: ani('feel-sw-num', 300, 50 + n * 30, 'cubic-bezier(0.4, 0, 0.3, 1)') }}>{v}</span>
    )
  })
)

export default function SwapFx({ big = false, atk, hp }) {
  const size = big ? 30 : 24
  const gap = size * 1.5 // 上のバッジと下のバッジの間隔
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible', borderRadius: 'inherit' }}>
      {/* ①黄緑のやわらかい光(バッジの置き場) */}
      <span style={{ ...abs, left: '-6%', top: '52%', width: '46%', height: '44%', borderRadius: '50%', background: 'radial-gradient(ellipse at 50% 50%, rgba(190,240,120,0.65) 0%, rgba(150,225,110,0.32) 45%, rgba(150,225,110,0) 70%)', animation: ani('feel-sw-flash', 440, 0, 'ease-in-out') }} />
      {/* ②攻撃力は上から下へ、体力は下から上へ。残像つき */}
      {atk != null && <Badge v={atk} shape="diamond" top={52} from={0} to={gap} size={size} />}
      {hp != null && <Badge v={hp} shape="shield" top={52} from={gap} to={0} size={size} />}
    </span>
  )
}
