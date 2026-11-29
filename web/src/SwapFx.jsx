// 攻撃力と体力の入れ替えの演出(元動画: 11/29 カードの上で、光の球が渦を巻いて広がる)。青 = 攻撃力 / 赤 = 体力(動画のカードの、左の青いバッジ・右の赤いバッジの色)
// ①白紫の核が灯り、星のような細かい光の輪が広がる ②青と赤の光が、それぞれ尾を引きながら、中心のまわりを半周して場所を入れ替える
// ③入れ替わる瞬間(約0.3秒)に、数字が切り替わり、白紫の閃光と輪が走る ④光の粒が舞って消える。約1.1秒。
// 描くのはCSSの勾配だけ(画像なし)。動かすのは transform と opacity だけ(GPUで合成されるので、60fps以上でなめらか)。
const BLUE = '74,168,255'
const RED = '255,84,104'
const CORE = '232,222,255'
const abs = { position: 'absolute', pointerEvents: 'none', willChange: 'transform, opacity' }
const ani = (name, ms, delay = 0, ease = 'ease-out') => `${name} ${ms}ms ${ease} ${delay}ms both`
const SPARKS = [[16, 30, 160], [84, 26, 200], [30, 76, 240], [72, 70, 120], [50, 14, 280], [10, 56, 320], [90, 52, 260], [58, 86, 340], [38, 22, 180], [66, 36, 300]]

// 細い光の筋が何重にも渦を巻く輪(元動画の特徴): 細い筋の連なりを、薄い輪の形に切り抜いて、回しながら広げる
const STRANDS = [[0.55, 1.3, 150, 0.0, 100, 1, '120,175,255'], [0.5, 1.4, -190, 0.04, 110, 0.9, '150,200,255'], [0.62, 1.22, 120, 0.26, 96, 0.8, '255,110,125'], [0.45, 1.5, -150, 0.3, 118, 0.65, '255,140,150']]
const SHARDS = [[-52, -40, 20, 4], [56, -34, 140, 2], [-60, 14, 70, 3], [62, 22, 200, 5], [-30, 62, 110, 3], [28, 66, 30, 4], [-20, -66, 160, 2], [8, -62, 50, 5], [-66, -10, 100, 3], [68, -8, 10, 2]]
const strand = (k, big) => {
  const [s0, s1, r, d, w, o, rgb] = k
  const mask = 'radial-gradient(circle closest-side, transparent 86%, #000 91%, #000 93%, transparent 98%)'
  return (
    <span key={`${r}${d}`} style={{ ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `-${w / 2}%`, marginTop: `-${w / 2}%`, borderRadius: '50%',
      background: `repeating-conic-gradient(from ${r}deg, rgba(255,255,255,0.95) 0deg, rgba(${rgb},0.6) 0.7deg, rgba(${rgb},0.18) 2deg, rgba(${rgb},0.18) ${2.6 + w / 60}deg, rgba(255,255,255,0.8) ${2.7 + w / 60}deg, rgba(${rgb},0.1) ${4.4 + w / 60}deg), radial-gradient(circle, transparent 0, rgba(${rgb},0.35) 100%)`,
      WebkitMaskImage: mask, maskImage: mask, opacity: 0, '--s0': s0, '--s1': s1, '--r': `${r}deg`, '--o': o,
      animation: ani('feel-swap-strand', 820, d * 1000, 'cubic-bezier(0.2, 0.7, 0.25, 1)') }} />
  )
}

