// オーディンの消滅の音の「合成版」(録音が間に合わないときの代わり)。動画の音の、帯域ごとの音量の時間変化(0.1秒ごと × 10帯域)を写した雑音に、
// 馬の蹄(短い打撃)・槍の風切り(上がる笛のような音)・爆発の低い響きを足して作る。質感は録音に及ばないが、いまの音の流れ(蹄 → 風切り → 爆発 → 光の柱)は同じ。
// 帯域の境目(Hz)
export const ODIN_EDGES = [50, 110, 220, 440, 880, 1500, 2500, 4000, 6500, 10000, 16000]
// 動画の録音(0.40〜3.25秒)の、0.1秒ごとの各帯域の音量(dB。相対)
export const ODIN_TAB = [
  [-27, -31, -35, -36, -40, -39, -41, -42, -48, -51],
  [-26, -32, -33, -33, -38, -40, -45, -46, -50, -54],
  [-26, -31, -37, -36, -40, -43, -47, -49, -53, -57],
  [-28, -36, -35, -37, -39, -46, -52, -54, -54, -60],
  [-29, -38, -38, -40, -44, -49, -55, -56, -55, -54],
  [-33, -42, -44, -43, -46, -54, -59, -60, -59, -61],
  [-32, -34, -39, -34, -41, -50, -54, -54, -50, -55],
  [-36, -35, -34, -34, -42, -48, -54, -57, -51, -55],
  [-37, -28, -32, -34, -38, -43, -47, -58, -60, -62],
  [-36, -38, -39, -34, -42, -32, -42, -55, -54, -56],
  [-36, -37, -41, -39, -43, -30, -41, -53, -53, -56],
  [-41, -45, -47, -45, -42, -30, -42, -52, -54, -63],
  [-47, -45, -48, -39, -40, -30, -42, -50, -52, -61],
  [-43, -42, -46, -33, -37, -33, -45, -51, -52, -63],
  [-38, -32, -36, -29, -39, -36, -38, -37, -37, -43],
  [-35, -37, -33, -34, -34, -33, -30, -29, -32, -38],
  [-32, -32, -31, -34, -36, -36, -32, -33, -35, -42],
  [-27, -30, -33, -35, -37, -39, -37, -37, -39, -46],
  [-30, -30, -34, -34, -37, -39, -39, -38, -42, -47],
  [-30, -32, -32, -34, -35, -37, -37, -38, -42, -49],
  [-32, -36, -30, -34, -31, -35, -35, -36, -40, -48],
  [-28, -30, -34, -33, -35, -38, -35, -36, -42, -49],
  [-21, -28, -33, -36, -33, -37, -33, -34, -40, -49],
  [-26, -27, -33, -35, -34, -36, -34, -29, -37, -40],
  [-25, -30, -34, -34, -33, -35, -32, -32, -36, -39],
  [-30, -32, -34, -35, -34, -34, -34, -35, -36, -41],
  [-34, -34, -37, -37, -40, -39, -39, -40, -42, -46],
  [-43, -38, -42, -43, -45, -44, -45, -47, -52, -57],
]
// 帯域ごとの補正(dB)。雑音をフィルタに通したときの、帯域の幅によるちがいを合わせる(オフラインの書き出しで測って決めた)
export const ODIN_CAL = [34.0, 27.9, 21.8, 19.8, 13.1, 11.0, 2.8, -4.6, -4.1, -15.4]
// 蹄の位置(秒)。動画の音の、鋭い立ち上がりの位置
const HOOF = [0.045, 0.115, 0.19, 0.255, 0.34, 0.45, 0.555, 0.63, 0.7]

// ctx の dest に、時刻 t から鳴らす。noise は、白色雑音の1秒のバッファ
export function buildOdinSynth(ctx, dest, noise, t, gain = 1, extras = true) {
  const out = ctx.createGain(); out.gain.value = gain; out.connect(dest)
  const n = ODIN_TAB.length, FR = 0.1
  for (let b = 0; b < ODIN_EDGES.length - 1; b++) {
    const lo = ODIN_EDGES[b], hi = ODIN_EDGES[b + 1], f0 = Math.sqrt(lo * hi)
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = 0; s.loopEnd = 1
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f0; bp.Q.value = Math.max(0.8, (f0 / (hi - lo)) * 1.6)
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t)
    for (let k = 0; k < n; k++) g.gain.linearRampToValueAtTime(Math.pow(10, (ODIN_TAB[k][b] + ODIN_CAL[b]) / 20), t + (k + 0.5) * FR)
    g.gain.linearRampToValueAtTime(0, t + n * FR + 0.05)
    s.connect(bp); bp.connect(g); g.connect(out); s.start(t); s.stop(t + n * FR + 0.1)
  }
  if (!extras) return
  // 蹄: 短い打撃(帯域の雑音 + 低い「どっ」)
  for (const h of HOOF) {
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t + h); g.gain.linearRampToValueAtTime(0.5, t + h + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + h + 0.07)
    s.connect(bp); bp.connect(g); g.connect(out); s.start(t + h); s.stop(t + h + 0.1)
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(140, t + h); o.frequency.exponentialRampToValueAtTime(70, t + h + 0.06)
    const og = ctx.createGain(); og.gain.setValueAtTime(0, t + h); og.gain.linearRampToValueAtTime(0.4, t + h + 0.004); og.gain.exponentialRampToValueAtTime(0.001, t + h + 0.09)
    o.connect(og); og.connect(out); o.start(t + h); o.stop(t + h + 0.12)
  }
  // 槍の風切り: 上がる笛のような音(0.85〜1.45秒)
  for (const [f1, f2, v] of [[300, 2300, 0.05], [600, 4600, 0.03]]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f1, t + 0.85); o.frequency.exponentialRampToValueAtTime(f2, t + 1.45)
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t + 0.85); g.gain.linearRampToValueAtTime(v, t + 1.3); g.gain.linearRampToValueAtTime(0, t + 1.5)
    o.connect(lp); lp.connect(g); g.connect(out); o.start(t + 0.85); o.stop(t + 1.55)
  }
  // 爆発(1.5秒): 低い響き
  const bo = ctx.createOscillator(); bo.frequency.setValueAtTime(110, t + 1.5); bo.frequency.exponentialRampToValueAtTime(38, t + 2.1)
  const bg = ctx.createGain(); bg.gain.setValueAtTime(0, t + 1.5); bg.gain.linearRampToValueAtTime(0.7, t + 1.51); bg.gain.exponentialRampToValueAtTime(0.001, t + 2.3)
  bo.connect(bg); bg.connect(out); bo.start(t + 1.5); bo.stop(t + 2.4)
}
