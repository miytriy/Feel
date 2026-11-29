// 攻撃力・体力を入れ替える演出(参考動画 11/29 の手札のカードを、60コマ/秒で1コマずつ見て作成。約0.5秒)
// 動画には、強化の演出(縦線・光の粒・白い帯)が同時に流れている。それは強化のほうの演出なので、ここには入れない。
// 入れ替え本体は、青と赤の「半円」(白い芯・両端が尖る・太い)だけ。カードの上で、円を描くように回って、左右で入れ替わる:
//   ①青い半円が、カードの左から、上をまわって右へ(時計回りに約180°)。細い半円の線が、すこし遅れて追う。
//   ②赤い半円が、右から、上をまわって左へ(反時計回りに約180°)。青と入れ替わるように、左へ抜ける。
// 半円は、つぶした円(カードの横幅ほどの楕円)の上を回る。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-in-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
const BLUE = '96,150,255'
const RED = '255,76,104'

// 半円: 外側でつぶして楕円にし、内側の円を回す(軌道が楕円になる)。マスクで両端を細く尖らせる
const Arc = ({ color, core, from, to, delay, ms, w, t, big, thin }) => {
  const mask = 'conic-gradient(from -90deg, transparent 0deg, #000 70deg, #000 110deg, transparent 180deg, transparent 360deg)'
  return (
    <span style={{ ...abs, left: `${50 - w / 2}%`, top: '50%', width: `${w}%`, aspectRatio: '1', marginTop: `-${w / 2}%`, transform: 'scaleY(0.6)' }}>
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
      <Arc color={BLUE} core="170,210,255" from={-100} to={100} delay={0} ms={360} w={124} t={9} big={big} />
      <Arc color={BLUE} core="190,220,255" from={-130} to={70} delay={40} ms={360} w={104} t={6} big={big} thin />
      {/* ②赤い半円: 右 → 上 → 左 */}
      <Arc color={RED} core="255,170,190" from={100} to={-100} delay={90} ms={380} w={124} t={9} big={big} />
      <Arc color={RED} core="255,205,216" from={130} to={-70} delay={130} ms={380} w={104} t={6} big={big} thin />
    </span>
  )
}
