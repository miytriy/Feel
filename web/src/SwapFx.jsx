// 攻撃力・体力を入れ替える演出(参考動画 11/29 の手札のカードを、60コマ/秒で1コマずつ見て作成。約0.55秒)
// 青(攻撃力)と赤(体力)の光が、カードの上で場所を入れ替わる。
// ①0〜0.07秒: カードの左半分がうっすら青く、右半分がうっすら赤く光る。
// ②0.07〜0.2秒: 青い三日月の光(白い芯)が、カードを左から右へ横切る。右からは赤い三日月が、少し遅れてカードのふちを回り込む。
// ③0.12〜0.4秒: 青い楕円の輪が、カードの幅いっぱいに斜めに回りながら、左から右へ移る。髪の毛ほど細い縦線と、青・赤の光の粒が、カードの中にたくさん出る。
// ④0.25〜0.55秒: 赤い楕円の輪と、白桃色の芯をもつ赤い三日月が、右から左へ移って(青と入れ替わって)、全体がすっと消える。
// 描くのはCSSの勾配・枠線と、焼き込み画像(縦線 fx/buff/streaks.webp)だけ。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
const FXB = `${import.meta.env?.BASE_URL || '/'}fx/buff/`
const BLUE = '110,170,255'
const RED = '255,84,104'
// 光の粒: [横%, 縦%, 遅れms, 大きさ, 色(0=青 1=赤)]
const SPARKS = [[14, 30, 120, 3, 0], [26, 62, 150, 2, 0], [38, 22, 130, 3, 0], [48, 70, 190, 2, 0], [58, 36, 160, 2, 0], [70, 56, 210, 3, 0],
  [82, 28, 230, 3, 1], [66, 72, 260, 2, 1], [52, 18, 250, 2, 1], [40, 48, 280, 3, 1], [28, 76, 240, 2, 1], [18, 44, 300, 3, 1], [76, 44, 200, 2, 1], [32, 36, 220, 2, 0]]

// 輪: 楕円(つぶした円)で、一部だけ弧にして、左右へ移しながら回す。色別に、左→右 / 右→左
const Ring = ({ w, color, core, from, dir, delay, ms, arc, bw }) => (
  <span style={{ ...abs, left: `${50 - w / 2}%`, top: '50%', width: `${w}%`, aspectRatio: '1', marginTop: `-${w / 2}%`, ['--from']: `${from}%`, ['--to']: `${-from}%`, ['--dir']: dir, animation: ani('feel-sw-move', ms, delay, 'cubic-bezier(0.3, 0.1, 0.25, 1)') }}>
    <span style={{ ...abs, inset: 0, borderRadius: '50%', border: `${bw}px solid rgba(${core},0.95)`, boxShadow: `0 0 9px 2px rgba(${color},0.7), inset 0 0 9px rgba(${color},0.4)`, WebkitMaskImage: `conic-gradient(from 0deg, transparent 0deg, #000 ${arc}deg, transparent ${arc + 1}deg)`, maskImage: `conic-gradient(from 0deg, transparent 0deg, #000 ${arc}deg, transparent ${arc + 1}deg)`, animation: ani('feel-sw-fade', ms, delay, 'linear') }} />
  </span>
)

export default function SwapFx({ big = false }) {
  const bw = big ? 3 : 2.5
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible', borderRadius: 'inherit' }}>
      {/* ①左は青、右は赤の、うっすらした光 */}
      <span style={{ ...abs, left: '-12%', top: '-4%', width: '70%', height: '108%', borderRadius: '50%', background: `radial-gradient(ellipse at 45% 55%, rgba(${BLUE},0.5) 0%, rgba(${BLUE},0.2) 30%, rgba(${BLUE},0) 58%)`, animation: ani('feel-sw-glow', 520, 0, 'ease-in-out') }} />
      <span style={{ ...abs, right: '-12%', top: '-4%', width: '70%', height: '108%', borderRadius: '50%', background: `radial-gradient(ellipse at 55% 55%, rgba(${RED},0.5) 0%, rgba(${RED},0.2) 30%, rgba(${RED},0) 58%)`, animation: ani('feel-sw-glow', 520, 90, 'ease-in-out') }} />
      {/* ②〜④輪: 青は左→右、赤は右→左(入れ替わる) */}
      <Ring w={118} color={BLUE} core="215,235,255" from={-30} dir={1} delay={60} ms={400} arc={250} bw={bw} />
      <Ring w={96} color={BLUE} core="190,220,255" from={-24} dir={1} delay={110} ms={380} arc={190} bw={bw - 0.5} />
      <Ring w={118} color={RED} core="255,225,230" from={30} dir={-1} delay={190} ms={400} arc={250} bw={bw} />
      <Ring w={96} color={RED} core="255,200,210" from={24} dir={-1} delay={240} ms={380} arc={190} bw={bw - 0.5} />
      {/* 三日月: 青は、カードを左から右へ横切る / 赤は、右から左へ(白桃色の芯) */}
      <span style={{ ...abs, left: '-8%', top: '14%', width: '116%', height: '64%', borderRadius: '50%', borderTop: `${bw + 1.5}px solid rgba(235,246,255,0.95)`, boxShadow: `0 -3px 10px 1px rgba(${BLUE},0.8)`, ['--a']: '-26deg', ['--b']: '22deg', ['--x0']: '-34%', ['--x1']: '30%', animation: ani('feel-sw-sweep', 330, 70, 'cubic-bezier(0.3, 0.1, 0.25, 1)') }} />
      <span style={{ ...abs, left: '-8%', top: '22%', width: '116%', height: '64%', borderRadius: '50%', borderTop: `${bw + 1.5}px solid rgba(255,236,240,0.95)`, boxShadow: `0 -3px 10px 1px rgba(${RED},0.85)`, ['--a']: '24deg', ['--b']: '-22deg', ['--x0']: '34%', ['--x1']: '-30%', animation: ani('feel-sw-sweep', 340, 210, 'cubic-bezier(0.3, 0.1, 0.25, 1)') }} />
      {/* 縦線(髪の毛ほど細い) */}
      <span style={{ ...abs, left: '4%', width: '92%', top: '-2%', height: '104%', backgroundImage: `url(${FXB}streaks.webp)`, backgroundSize: '100% 100%', opacity: 0, animation: ani('feel-sw-streak', 340, 130, 'ease-in-out') }} />
      {SPARKS.map(([x, y, d, z, c], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: z + (big ? 1 : 0), height: z + (big ? 1 : 0), borderRadius: '50%', background: c ? '#ffd6dc' : '#dcecff', boxShadow: `0 0 6px 2px rgba(${c ? RED : BLUE},0.9)`, opacity: 0, animation: ani('feel-sw-spark', 300, d, 'ease-out') }} />
      ))}
    </span>
  )
}
