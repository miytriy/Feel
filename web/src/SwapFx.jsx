// 攻撃力・体力を入れ替える演出(参考動画 11/29 の手札のカードを、60コマ/秒で1コマずつ見て作成。約0.5秒)
// 動画には、強化の演出(縦線・光の粒・白い帯)が同時に流れている。それは強化のほうの演出なので、ここには入れない。
// 入れ替え本体は、青と赤の「円弧」(白い芯・両端が尖る・太い)だけ。奥行きのない真円の上を、約270°回る:
//   ①青い弧は、真左から、上→右→下へ(時計回り)。細い弧の線が、すこし遅れて追う。
//   ②赤い弧は、真右から、下→左→上へ(青と反対側から、同じ向き)。青と入れ替わるように回る。
// 動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-in-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
const BLUE = '96,150,255'
const RED = '255,76,104'

// 円弧: 真円を回す(つぶさない)。マスクで両端を細く尖らせる
const Arc = ({ color, core, from, to, delay, ms, w, t, big, thin }) => {
  const mask = 'conic-gradient(from -245deg, rgba(0,0,0,0) 0deg, rgba(0,0,0,0.22) 40deg, rgba(0,0,0,0.42) 100deg, rgba(0,0,0,0.62) 160deg, rgba(0,0,0,0.85) 215deg, #000 245deg, rgba(0,0,0,0.7) 262deg, rgba(0,0,0,0.25) 278deg, rgba(0,0,0,0) 290deg, rgba(0,0,0,0) 360deg)' // 先は短くなだらかに消え、後ろへ、濃いまま長い軌跡が尾を引く(約250°)
  return (
    <span style={{ ...abs, left: `${50 - w / 2}%`, top: '50%', width: `${w}%`, aspectRatio: '1', marginTop: `-${w / 2}%` }}>
      <span style={{ ...abs, inset: 0, ['--from']: `${from}deg`, ['--to']: `${to}deg`, animation: ani('feel-sw-arc', ms, delay, 'cubic-bezier(0.35, 0.05, 0.25, 1)') }}>
        {/* マスクは外側の大きい四角にかけ、光(影)がはみ出しても切れないようにする。輪はその内側 */}
        <span style={{ ...abs, inset: big ? -26 : -20, WebkitMaskImage: mask, maskImage: mask }}>
          <span style={{ ...abs, inset: big ? 26 : 20, borderRadius: '50%', border: `${thin ? 2 : t * (big ? 1.3 : 1)}px solid rgba(${core},0.98)`, boxShadow: thin ? `0 0 8px 1px rgba(${color},0.8)` : `0 0 ${big ? 18 : 14}px 4px rgba(${color},0.9), inset 0 0 ${big ? 14 : 11}px 3px rgba(${color},0.8)` }} />
        </span>
      </span>
    </span>
  )
}

export default function SwapFx({ big = false }) {
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible', borderRadius: 'inherit' }}>
      {/* ①青い半円: 左 → 上 → 右 */}
      <Arc color={BLUE} core="170,210,255" from={-90} to={180} delay={0} ms={420} w={104} t={9} big={big} />
      <Arc color={BLUE} core="190,220,255" from={-130} to={140} delay={40} ms={360} w={84} t={6} big={big} thin />
      {/* ②赤い半円: 右 → 上 → 左 */}
      <Arc color={RED} core="255,170,190" from={90} to={360} delay={0} ms={420} w={104} t={9} big={big} />
      <Arc color={RED} core="255,205,216" from={50} to={320} delay={40} ms={420} w={84} t={6} big={big} thin />
    </span>
  )
}