export default function SwapFx({ big = false }) { // atk / hp は受け取るだけ(使わない)
  // 渦の尾: 円の縁だけを、色のついた弧にして、半周ぶん回す(弧の先が明るく、後ろへ消えていく)
  const tail = (rgb, from, delay, len = 1, w = 112, a = 1, head = '255,255,255') => (
    <span style={{ ...abs, left: '50%', top: '50%', width: `${w}%`, aspectRatio: '1', marginLeft: `-${w / 2}%`, marginTop: `-${w / 2}%`, borderRadius: '50%',
      background: `conic-gradient(from ${from}deg, rgba(${rgb},0) 0deg, rgba(${rgb},${0.22 * a}) ${50 * len}deg, rgba(${rgb},${0.6 * a}) ${115 * len}deg, rgba(${rgb},${0.95 * a}) ${190 * len}deg, rgba(${head},${a}) ${204 * len}deg, rgba(${rgb},0) ${214 * len}deg)`,
      WebkitMaskImage: 'radial-gradient(circle closest-side, transparent 72%, #000 77%, #000 91%, transparent 96%)', maskImage: 'radial-gradient(circle closest-side, transparent 72%, #000 77%, #000 91%, transparent 96%)',
      opacity: 0, animation: ani('feel-swap-tail', 700, delay, 'cubic-bezier(0.35, 0.05, 0.25, 1)') }} />
  )
  // 光の球: 青は左から右へ、赤は右から左へ(中心のまわりの半周)
  const orb = (rgb, side, delay) => (
    <span style={{ ...abs, left: '50%', top: '50%', width: '112%', aspectRatio: '1', marginLeft: '-56%', marginTop: '-56%', opacity: 0, animation: ani('feel-swap-orbit', 700, delay, 'cubic-bezier(0.35, 0.05, 0.25, 1)'), '--from': side === 'l' ? '0deg' : '180deg' }}>
      <span style={{ position: 'absolute', left: '-5%', top: '50%', width: big ? 24 : 18, height: big ? 24 : 18, marginTop: big ? -12 : -9, borderRadius: '50%', background: `radial-gradient(circle, #fff 0%, rgba(${rgb},1) 45%, rgba(${rgb},0) 75%)`, boxShadow: `0 0 14px 4px rgba(${rgb},0.9)` }} />
    </span>
  )
  return (
    <span aria-hidden="true" data-testid="fx-swap" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 8, overflow: 'visible' }}>
      {/* 白紫の核(渦の中心): ふくらんで灯り、入れ替わる瞬間に最も強くなる */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '96%', aspectRatio: '1', marginLeft: '-48%', marginTop: '-48%', borderRadius: '50%', background: `radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(${CORE},0.7) 22%, rgba(150,120,255,0.38) 50%, rgba(120,90,255,0) 72%)`, opacity: 0, animation: ani('feel-swap-core', 1000, 0, 'ease-in-out') }} />
      {/* 光の輪: 細かい光が連なった輪が、中心から広がる(2本) */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '104%', aspectRatio: '1', marginLeft: '-52%', marginTop: '-52%', borderRadius: '50%', border: `${big ? 2 : 1.5}px solid rgba(${CORE},0.95)`, boxShadow: `0 0 8px 1px rgba(150,130,255,0.8), inset 0 0 8px rgba(${CORE},0.5)`, opacity: 0, animation: ani('feel-swap-ring', 700, 0, 'cubic-bezier(0.2, 0.7, 0.25, 1)') }} />
      <span style={{ ...abs, left: '50%', top: '50%', width: '104%', aspectRatio: '1', marginLeft: '-52%', marginTop: '-52%', borderRadius: '50%', border: `${big ? 2 : 1.5}px solid rgba(255,255,255,0.95)`, boxShadow: `0 0 12px 3px rgba(${CORE},0.9)`, opacity: 0, animation: ani('feel-swap-burst', 520, 300, 'cubic-bezier(0.15, 0.7, 0.25, 1)') }} />
      {STRANDS.map((k) => strand(k, big))}
      {/* 縦の細い光の筋(青 → 赤): 入れ替わる瞬間にカードを駆け抜ける */}
      {[[BLUE, 120], [RED, 300]].map(([rgb, d]) => (
        <span key={d} style={{ ...abs, left: '4%', right: '4%', top: '-4%', bottom: '-4%', background: `repeating-linear-gradient(90deg, rgba(255,255,255,0.9) 0, rgba(${rgb},0.75) 1px, rgba(${rgb},0) 3px, rgba(${rgb},0) 5px, rgba(255,255,255,0.6) 6px, rgba(${rgb},0) 7px, rgba(${rgb},0) 11px, rgba(${rgb},0.5) 12px, rgba(${rgb},0) 14px, rgba(${rgb},0) 19px)`, WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent), linear-gradient(transparent, #000 25%, #000 75%, transparent)', maskImage: 'linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent), linear-gradient(transparent, #000 25%, #000 75%, transparent)', WebkitMaskComposite: 'source-in', maskComposite: 'intersect', opacity: 0, filter: 'blur(0.5px)', animation: ani('feel-swap-streak', 420, d) }} />
      ))}
      {/* 赤い光がカードに残る */}
      <span style={{ ...abs, inset: '4%', borderRadius: 10, background: `radial-gradient(ellipse at 50% 55%, rgba(${RED},0.45) 0%, rgba(${RED},0.15) 55%, rgba(${RED},0) 85%)`, opacity: 0, animation: ani('feel-swap-wash', 700, 330, 'ease-in-out') }} />
      {/* 結晶の破片: 外へ飛び散る */}
      {SHARDS.map(([x, y, rot, sz], n) => (
        <span key={`sh${n}`} style={{ ...abs, left: '50%', top: '50%', width: sz * (big ? 4 : 3), height: sz * (big ? 8 : 6), marginLeft: -sz * 2, marginTop: -sz * 4, clipPath: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)', background: n % 2 ? 'linear-gradient(#fff, rgba(255,120,135,0.9))' : 'linear-gradient(#fff, rgba(120,190,255,0.9))', opacity: 0, '--dx': `${x * 2.4}%`, '--dy': `${y * 2.4}%`, '--rot': `${rot}deg`, animation: ani('feel-swap-shard', 700, 200 + n * 25, 'cubic-bezier(0.15, 0.7, 0.25, 1)') }} />
      ))}
      {/* 青(攻撃力)と赤(体力): それぞれ尾を引きながら、半周して入れ替わる */}
      {tail(BLUE, 66, 60)}
      {tail(RED, 246, 60)}
      {tail(BLUE, 88, 100, 0.8, 100, 0.55, BLUE)}
      {tail(RED, 268, 100, 0.8, 100, 0.55, RED)}
      {orb(BLUE, 'l', 60)}
      {orb(RED, 'r', 60)}
      {/* 入れ替わる瞬間の閃光 */}
      <span style={{ ...abs, left: '50%', top: '50%', width: '70%', aspectRatio: '1', marginLeft: '-35%', marginTop: '-35%', borderRadius: '50%', background: `radial-gradient(circle, #fff 0%, rgba(${CORE},0.85) 30%, rgba(${CORE},0) 70%)`, opacity: 0, animation: ani('feel-swap-flash', 360, 270, 'ease-out') }} />
      {SPARKS.map(([x, y, d], n) => (
        <span key={n} style={{ ...abs, left: `${x}%`, top: `${y}%`, width: big ? 4 : 3, height: big ? 4 : 3, borderRadius: '50%', background: '#fff', boxShadow: `0 0 6px 1px rgba(${n % 2 ? BLUE : RED},0.95)`, opacity: 0, animation: ani('feel-swap-spark', 520, d) }} />
      ))}
    </span>
  )
}
