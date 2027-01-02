// Feel - 効果音(Web Audio で、その場で合成する。音声ファイルは使わない = 読み込みゼロ・通信なし)
// 使い方: sfx('hit') / sfxForEvents(events) / sfxResult(true|false)。設定の「効果音」がオフ、または音量0なら、何も鳴らさない。
// 音の大きさ・オン/オフは settings.js の sound / volume(0〜1)。ブラウザの決まりで、最初の操作(タップ・キー)のあとから鳴る。
import { loadSettings } from './settings.js'
import { buildOdinSynth } from './odinSynth.js'
import { SUMMON_STYLE } from './summonStyle.js'
import { SUMMON_ENV } from './sfxdata.js'

let ctx = null
let master = null
let realMaster = null // 本当の出口(立体音響の間は、master が、その音の専用の経路に差し替わる)
let spatialActive = false
let noiseBuf = null
let cfg = { at: 0, on: true, vol: 0.6, spatial: true }
let out = null // 部品のつなぎ先。ふつうは master。リバーブをかけたい音だけ、鳴らす間だけ差し替える
let reverbIn = null
let pinkBuf = null
// ピンクノイズ(高い音ほど弱い雑音)。白色雑音のざらざらした荒さを減らす。ループのつなぎ目が聞こえないよう4秒分を作る
function getPink() {
  if (pinkBuf) return pinkBuf
  const n = ctx.sampleRate * 4
  pinkBuf = ctx.createBuffer(1, n, ctx.sampleRate)
  const d = pinkBuf.getChannelData(0)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, sum = 0
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898
    d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; sum += d[i] * d[i]
  }
  const k = 0.577 / Math.sqrt(sum / n) // 白色雑音(-1〜1の一様)と同じ大きさにそろえる
  for (let i = 0; i < n; i++) d[i] *= k
  // 4秒の端をなめらかにつなぐ(ループのクリック防止)
  const x = Math.floor(ctx.sampleRate * 0.05)
  for (let i = 0; i < x; i++) { const a = i / x; d[n - x + i] = d[n - x + i] * (1 - a) + d[i] * a }
  return pinkBuf
}

// 設定を変えたとき、すぐに音量へ反映する(ふだんは0.8秒おきに読み直す)
export function refreshSfxConfig() { cfg = { ...cfg, at: 0 } }

function config() {
  const now = Date.now()
  if (now - cfg.at > 800) {
    try { const s = loadSettings(); cfg = { at: now, on: s.sound !== false, vol: typeof s.volume === 'number' ? s.volume : 0.6, spatial: s.spatial !== false } } catch { cfg = { ...cfg, at: now } }
  }
  return cfg
}

// 全効果音に共通の「部屋の響き」(薄く)。無音の中に音だけが浮いて聞こえないよう、すべての音を同じ小さな空間に置く。
// 最初の反射(8〜38msに6つ)+なめらかに減衰する響き(約0.5秒、高い音ほど早く減る)。録音にも合成音にも同じようにかかる
function roomSetup(src, dest) {
  const sr = ctx.sampleRate; const len = Math.floor(sr * 0.7)
  const ir = ctx.createBuffer(2, len, sr)
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c)
    for (const [ms, a] of [[8, 0.5], [13, 0.4], [19, 0.35], [26, 0.28], [32, 0.22], [38, 0.18]]) d[Math.floor(sr * (ms + c * 2.7) / 1000)] += (c ? -1 : 1) * a
    let y = 0; const pre = Math.floor(sr * 0.02)
    for (let i = pre; i < len; i++) {
      const k = i / len
      y += (0.55 * (1 - k) + 0.06) * ((Math.random() * 2 - 1) - y) // 時間がたつほど高い音が落ちる
      d[i] += y * Math.pow(10, -3 * (i / sr) / 0.5) * 0.9
    }
  }
  const cv = ctx.createConvolver(); cv.buffer = ir
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180
  const wet = ctx.createGain(); wet.gain.value = 0.16
  src.connect(hp); hp.connect(cv); cv.connect(wet); wet.connect(dest)
}
function ensure() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    try {
      ctx = new AC({ latencyHint: 'interactive' })
      master = ctx.createGain(); realMaster = master
      const comp = ctx.createDynamicsCompressor() // 重なっても音割れしないように
      master.connect(comp); comp.connect(ctx.destination)
      roomSetup(master, comp)
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const d = noiseBuf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      for (const n of ['amulet_summon', 'evidence_break', 'finisher', 'summon', 'act', 'evolve', 'flag_glow', 'buff', 'mp_max', 'awaken', 'countdown', 'vanish', 'hit', 'hit_heavy', 'magic_hit', 'magic_hit_heavy', 'summon_generic', 'crest_set', 'odin']) loadBuf(n) // 録音の音は、先に読み込んでおく(間に合わなければ合成の音が鳴る)
    } catch { ctx = null; return null }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

// 最初の操作で、音を出せる状態にする(スマホ・ブラウザの決まり)
if (typeof window !== 'undefined') {
  const unlock = () => { ensure() }
  for (const ev of ['pointerdown', 'touchstart', 'keydown']) window.addEventListener(ev, unlock, { passive: true })
}

// ---- 部品 ----
function tone(t, { f, to, type = 'sine', dur = 0.15, vol = 0.3, a = 0.004 }) {
  const o = ctx.createOscillator(); const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (to) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + a)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g); g.connect(master)
  o.start(t); o.stop(t + dur + 0.03)
}
function noise(t, { dur = 0.12, vol = 0.25, type = 'bandpass', f = 1000, to, q = 1, a = 0.003 }) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q
  fl.frequency.setValueAtTime(f, t)
  if (to) fl.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(vol, t + a)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(fl); fl.connect(g); g.connect(master)
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03)
}
// 折れ線の音量で鳴らす(pts = [[秒, 音量], ...])。参考動画の音量の山・谷を、そのまま写すため
function shapedNoise(t, pts, { type = 'lowpass', f = 200, to, q = 0.7, pink = false }) {
  const end = pts[pts.length - 1][0]
  const s = ctx.createBufferSource(); s.buffer = pink ? getPink() : noiseBuf; s.loop = true
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q
  fl.frequency.setValueAtTime(f, t); if (to) fl.frequency.linearRampToValueAtTime(to, t + end)
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t)
  for (const [at, v] of pts) g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + at)
  s.connect(fl); fl.connect(g); g.connect(out || master); s.start(t, Math.random() * (pink ? 2.5 : 0.5)); s.stop(t + end + 0.03)
}
function shapedTone(t, pts, { f, to, type = 'sine', dest }) {
  const end = pts[pts.length - 1][0]
  const o = ctx.createOscillator(); o.type = type
  o.frequency.setValueAtTime(f, t); if (to) o.frequency.linearRampToValueAtTime(to, t + end)
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t)
  for (const [at, v] of pts) g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + at)
  o.connect(g); g.connect(out || master); o.start(t); o.stop(t + end + 0.03)
}
// 余韻(リバーブ)。減衰する雑音を「空間の響き」として使う。音がぷつっと切れて平らに聞こえるのを防ぐ
function reverbBus() {
  if (reverbIn) return reverbIn
  const len = Math.floor(ctx.sampleRate * 1.1)
  const ir = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c)
    let y = 0; const pre = Math.floor(ctx.sampleRate * 0.012)
    for (let i = 0; i < len; i++) {
      const k = i / len
      y += (0.62 * (1 - k) + 0.05 - 0) * ((Math.random() * 2 - 1) - y) // 時間がたつほど高音が落ちる(なまる)
      d[i] = i < pre ? 0 : y * Math.pow(1 - k, 2.2) * 1.9
    }
  }
  const cv = ctx.createConvolver(); cv.buffer = ir
  const wet = ctx.createGain(); wet.gain.value = 0.55
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 220 // 低い音まで響かせない
  reverbIn = ctx.createGain()
  reverbIn.connect(hp); hp.connect(cv); cv.connect(wet); wet.connect(realMaster) // 響きは、立体にせず、部屋全体から(本当の出口へ)
  return reverbIn
}
// 左右に広げる(サラウンド風)。中・高域を左右で時間差(約9ms/17ms)と逆位相気味にずらし、頭の外側から包まれるように聞こえさせる。低域は中央のまま
// ※本物の5.1chではなく、スピーカー/イヤホンの2chでの擬似的な広がり。スマホ内蔵スピーカーでは差が小さい
function wide(src, amount = 1) {
  if (spatialActive) return // 立体音響のときは、位置で左右に振るので、擬似的な広がりは足さない
  const m = ctx.createChannelMerger(2)
  const dl = ctx.createDelay(0.05), dr = ctx.createDelay(0.05)
  dl.delayTime.value = 0.009; dr.delayTime.value = 0.017
  const gl = ctx.createGain(), gr = ctx.createGain()
  gl.gain.value = 0.75 * amount; gr.gain.value = -0.75 * amount
  src.connect(dl); src.connect(dr); dl.connect(gl); dr.connect(gr)
  gl.connect(m, 0, 0); gr.connect(m, 0, 1)
  const g = ctx.createGain(); g.gain.value = 0.5; m.connect(g); g.connect(master)
}
// 召喚の「ドォーン」: ①音程のある響き(約210Hzを中心に、65・129・258・345Hz)がゆっくり減っていく ②1つの雑音を、低・中・高の広い3帯域に通し、帯域ごとの滑らかな音量の表(env.g)で鳴らす。
// (以前は、14の帯域ごとに別々の雑音を鳴らしていて、帯域ごとの揺れがバラバラに重なり、ブツブツ・ゴボゴボした汚い音になっていた)
const BOOM = [[65, 0.55], [129, 0.27], [210, 0.75], [258, 0.3], [345, 0.22]] // [Hz, 相対音量]
function boom(t, env) {
  const { dt, g, tone, pulse, pdt } = env
  const n = g[0].length
  // 脈(「回る」感じ): 動画の低音は、約17Hz(約0.058秒おき)で、はっきり強弱を繰り返す。その強弱の形を、そのまま写した(pulse。0.005秒ごと)。低音と響きには全部、中・高音には半分(平方根)かける
  const pl = ctx.createGain(), pm = ctx.createGain()
  pl.gain.setValueAtTime(Math.pow(pulse[0], 1.8), t); pm.gain.setValueAtTime(Math.sqrt(pulse[0]), t)
  for (let i = 1; i < pulse.length; i++) { pl.gain.linearRampToValueAtTime(Math.pow(pulse[i], 1.8), t + i * pdt); pm.gain.linearRampToValueAtTime(Math.sqrt(pulse[i]), t + i * pdt) }
  pl.connect(master); pm.connect(master); wide(pm, 0.9); pm.connect(reverbBus()) // 低域は中央、中・高域は左右に広げ、余韻も足す
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true
  const chains = [[['lowpass', 380], ['lowpass', 380]], [['highpass', 380], ['lowpass', 2300], ['lowpass', 2300]], [['highpass', 3000], ['highpass', 3000]]] // 帯域の外へ漏れないよう、フィルタを2〜3段重ねる
  chains.forEach((chain, k) => {
    let prev = src
    for (const [type, f] of chain) { const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = 0.707; prev.connect(fl); prev = fl }
    const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, t)
    for (let i = 0; i < n; i++) gn.gain.linearRampToValueAtTime(Math.max(0.0001, g[k][i]), t + i * dt)
    gn.gain.linearRampToValueAtTime(0.0001, t + n * dt)
    prev.connect(gn); gn.connect(k === 0 ? pl : pm)
  })
  src.start(t, Math.random() * 0.5); src.stop(t + n * dt + 0.03)
  for (const [f, r] of BOOM) { // 響き: 立ち上がり 0.05秒 → ピーク約0.1秒 → ゆっくり減る。音程はわずかに下がる
    const a = tone * r
    shapedTone(t, [[0, 0.0001], [0.015, 0.002 * a], [0.05, 0.6 * a], [0.1, a], [0.2, 0.85 * a], [0.35, 0.5 * a], [0.5, 0.25 * a], [0.65, 0.1 * a], [0.78, 0.0001]], { f: f * 1.03, to: f * 0.98, dest: pl })
  }
}
// 余韻(リバーブ): 減っていく雑音を畳み込む
let reverbNode = null
function reverb() {
  if (reverbNode) return reverbNode
  const len = Math.round(ctx.sampleRate * 1.3), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / ctx.sampleRate * 3.6)
  reverbNode = ctx.createConvolver(); reverbNode.buffer = buf
  const wet = ctx.createGain(); wet.gain.value = 0.45; reverbNode.connect(wet); wet.connect(realMaster)
  return reverbNode
}
const arp = (t, notes, gap, o) => notes.forEach((f, i) => tone(t + i * gap, { f, ...o }))

const EVO_S = 1 // 進化の音の時間の倍率(参考動画の進化音は約0.8秒。ゲームの進化は約1.05秒)
// ---- 音の一覧(名前 → 鳴らし方) ----
// 動画の音の細かい形(周波数×時間のスペクトログラム)を写して作り直した音(public/sfx。位相は作り直しているので、元の録音そのものではない)。
// 合成だけでは質感が出なかった音に使う。読み込みが終わる前や、読み込めないときは、合成の音(…Synth)を鳴らす。
const BUFS = {}
function loadBuf(name) {
  const b = BUFS[name]; if (b) return b.buf
  BUFS[name] = { buf: null }
  try {
    fetch(`/sfx/${name}.mp3`).then((r) => r.arrayBuffer()).then((ab) => ctx.decodeAudioData(ab)).then((buf) => { BUFS[name].buf = buf }).catch(() => { BUFS[name].failed = true })
  } catch { BUFS[name].failed = true }
  return null
}
// 録音の一部(from〜to 秒)だけを鳴らす。頭は短く立ち上げ、終わりはなだらかに音量0まで(ぷつっと切れない)
function playBufPart(t, name, gain, from, to, fadeIn, fallback, fadeOut = 0.3) {
  const buf = loadBuf(name)
  if (!buf) { fallback(t); return }
  const end = Math.min(to, buf.duration); const len = Math.max(0.05, end - from)
  const s = ctx.createBufferSource(); s.buffer = buf
  const g = ctx.createGain()
  const fd = Math.min(fadeOut, len * 0.4)
  const N = 64; const curve = new Float32Array(N); for (let i = 0; i < N; i++) curve[i] = gain * (0.5 + 0.5 * Math.cos(Math.PI * (i / (N - 1))))
  if (fadeIn > 0) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + fadeIn) } else g.gain.setValueAtTime(gain, t)
  g.gain.setValueCurveAtTime(curve, t + len - fd, fd)
  s.connect(g); g.connect(master); s.start(t, from, len)
}
function playBuf(t, name, gain, fallback) {
  const buf = loadBuf(name)
  if (!buf) { fallback(t); return }
  const s = ctx.createBufferSource(); s.buffer = buf
  const g = ctx.createGain(); g.gain.value = gain
  // 終わりは必ず音量0までなだらかに消す(ぷつっと切れない)。最後の「短い方: 0.3秒 / 全体の4割」を、半周期のコサインで
  const dur = buf.duration; const fd = Math.min(0.3, dur * 0.4)
  const N = 64; const curve = new Float32Array(N); for (let i = 0; i < N; i++) curve[i] = gain * (0.5 + 0.5 * Math.cos(Math.PI * (i / (N - 1))))
  g.gain.setValueAtTime(gain, t); g.gain.setValueCurveAtTime(curve, t + dur - fd, fd)
  s.connect(g); g.connect(master); s.start(t)
}
// 参考動画(スマホの画面録画)は、音が映像より約0.36秒おくれている(召喚・被弾の3本で、光の始まりと音の始まりの差を測ると 0.33〜0.40秒)。
// 動画の音を使うときは、この差を引いて、光に合わせて鳴らす
const VIDEO_AUDIO_LAG = 0.36
// 録音を切り出した位置(動画の秒)から、光の始まりに合わせた遅れを出す。被弾: 爆発の始まりは動画の約0.06秒、召喚: 光の玉は約0.03秒
const HIT_DELAY = Math.max(0, 0.605 - VIDEO_AUDIO_LAG - 0.06)
const HIT_HEAVY_DELAY = Math.max(0, 0.570 - VIDEO_AUDIO_LAG - 0.06)
const SUMMON_GENERIC_DELAY = Math.max(0, 0.345 - VIDEO_AUDIO_LAG - 0.03)
let lastFin = 0
const FIN_LEAD = 0.30 // 前半の長さ0.44秒 − ドゥンの山までの0.14秒(録音は、山の約0.14秒前から始まる)
const MAGIC_DELAY = 0 // 録音は動画の0.36秒から(動画の音の遅れ約0.36秒と打ち消し合う)。山(約0.37秒)は、爆発(約0.28秒)のあと
const MAGIC_HEAVY_DELAY = 0 // 500以上の録音の山は約0.26秒(爆発は約0.21秒)
const SOUNDS = {
  swing: (t) => { noise(t, { dur: 0.16, vol: 0.22, f: 500, to: 3200, q: 0.8, a: 0.02 }); tone(t, { f: 300, to: 700, type: 'triangle', dur: 0.14, vol: 0.05 }) }, // 攻撃の宣言: ヒュッ
  hitSynth: (t, p = 1) => { tone(t, { f: 190, to: 55, dur: 0.14, vol: 0.5 * p }); noise(t, { dur: 0.07, vol: 0.32 * p, type: 'highpass', f: 1600, q: 0.7 }); noise(t, { dur: 0.1, vol: 0.2 * p, f: 700, q: 0.9 }) }, // 物理: ドスッ(録音が読めないときの合成)
  hit: (t, p = 1) => playBuf(t + HIT_DELAY, 'hit', 0.7 * p, (u) => SOUNDS.hitSynth(u, p)), // 物理: 参考動画「500ダメージ未満」の最初の命中音を、録音のまま切り出したもの(本体は削っていない)
  // 500以上の物理ダメージ(参考動画の音声: 500以上は、低音域(120Hz以下)が未満の約1.5〜2倍で、約0.3秒長く残る。高音側はほぼ同じ)。ふつうの「ドン」に、重い低音の響きを重ねる
  hitHeavySynth: (t, p = 1) => {
    SOUNDS.hitSynth(t, p)
    tone(t, { f: 72, to: 38, dur: 0.55, vol: 0.36 * p })
    tone(t + 0.02, { f: 50, to: 32, dur: 0.7, vol: 0.2 * p })
    noise(t, { dur: 0.4, vol: 0.12 * p, type: 'lowpass', f: 240, q: 0.7 })
  },
  hitHeavy: (t, p = 1) => playBuf(t + HIT_HEAVY_DELAY, 'hit_heavy', 0.7 * p, (u) => SOUNDS.hitHeavySynth(u, p)), // 参考動画「500ダメージ以上」の最初の命中音を録音のまま切り出したもの
  hitMagicSynth: (t, p = 1) => { tone(t, { f: 700, to: 1500, type: 'triangle', dur: 0.14, vol: 0.28 * p }); tone(t + 0.02, { f: 1760, to: 1100, dur: 0.22, vol: 0.16 * p }); noise(t, { dur: 0.12, vol: 0.12 * p, f: 3000, to: 900, q: 2 }) }, // 魔法: ビシュッ
  // 魔法: 参考動画「魔法500未満/以上」の音を、周波数の細かい形ごと写して再合成したもの(最初に混ざる別の音は外した)。録音の山が、画面の爆発(始まりから約0.2秒)に合う
  hitMagic: (t, p = 1) => playBuf(t + MAGIC_DELAY, 'magic_hit', 0.44 * p, (u) => SOUNDS.hitMagicSynth(u + 0.2, p)),
  hitMagicHeavy: (t, p = 1) => playBuf(t + MAGIC_HEAVY_DELAY, 'magic_hit_heavy', 0.7 * p, (u) => SOUNDS.hitMagicSynth(u + 0.2, p)),
  hitTrue: (t, p = 1) => { tone(t, { f: 1318, type: 'square', dur: 0.1, vol: 0.12 * p }); tone(t, { f: 880, dur: 0.3, vol: 0.22 * p }); tone(t, { f: 160, to: 70, dur: 0.12, vol: 0.35 * p }); noise(t, { dur: 0.08, vol: 0.2 * p, type: 'highpass', f: 2500 }) }, // 確定: キィン
  hitFinisherSynth: (t) => { tone(t, { f: 95, to: 32, dur: 0.6, vol: 0.7 }); tone(t, { f: 220, to: 70, type: 'sawtooth', dur: 0.35, vol: 0.18 }); noise(t, { dur: 0.45, vol: 0.4, type: 'lowpass', f: 4000, to: 150, q: 0.6 }); tone(t + 0.02, { f: 2200, to: 400, dur: 0.2, vol: 0.12 }) }, // 必殺: ドォン
  // 必殺の音: 参考動画(12/21 必殺.mp4)の0.38〜0.98秒を録音のまま使う(最初の高い音は別の音なので外した)。録音の始まりから、ドゥンの山までは約0.16秒。
  // 球と鎌の前半(finisher、0.44秒)の途中から鳴らし始め、ドゥンが後半の白い閃光(ダメージの始まり)に重なるようにする。
  finisherCharge: (t) => { lastFin = (ctx && ctx.currentTime) || 0; playBuf(t + FIN_LEAD, 'finisher', 0.45, (u) => SOUNDS.hitFinisherSynth(u + 0.14)) },
  hitFinisher: (t) => { if (lastFin && ctx && ctx.currentTime - lastFin < 1.2) return; SOUNDS.hitFinisherSynth(t) }, // 前半(finisher)の出来事が来ていないときだけ、ここで鳴らす
  crit: (t) => { tone(t, { f: 2400, to: 1200, type: 'square', dur: 0.08, vol: 0.12 }); noise(t, { dur: 0.05, vol: 0.25, type: 'highpass', f: 4000 }) }, // クリティカルの上乗せ
  block: (t) => { tone(t, { f: 1480, dur: 0.35, vol: 0.2 }); tone(t, { f: 2230, dur: 0.25, vol: 0.12 }); tone(t, { f: 3100, dur: 0.15, vol: 0.06 }); noise(t, { dur: 0.05, vol: 0.2, type: 'highpass', f: 3000 }) }, // バリア: カキーン
  heal: (t) => arp(t, [523, 659, 784, 1047], 0.075, { dur: 0.3, vol: 0.13 }), // 回復: ポロロン
  // 強化(場のフォロワーのステータスが上がる): 参考動画(12/24 02:31、緑の縦線と白い輪が回る強化)を、0.04秒ごとに帯域別に測って作った。
  // 1つ目のふくらみ(0.04〜0.5秒、ピークは0.16秒): 低〜中音(約300・500Hz)が立ち上がり、約750・775Hz(22Hzずれて「うなる」)が重なる。 2つ目のふくらみ(0.56〜0.85秒、ピークは0.6秒): 約300・320・410Hz。
  // 終わり際(0.7〜1.0秒)に、約1.08→1.25kHzの小さな光る音が、ゆっくり上へ。高音(3kHz以上)は、ごく小さいきらめき。背景の音楽が混ざっているため、形だけを写した合成音(聞き比べて直す前提)
  buff: (t) => playBuf(t, 'buff', 0.45, (u) => SOUNDS.buffSynth(u)), // 動画(02:31)の2つ目から流れる「しゅん」と上がる音が本体(最初の音は別の音なので使わない)。背景の音楽を引いた録音(public/sfx/buff.mp3)。読み込めないときは合成音
  buffSynth: (t) => {
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedNoise(t, [[0, 0.001], [0.12, 0.05], [0.28, 0.035], [0.5, 0.0005]], { type: 'bandpass', f: 560, to: 900, q: 0.8, pink: true }) // 風のようなふくらみ
      shapedTone(t + 0.02, [[0, 0.0005], [0.12, 0.07], [0.28, 0.04], [0.5, 0.0005]], { f: 301 })
      shapedTone(t + 0.02, [[0, 0.0005], [0.14, 0.03], [0.3, 0.025], [0.5, 0.0005]], { f: 753 }) // 753と775で、うなりが出る
      shapedTone(t + 0.02, [[0, 0.0005], [0.14, 0.03], [0.3, 0.025], [0.5, 0.0005]], { f: 775 })
      shapedNoise(t + 0.54, [[0, 0.001], [0.06, 0.04], [0.3, 0.02], [0.45, 0.0005]], { type: 'bandpass', f: 450, to: 800, q: 0.8, pink: true })
      for (const f of [301, 322, 409]) shapedTone(t + 0.54, [[0, 0.0005], [0.05, 0.05], [0.3, 0.025], [0.5, 0.0005]], { f })
      shapedTone(t + 0.68, [[0, 0.0005], [0.1, 0.02], [0.36, 0.0005]], { f: 1080, to: 1250 }) // 終わり際の、上へ向かう光る音
      shapedNoise(t + 0.1, [[0, 0.001], [0.1, 0.014], [0.6, 0.008], [0.9, 0.0005]], { type: 'highpass', f: 4000, q: 0.5, pink: true }) // 小さなきらめき
    } finally { out = null }
  },
  debuff: (t) => { tone(t, { f: 600, to: 220, type: 'triangle', dur: 0.28, vol: 0.18 }) },
  keyword: (t) => { tone(t, { f: 988, dur: 0.12, vol: 0.14 }); tone(t + 0.07, { f: 1319, dur: 0.16, vol: 0.1 }) }, // 能力付与: ピロン
  // 召喚「ドォーン」: 参考動画(召喚の演出。0〜0.31秒の「しゅん」は外から来る光の音なので使わない)の0.32〜0.96秒を分析して作った(背景の音楽を引いた)。
  // 動画の音は、広い帯域の雑音(0〜2kHzが中心)の上に、約210Hzを中心とした音程のある響き(65・129・258・345Hz)が0.42〜0.86秒まで続く。表(sfxdata.js)は、低・中・高の3帯域の滑らかな音量。合成音を書き出して動画と比べ、音量を合わせてある
  // 画面の召喚では、円盤ができて輪が広がり始める0.13秒ごろに、動画の0.335秒(一撃)が来るように鳴らす
  // 汎用の召喚音: 参考動画「召喚汎用」の0.345〜0.82秒を、背景を引いて録音のまま切り出し、後ろへ本人の音から作った余韻を足したもの(本体は削っていない)。
  // 動画では、光の演出が始まって約0.31秒後(中心に青緑の点が出るころ)に鳴り出すので、そのとおりに遅らせる。以前の音は summonClassic として残してある
  summon: (t) => (SUMMON_STYLE === 'generic' ? SOUNDS.summonGeneric(t) : SOUNDS.summonClassic(t)),
  summonGeneric: (t) => playBuf(t + SUMMON_GENERIC_DELAY, 'summon_generic', 0.5, (u) => SOUNDS.summonClassic(u - SUMMON_GENERIC_DELAY)),
  summonClassic: (t) => playBuf(t + 0.095, 'summon', 0.5, (u) => SOUNDS.summonSynth(u - 0.095)), // 録音は動画の0.18秒から始まる(それより前の「しゅん」は別の音なので外した)。ドォーンの立ち上がり(動画の0.2秒)が、合成と同じ +0.115秒になるようにずらす
  summonSynth: (t0) => { boom(t0 + 0.115, SUMMON_ENV) },
  // ---- 召喚音の試聴用(設定 → ルール → エフェクト一覧の「効果音の試聴」。どれが動画に近いかを選んで、採用する) ----
  summonB: (t0) => { // つながる: 雑音がふくらんで、そのままドォーンへ(無音の立ち上がりを作らない)
    noise(t0, { dur: 0.24, vol: 0.09, type: 'lowpass', f: 2600, to: 1400, q: 0.5, a: 0.2 })
    boom(t0 + 0.115, SUMMON_ENV)
  },
  summonC: (t0) => { // 登場感: 音程のある響きを強め、余韻(リバーブ)と小さなきらめきを足す
    const t = t0 + 0.115
    boom(t, { ...SUMMON_ENV, tone: SUMMON_ENV.tone * 2.2, g: SUMMON_ENV.g.map((r, k) => r.map((v) => v * (k === 0 ? 0.6 : 0.55))) })
    arp(t + 0.04, [1319, 1760, 2093], 0.05, { dur: 0.5, vol: 0.035 })
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 210; o.type = 'sine'; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
    o.connect(g); g.connect(reverb()); o.start(t); o.stop(t + 0.95)
  },
  summonD: (t0) => { // 低い太鼓: 低い一発 + 短い風(音程のある響きは入れない)
    const t = t0 + 0.13
    shapedTone(t, [[0, 0.0001], [0.012, 0.3], [0.12, 0.18], [0.35, 0.05], [0.5, 0.0001]], { f: 120, to: 52 })
    noise(t, { dur: 0.3, vol: 0.08, type: 'lowpass', f: 1800, to: 400, q: 0.6, a: 0.01 })
  },
  // 「進化可能」(盤面に金の輪と光の筋が出る演出, 1.35秒)。輪が開く0〜0.25秒に「ふわっ」と立ち上がり、横の光の筋(0.2秒〜)で「シャーン」と高い響きが伸び、ゆっくり消える。参考音なし(動画に音声が無い)ため、画面の動きに合わせた設計(未試聴)
  evolveReady: (t) => {
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedTone(t, [[0, 0.0001], [0.06, 0.16], [0.25, 0.12], [0.7, 0.05], [1.2, 0.0001]], { f: 392, to: 523 }) // 輪が開く低めの芯
      shapedTone(t + 0.02, [[0, 0.0001], [0.08, 0.1], [0.3, 0.09], [0.8, 0.035], [1.25, 0.0001]], { f: 784, to: 1047 }) // 澄んだ響き(1オクターブ上)
      shapedNoise(t, [[0, 0.005], [0.12, 0.09], [0.3, 0.07], [0.7, 0.03], [1.1, 0.002]], { type: 'bandpass', f: 1400, to: 4200, q: 0.8, pink: true }) // ふわっと広がる風
      shapedNoise(t + 0.18, [[0, 0.003], [0.08, 0.07], [0.4, 0.05], [0.9, 0.012], [1.1, 0.001]], { type: 'highpass', f: 6000, q: 0.6, pink: true }) // 光の筋のきらめき
      arp(t + 0.12, [1568, 2093, 2637], 0.07, { dur: 0.5, vol: 0.05 }) // 小さなきらきら
    } finally { out = null }
  },
  // 進化「しゅわあーん」: 参考動画の0.8〜1.6秒(背景の音楽を引いて分析)から作った。0秒の最初の音は、別の音の余韻なので使わない。
  // ① 0〜0.05秒 低い「ドッ」(60〜100Hz)② 0.02〜0.35秒 「しゅわ」= 全帯域の風のような音。高い成分(4〜10kHz)が0.15秒にかけて強まり、そのあと先に消える ③ 0.1〜0.8秒 「あーん」= 約1.7kHzの澄んだ響きが、少し上がって落ち着き、ゆっくり消える(重心が4kHz → 1.8kHzへ下がる) ④ 0.2秒に低い「ボン」(80Hz)
  // 画面の進化(約1.05秒)に合わせて、時間を EVO_S 倍にして鳴らす
  evolveFull: (t) => playBuf(t, 'evolve', 0.5, (u) => { SOUNDS.evolve(u + 0.7) }), // 進化の音ぜんぶ(シュッ→低いフィン→しゅわあーん)。録音は動画の0秒から2.56秒まで
  evolve: (t) => {
    const S = EVO_S; const P = (pts) => pts.map(([a, v]) => [a * S, v])
    // 乾いた音(dry)と、余韻(リバーブ)に送る音を、同じ部品から鳴らす。参考動画はぷつっと切れず、雑音の余韻が長く残るため
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedTone(t, P([[0, 0.01], [0.015, 0.07], [0.07, 0.03], [0.14, 0.01]]), { f: 95, to: 55 }) // ① ドッ
      shapedTone(t + 0.19 * S, P([[0, 0.01], [0.02, 0.055], [0.12, 0.025], [0.3, 0.005]]), { f: 85, to: 60 }) // ④ ボン
      shapedNoise(t, P([[0, 0.005], [0.04, 0.1], [0.1, 0.22], [0.17, 0.16], [0.3, 0.075], [0.5, 0.03], [0.75, 0.01], [0.95, 0.002]]), { type: 'bandpass', f: 1500, to: 5200, q: 0.5, pink: true }) // ② しゅわ(明るくなっていく風。ゆっくり消える)
      shapedNoise(t + 0.02 * S, P([[0, 0.005], [0.1, 0.07], [0.22, 0.17], [0.3, 0.01]]), { type: 'bandpass', f: 900, to: 7200, q: 1.1, pink: true }) // ②の上へ駆け上がる「しゅっ」(参考動画の1.0〜1.1秒の上昇)
      shapedNoise(t, P([[0, 0.005], [0.1, 0.03], [0.3, 0.025], [0.6, 0.018], [0.9, 0.002]]), { type: 'lowpass', f: 1100, q: 0.5, pink: true }) // ②の下の厚み(動画は、低〜中音のふくらみが0.6秒ごろまで残る)
      shapedNoise(t + 0.08 * S, P([[0, 0.005], [0.06, 0.15], [0.2, 0.09], [0.4, 0.03], [0.6, 0.008], [0.75, 0.002]]), { type: 'highpass', f: 6500, q: 0.6, pink: true }) // ②の高いきらめき
      // ③ あーん: 純音の線にならないよう、ゆらぎを持たせた3本を、雑音の中に埋めるように重ねる
      const ring = (det, vol, lfo) => {
        const T = t + 0.08 * S; const pts = P([[0, 0.002], [0.12, vol], [0.25, vol * 0.75], [0.45, vol * 0.3], [0.65, vol * 0.08], [0.85, 0.002]])
        const o = ctx.createOscillator(); o.type = 'sine'
        o.frequency.setValueAtTime(1640 + det, T); o.frequency.linearRampToValueAtTime(1720 + det, T + 1.05 * S)
        const l = ctx.createOscillator(); const lg = ctx.createGain(); l.frequency.value = lfo; lg.gain.value = 9 // 細かい音程のゆれ(ビブラート)
        l.connect(lg); lg.connect(o.frequency)
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, T)
        for (const [at, v] of pts) g.gain.linearRampToValueAtTime(Math.max(0.0001, v), T + at)
        o.connect(g); g.connect(out); o.start(T); l.start(T); o.stop(T + 1.08 * S); l.stop(T + 1.08 * S)
      }
      ring(0, 0.04, 5.2); ring(3.5, 0.03, 6.7); ring(-6, 0.018, 4.1)
      shapedTone(t + 0.1 * S, P([[0, 0.002], [0.15, 0.012], [0.4, 0.008], [0.8, 0.002]]), { f: 3400, to: 3440 }) // 響きの倍音
    } finally { out = null }
  },
  destroy: (t) => { noise(t, { dur: 0.55, vol: 0.38, type: 'lowpass', f: 2400, to: 160, q: 0.7 }); tone(t, { f: 130, to: 38, dur: 0.5, vol: 0.5 }); noise(t + 0.12, { dur: 0.25, vol: 0.14, type: 'highpass', f: 2000 }) }, // 破壊: ガラガラッ
  vanish: (t) => playBuf(t, 'vanish', 0.4, (u) => SOUNDS.vanishSynth(u)), // 全ユニット共通の消滅の音。参考動画(162050)の0.40〜0.99秒(召喚の音は0.40秒まで、証拠の増加は約1.0秒から)を、背景の音楽を引いて切り出し、短い余韻を足した録音
  vanishSynth: (t) => { tone(t, { f: 2000, to: 180, type: 'sawtooth', dur: 0.4, vol: 0.1 }); noise(t, { dur: 0.45, vol: 0.18, f: 2800, to: 500, q: 3 }); arp(t + 0.12, [2093, 1568, 1175], 0.07, { dur: 0.25, vol: 0.07 }) }, // 消滅: ビリビリ・スゥッ // 録音が読み込めないときの消滅の音
  countdown: (t) => playBuf(t, 'countdown', 0.4, (u) => SOUNDS.countdownSynth(u)), // 参考動画「カウントダウン2」の0.41〜0.90秒(最初の0.4秒はアクトの音なので使わない)。背景の音楽を引いて、余韻をつけた録音
  countdownSynth: (t) => { tone(t, { f: 880, dur: 0.06, vol: 0.14 }); tone(t + 0.09, { f: 660, dur: 0.1, vol: 0.12 }) }, // 録音が読み込めないときの、カウントダウン: チッ・コッ
  swap: (t) => { tone(t, { f: 480, to: 900, type: 'triangle', dur: 0.14, vol: 0.14 }); tone(t + 0.14, { f: 900, to: 480, type: 'triangle', dur: 0.16, vol: 0.14 }); noise(t, { dur: 0.3, vol: 0.08, f: 1500, q: 1 }) },
  // アミュレットの召喚: 参考動画(12/19 162050)の0.03〜0.45秒を、帯域ごとの音量の時間変化(7帯域)に合わせて作った(差は、おおむね±5dB)。
  // ガラスの玉がふくらんで、金の粒がきらめく音。低〜中音(150〜1500Hz)が土台で、0.1〜0.2秒に高音がいったん引き、0.25〜0.45秒に明るくふくらむ(2回の山)。
  // 1.1〜1.7kHzに、ガラスのような響きの線がある。0.47秒からは消滅の音が始まるので、ここでは0.55秒でなめらかに消す(消滅の音とは分ける)
  // アミュレットの召喚(参考動画 12/19 222424_1 の音だけを素材に作り直した。映像は触っていない)。動画の0.05〜1.1秒の、7つの帯域の音量を0.05秒ごとにそのまま追わせた(平均差3dB)。
  // 低〜中音(150〜1500Hz)が0.3〜0.4秒でふくらみ、約1秒かけて、つながったまま消える。高音は弱く、0.55秒以降に落ちる。
  summonAmulet: (t) => playBuf(t + 0.2, 'amulet_summon', 0.4, (u) => SOUNDS.summonAmuletSynth(u - 0.2)), // 録音は動画の0.26秒から始まる(それより前の別の音は外した。ふくらむ音の立ち上がりは動画の0.27秒)
  summonAmuletSynth: (t) => {
    const bus = ctx.createGain(); bus.gain.value = 0.55; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedNoise(t, [[0.0, 0.002], [0.05, 0.1161], [0.1, 0.1041], [0.15, 0.0556], [0.2, 0.0219], [0.25, 0.0611], [0.3, 0.4281], [0.35, 0.1737], [0.4, 0.119], [0.45, 0.1158], [0.5, 0.1729], [0.55, 0.0651], [0.6, 0.0632], [0.65, 0.0519], [0.7, 0.0499], [0.75, 0.0122], [0.8, 0.0442], [0.85, 0.0224], [0.9, 0.0203], [0.95, 0.013], [1.0, 0.002]], { type: 'lowpass', f: 150, q: 0.6, pink: true })
      shapedNoise(t, [[0.0, 0.002], [0.05, 0.219], [0.1, 0.0947], [0.15, 0.0581], [0.2, 0.1267], [0.25, 0.3191], [0.3, 0.3057], [0.35, 0.1633], [0.4, 0.1029], [0.45, 0.0678], [0.5, 0.0752], [0.55, 0.047], [0.6, 0.0699], [0.65, 0.0623], [0.7, 0.0518], [0.75, 0.0496], [0.8, 0.051], [0.85, 0.0255], [0.9, 0.0134], [0.95, 0.0129], [1.0, 0.002]], { type: 'bandpass', f: 270, q: 0.7, pink: true })
      shapedNoise(t, [[0.0, 0.002], [0.05, 0.2025], [0.1, 0.1441], [0.15, 0.1176], [0.2, 0.1242], [0.25, 0.131], [0.3, 0.1648], [0.35, 0.2431], [0.4, 0.2584], [0.45, 0.2791], [0.5, 0.178], [0.55, 0.1777], [0.6, 0.1263], [0.65, 0.0862], [0.7, 0.0623], [0.75, 0.0331], [0.8, 0.0382], [0.85, 0.021], [0.9, 0.031], [0.95, 0.0186], [1.0, 0.002]], { type: 'bandpass', f: 870, q: 0.7, pink: true })
      shapedNoise(t, [[0.0, 0.002], [0.05, 0.0954], [0.1, 0.0492], [0.15, 0.0164], [0.2, 0.019], [0.25, 0.0401], [0.3, 0.1526], [0.35, 0.0847], [0.4, 0.053], [0.45, 0.0422], [0.5, 0.0297], [0.55, 0.0308], [0.6, 0.0588], [0.65, 0.0534], [0.7, 0.0271], [0.75, 0.0404], [0.8, 0.0148], [0.85, 0.0175], [0.9, 0.0046], [0.95, 0.006], [1.0, 0.002]], { type: 'bandpass', f: 1950, q: 1.2, pink: true })
      shapedNoise(t, [[0.0, 0.002], [0.05, 0.1116], [0.1, 0.0566], [0.15, 0.0474], [0.2, 0.0361], [0.25, 0.0432], [0.3, 0.036], [0.35, 0.0275], [0.4, 0.0288], [0.45, 0.0461], [0.5, 0.0324], [0.55, 0.0277], [0.6, 0.0208], [0.65, 0.0225], [0.7, 0.0217], [0.75, 0.0111], [0.8, 0.008], [0.85, 0.0063], [0.9, 0.0051], [0.95, 0.0018], [1.0, 0.002]], { type: 'bandpass', f: 3500, q: 0.8, pink: true })
      shapedNoise(t, [[0.0, 0.002], [0.05, 0.074], [0.1, 0.0454], [0.15, 0.0338], [0.2, 0.0381], [0.25, 0.0271], [0.3, 0.0222], [0.35, 0.0255], [0.4, 0.022], [0.45, 0.0206], [0.5, 0.0122], [0.55, 0.0168], [0.6, 0.018], [0.65, 0.0154], [0.7, 0.0076], [0.75, 0.0061], [0.8, 0.0068], [0.85, 0.007], [0.9, 0.0061], [0.95, 0.0033], [1.0, 0.002]], { type: 'bandpass', f: 6700, q: 0.8, pink: true })
      shapedNoise(t, [[0.0, 0.002], [0.05, 0.049], [0.1, 0.0411], [0.15, 0.0375], [0.2, 0.0277], [0.25, 0.0267], [0.3, 0.031], [0.35, 0.0307], [0.4, 0.0191], [0.45, 0.0117], [0.5, 0.0054], [0.55, 0.003], [0.6, 0.0057], [0.65, 0.0045], [0.7, 0.0024], [0.75, 0.0028], [0.8, 0.0024], [0.85, 0.0013], [0.9, 0.001], [0.95, 0.0009], [1.0, 0.002]], { type: 'highpass', f: 9000, q: 0.5, pink: true })
    } finally { out = null }
  },
  // 【証拠】アミュレットの破壊(参考動画 12/19 222628_1)。動画の0.26秒に、全帯域がいっせいに立ち上がる衝撃(約40msで+20dB)。
  // 低音(20〜150Hz)は約0.6秒、強いまま残って0.9秒で消える。中音は0.8秒までかけて下がり、高音は0.3秒でほぼ消える。9k以上に0.36秒ごろ、ガラスの破片のようなきらめきの山がある。
  evidenceBreak: (t) => playBuf(t, 'evidence_break', 0.45, (u) => SOUNDS.evidenceBreakSynth(u)),
  evidenceBreakSynth: (t) => {
    const bus = ctx.createGain(); bus.gain.value = 0.75; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedNoise(t, [[0, 0.002], [0.025, 0.26], [0.16, 0.24], [0.4, 0.2], [0.62, 0.12], [0.9, 0.003]], { type: 'lowpass', f: 140, q: 0.6, pink: true }) // 土台(低音のうなり)
      shapedTone(t, [[0, 0.002], [0.03, 0.2], [0.3, 0.12], [0.8, 0.003]], { f: 70, to: 46 }) // 衝撃の沈み込み
      shapedNoise(t, [[0, 0.002], [0.025, 0.17], [0.12, 0.11], [0.35, 0.04], [0.65, 0.016], [0.9, 0.002]], { type: 'bandpass', f: 600, q: 0.5, pink: true }) // 中音
      shapedNoise(t, [[0, 0.002], [0.025, 0.12], [0.1, 0.08], [0.26, 0.03], [0.5, 0.012], [0.75, 0.002]], { type: 'bandpass', f: 2800, q: 0.5, pink: true }) // 割れる音
      shapedNoise(t, [[0, 0.002], [0.025, 0.07], [0.09, 0.045], [0.2, 0.04], [0.3, 0.05], [0.4, 0.014], [0.6, 0.002]], { type: 'highpass', f: 8500, q: 0.5, pink: true }) // ガラスのきらめき
      // パリン(ガラスが割れる音)。動画の6kHz以上を細かく見ると、①衝撃の直後に、鋭く立ち上がる広い高音の割れ(約90ms)、
      // ②0.09〜0.18秒に、9.9k・11k・12.5k・13k・15.8kの短い響きが次々に鳴り(各40〜90msで消える)、③そのあと0.24・0.34・0.38・0.54秒に、11k〜12.7kの小さな響きが散らばっていた。
      shapedNoise(t, [[0, 0.002], [0.003, 0.08], [0.03, 0.045], [0.09, 0.01], [0.14, 0.002]], { type: 'highpass', f: 4500, q: 0.6, pink: false }) // 割れる瞬間
      for (const [d, f, v, len] of [[0.09, 9900, 0.03, 0.09], [0.1, 11000, 0.036, 0.08], [0.12, 12500, 0.03, 0.07], [0.14, 13000, 0.026, 0.07], [0.18, 15800, 0.016, 0.05], [0.24, 11000, 0.024, 0.07], [0.34, 12700, 0.02, 0.06], [0.38, 11900, 0.016, 0.06], [0.54, 12000, 0.012, 0.05]]) {
        shapedTone(t + d, [[0, 0.0005], [0.002, v * 0.45], [len * 0.4, v * 0.15], [len, 0.0005]], { f, to: f })
        shapedNoise(t + d, [[0, 0.0005], [0.002, v * 1.6], [0.012, 0.001]], { type: 'highpass', f: 6000, q: 0.5, pink: false }) // 小さな「チッ」
      }
    } finally { out = null }
  },
  // アミュレットの【アクト】(参考動画12/19 222628。「ピコン」がアクト音。0.38〜0.56秒の縦スジ=「ピラっ」は別の音なので入れない)。
  // 動画の0.10秒に一瞬の広帯域の立ち上がり(「ピ」)。1.16kHzの澄んだ音が約0.7秒のこり、2.4k・5.9k・8.7k・12.4kの高い線が0.35秒ほどで消える。低音は0.45秒まで。
  act: (t) => playBuf(t, 'act', 0.3, (u) => SOUNDS.actSynth(u)),
  crestSet: (t) => playBuf(t, 'crest_set', 0.5, () => {}), // クレストを置いたとき(参考動画の音のうち、高い音のほう。録音が間に合わなければ、鳴らさない)
  actSynth: (t) => {
    const bus = ctx.createGain(); bus.gain.value = 1.9; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedNoise(t, [[0, 0.003], [0.02, 0.1], [0.07, 0.075], [0.16, 0.04], [0.3, 0.012], [0.42, 0.002]], { type: 'bandpass', f: 2600, q: 0.4, pink: true }) // 立ち上がり(ピ)
      shapedNoise(t, [[0, 0.003], [0.025, 0.05], [0.12, 0.034], [0.25, 0.016], [0.4, 0.002]], { type: 'lowpass', f: 450, q: 0.6, pink: true }) // 低音
      shapedNoise(t, [[0, 0.002], [0.02, 0.028], [0.08, 0.02], [0.2, 0.006], [0.32, 0.001]], { type: 'highpass', f: 7500, q: 0.5, pink: true }) // きらめき
      // 動画を10msごとに測り直したところ、1.16kHzは「長く伸びる音」ではなく、約20msの短い音(ピ)が 0.04・0.14・0.26秒 の3回(0.14秒ごと、ほぼ同じ強さ)鳴っていた。
      // そのあいだは、中〜高音が薄く残る。短い音は、サイン波+同じ高さの細い雑音で、角を丸めて電子音っぽさを抑える。
      for (const [d, v] of [[0.04, 1], [0.14, 0.8], [0.26, 0.7]]) {
        shapedTone(t + d, [[0, 0.001], [0.004, 0.048 * v], [0.022, 0.012 * v], [0.07, 0.003 * v], [0.14, 0.001]], { f: 1163, to: 1163 })
        shapedNoise(t + d, [[0, 0.001], [0.004, 0.12 * v], [0.03, 0.048 * v], [0.1, 0.004 * v], [0.16, 0.001]], { type: 'bandpass', f: 1163, q: 30, pink: true })
      }
      for (const [f, v, len, q] of [[2412, 0.04, 0.3, 12], [5900, 0.05, 0.22, 20], [8700, 0.04, 0.2, 20], [12400, 0.04, 0.16, 20]]) {
        shapedNoise(t, [[0, 0.002], [0.014, v], [len * 0.4, v * 0.45], [len, 0.002]], { type: 'bandpass', f, q, pink: true })
      }
    } finally { out = null }
  },
  // アミュレットが1つに集まる(参考動画12/19 162050 の1.03〜1.8秒。消滅の青い輪が終わった直後、紫の光の柱が集まってふくらむところ)。
  // 動画の帯域別の音量に合わせて作った。低音(20〜150Hz)が約0.4秒続き、中〜高音は0.3秒ごろまで強く、そのあと約0.75秒かけて消える。
  // 途中(+0.27 / +0.47 / +0.6秒)に、上へ駆け上がる短いキラキラが3回ある
  merge: (t) => {
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedNoise(t, [[0, 0.005], [0.05, 0.09], [0.12, 0.095], [0.28, 0.065], [0.45, 0.04], [0.6, 0.02], [0.78, 0.002]], { type: 'lowpass', f: 1600, q: 0.6, pink: true }) // 本体
      shapedNoise(t, [[0, 0.005], [0.04, 0.11], [0.2, 0.1], [0.4, 0.07], [0.6, 0.035], [0.8, 0.002]], { type: 'lowpass', f: 150, q: 0.6, pink: true }) // 低音
      shapedNoise(t, [[0, 0.005], [0.04, 0.06], [0.15, 0.05], [0.3, 0.035], [0.5, 0.025], [0.7, 0.008], [0.85, 0.002]], { type: 'bandpass', f: 4000, q: 0.8, pink: true }) // 光の明るさ
      shapedNoise(t, [[0, 0.005], [0.05, 0.035], [0.3, 0.035], [0.55, 0.026], [0.75, 0.002]], { type: 'highpass', f: 9000, q: 0.5, pink: true }) // 高いきらめき(動画は最後まで残る)
      for (const [d, f0, f1, len, v] of [[0.27, 3200, 4700, 0.12, 0.02], [0.47, 2600, 3300, 0.1, 0.016], [0.6, 3400, 3750, 0.09, 0.012]]) { // 上へ駆け上がるキラキラ
        shapedTone(t + d, [[0, 0.002], [len * 0.3, v], [len, 0.002]], { f: f0, to: f1 })
      }
    } finally { out = null }
  },
  // 証拠の数が増える(減る)瞬間(同 1.03秒の白い閃光): 全帯域がいきなり明るくなり(2.5〜5kHzが最大)、低い「ドッ」が一緒に立ち上がって、約0.3秒で収まる。
  // 数が減るときは、最後のキラキラが下へ向かう
  evidence: (t, amount) => {
    const up = !(amount < 0)
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedNoise(t, [[0, 0.005], [0.012, 0.11], [0.08, 0.08], [0.2, 0.03], [0.3, 0.003]], { type: 'bandpass', f: 3800, q: 0.7, pink: true }) // 閃光の芯
      shapedNoise(t, [[0, 0.005], [0.012, 0.06], [0.12, 0.035], [0.25, 0.004]], { type: 'highpass', f: 7000, q: 0.6, pink: true }) // 高いきらめき
      shapedNoise(t, [[0, 0.005], [0.02, 0.15], [0.15, 0.1], [0.3, 0.003]], { type: 'lowpass', f: 150, q: 0.6, pink: true }) // 低音
      shapedTone(t, [[0, 0.002], [0.015, 0.12], [0.12, 0.05], [0.3, 0.002]], { f: 100, to: 62 }) // 「ドッ」
      shapedTone(t + 0.04, [[0, 0.002], [0.04, 0.028], [0.28, 0.002]], up ? { f: 1320, to: 1760 } : { f: 1760, to: 990 }) // 数が変わる小さな音
    } finally { out = null }
  },
  // MP最大値が増えたとき(エクストラMPではない): 「コーン」。参考動画(12/24 10:50、MPブーストだけを録ったもの)の帯域別の音量を、0.025秒ごとに測って作った。
  // 約0.1秒前から、約3.9kHzと0.8kHzが小さく立ち上がり(ため)→ 打音: 約280Hzと550Hzが最初に鳴り、約0.07秒あとに1.37kHzが最大になる → そのあと 約280・656・796・1367Hz が、録音の終わり(約0.45秒ぶん)まで落ちずに伸びる(動画はそこで切れている。続きは、前の動画の1367Hzが約0.5秒で消えていたことから、約1.2秒で消えるとした)。
  // 背景の音楽が混ざっているので、音の形(高さ・順番・長さ)だけを写した合成音。聞き比べて直す前提
  mpMaxUp: (t) => playBuf(t, 'mp_max', 0.45, (u) => SOUNDS.mpMaxUpSynth(u)), // 動画の音そのものを、背景の音楽を引いてきれいにし、余韻をつけた録音(public/sfx/mp_max.mp3)。読み込めないときは合成音
  mpMaxUpSynth: (t) => {
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedTone(t, [[0, 0.0005], [0.08, 0.012], [0.11, 0.0005]], { f: 3940 }) // 打つ前の、小さな立ち上がり
      const h = t + 0.1 // 打音
      for (const [f, v, d, len] of [[279, 0.1, 0, 1.2], [549, 0.04, 0, 0.5], [656, 0.05, 0.08, 1.15], [796, 0.05, 0.05, 1.0], [1367, 0.085, 0.07, 1.2]]) {
        shapedTone(h + d, [[0, 0.0005], [0.006, v], [len * 0.3, v * 0.6], [len, 0.0005]], { f, to: f * 0.999 })
      }
      shapedNoise(h, [[0, 0.001], [0.005, 0.05], [0.04, 0.015], [0.15, 0.0005]], { type: 'bandpass', f: 3900, q: 1, pink: true }) // 叩いた瞬間の「コッ」
      shapedTone(h, [[0, 0.0005], [0.01, 0.06], [0.2, 0.015], [0.4, 0.0005]], { f: 110, to: 80 }) // 薄い低音
    } finally { out = null }
  },
  // 覚醒(MP最大値が7以上になった瞬間): 参考動画(12/24 10:48、覚醒だけを録ったもの)の最初の「きゅきーん」を測って作った。
  // 動画の0.42秒に高音が立ち上がる(約2.8〜3.0kHzから約3.1kHzへ上がる「きゅ」)→ 5.86kHzのきらめきが2回(+0.03・+0.15秒)→ 約3.83kHz(と2.78・3.0kHz)が約0.5秒伸びて消える「きーん」。低音は薄く、動画のものは背景の音楽が主。
  // 背景の音楽が混ざるので、音の形(高さ・順番・長さ)だけを写し、音は合成。聞き比べて直す前提
  awaken: (t) => playBuf(t, 'awaken', 0.45, (u) => SOUNDS.awakenSynth(u)), // 同(public/sfx/awaken.mp3)。読み込めないときは合成音
  awakenSynth: (t) => {
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedTone(t, [[0, 0.0005], [0.012, 0.07], [0.06, 0.05], [0.14, 0.0005]], { f: 2450, to: 3150 }) // 「きゅ」(上へ跳ね上がる)
      shapedNoise(t, [[0, 0.001], [0.01, 0.06], [0.06, 0.03], [0.2, 0.0005]], { type: 'bandpass', f: 3000, q: 1.2, pink: true }) // 立ち上がりの息
      for (const d of [0.03, 0.15]) shapedTone(t + d, [[0, 0.0005], [0.004, 0.045], [0.07, 0.015], [0.16, 0.0005]], { f: 5857 }) // きらめき
      for (const [f, v, d, len] of [[3832, 0.075, 0.1, 0.62], [3789, 0.05, 0.1, 0.56], [2777, 0.05, 0.05, 0.45], [2993, 0.04, 0.05, 0.4], [2239, 0.02, 0.2, 0.35]]) { // 「きーん」(わずかにずれた音が重なって、ゆらぐ)
        shapedTone(t + d, [[0, 0.0005], [0.025, v], [len * 0.35, v * 0.65], [len, 0.0005]], { f, to: f * 0.998 })
      }
      shapedNoise(t, [[0, 0.001], [0.05, 0.03], [0.3, 0.018], [0.6, 0.0005]], { type: 'highpass', f: 6500, q: 0.5, pink: true }) // 高い空気感
      shapedTone(t, [[0, 0.0005], [0.03, 0.05], [0.25, 0.02], [0.5, 0.0005]], { f: 110, to: 82 }) // 薄い低音
    } finally { out = null }
  },
  extraMp: (t) => { shapedTone(t, [[0, 0.0005], [0.004, 0.06], [0.05, 0.02], [0.16, 0.0005]], { f: 880, to: 1175 }); shapedTone(t + 0.05, [[0, 0.0005], [0.004, 0.04], [0.12, 0.0005]], { f: 1760 }) }, // エクストラMPのボタン: 小さな「ピッ」(MP最大値の「コーン」は、mpMaxUp)
  spell: (t) => { noise(t, { dur: 0.32, vol: 0.12, f: 1200, to: 6000, q: 2, a: 0.04 }); tone(t, { f: 523, to: 1568, type: 'triangle', dur: 0.32, vol: 0.18 }); arp(t + 0.16, [1568, 2093, 2637], 0.06, { dur: 0.35, vol: 0.1 }) }, // スペル発動: シャララーン
  ability: (t) => { tone(t, { f: 740, dur: 0.07, vol: 0.06 }) }, // 能力の表示: ごく小さなポッ
  // 緑旗が光る音(参考動画「緑旗発動時」の最初の音だけ。そのあとの大きな音は攻撃なので使わない)。
  // 動画の0.40〜0.67秒: 中低域(120〜1200Hz)の柔らかい雑音が0.05秒で立ち上がり、0.3秒弱ふくらんで消える。重心は約1.5〜2.5kHz、音程成分は約215・624・818Hz。低域(120〜400Hz)が終わり際(約0.63秒)にいちばん強く、高域(3.5kHz〜)はほぼ無い。画面では旗が光り出してから、約0.1〜0.2秒あとに鳴る(未試聴・数値から設計)
  flagGlow: (t) => playBuf(t, 'flag_glow', 0.25, (u) => SOUNDS.flagGlowSynth(u)), // 動画の音そのものを、背景の音楽を引いてきれいにし、余韻をつけた録音(public/sfx/flag_glow.mp3)。読み込めないときは合成音
  flagGlowSynth: (t) => {
    const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(master); bus.connect(reverbBus())
    out = bus
    try {
      shapedNoise(t, [[0, 0.003], [0.06, 0.05], [0.14, 0.06], [0.24, 0.085], [0.28, 0.045], [0.33, 0.003]], { type: 'bandpass', f: 520, to: 780, q: 0.6, pink: true }) // 中域の「ふわっ」
      shapedNoise(t, [[0, 0.002], [0.08, 0.035], [0.2, 0.05], [0.24, 0.075], [0.3, 0.004]], { type: 'lowpass', f: 380, q: 0.5, pink: true }) // 低域(終わり際に強まる)
      shapedNoise(t + 0.1, [[0, 0.002], [0.1, 0.022], [0.17, 0.02], [0.23, 0.002]], { type: 'bandpass', f: 2000, q: 0.7, pink: true }) // 光のきらめき(1.2〜3.5kHz)
      shapedTone(t, [[0, 0.0001], [0.07, 0.03], [0.22, 0.022], [0.32, 0.0001]], { f: 215 })
      shapedTone(t + 0.04, [[0, 0.0001], [0.07, 0.018], [0.2, 0.012], [0.3, 0.0001]], { f: 624, to: 640 })
      shapedTone(t + 0.04, [[0, 0.0001], [0.07, 0.015], [0.2, 0.01], [0.3, 0.0001]], { f: 818, to: 830 })
    } finally { out = null }
  },
  // オーディンの消滅の演出の音(試作。全部その場で合成。OdinFx.jsx と同じ時間割(動画と同じ順): 0.3〜1.25秒 馬が走る(蹄) / 1.1〜1.4 槍が落ちる / 1.4 爆発 / 1.9〜2.4 光の柱が降りる / 2.4 着弾)。終わりは必ず音量0へ
  // 動画(運命の黄昏_オーディン)の音そのもの(動画の0.40〜3.25秒。この動画は背景の音楽が入っていない)の録音(public/sfx/odin.mp3)。馬の蹄・いななき → 槍の風切り → 爆発 → 光の柱まで。動画の「消滅」の音(3.2秒〜)は切ってあり、着弾の瞬間(2.4秒)に、ふつうの消滅の音(vanish)を重ねる。読み込めないときは、下の合成音(odinSynth)
  odin: (t) => playBuf(t, 'odin', 0.45, (u) => SOUNDS.odinSynth(u)),
  // 2つに分けて、鳴らす場所を変える: A(0〜2.05秒: 蹄・いななき・槍が刺さる・爆発)はオーディン本体の位置、B(1.95秒〜: 光の柱(電気)が落ちる)は選ばれた相手の位置
  odinA: (t) => playBufPart(t, 'odin', 0.45, 0, 1.4, 0, (u) => SOUNDS.odinSynth(u), 0.12), // 蹄(0〜1.4秒): 左下から右上へ駆ける
  odinA2: (t) => playBufPart(t, 'odin', 0.45, 1.3, 2.05, 0.06, () => {}), // いななき・槍が刺さる・爆発(1.3〜2.05秒): オーディン本体の位置
  odinB: (t) => playBufPart(t, 'odin', 0.45, 1.95, 2.85, 0.03, () => {}),
  // 録音が間に合わないときの代わり。動画の音の帯域ごとの音量の時間変化を写した雑音 + 蹄・風切り・爆発(odinSynth.js)。音量は、録音(0.45)と同じになるよう測って合わせてある
  odinSynth: (t) => buildOdinSynth(ctx, master, noiseBuf, t, 0.31),
  turn: (t) => { tone(t, { f: 440, dur: 0.08, vol: 0.07 }); tone(t + 0.06, { f: 660, dur: 0.1, vol: 0.06 }) },
  win: (t) => arp(t, [523, 659, 784, 1047, 1319], 0.11, { dur: 0.5, vol: 0.18, type: 'triangle' }),
  lose: (t) => arp(t, [392, 349, 311, 262], 0.2, { dur: 0.6, vol: 0.16, type: 'triangle' }),
}

// ---- 立体音響(HRTF) ----
// 位置 pos = { x, y, z, from?: {x,y,z}, travel?: 秒 } は、聞き手(盤面の手前の中央、画面の奥=盤面の向こうを向いている)からのメートル。x: 右が+、z: 奥が-。
// from があれば、音は from から pos へ travel 秒かけて動く(攻撃の風切りなど)。HRTF(頭の形による聞こえ方の違い)で、ヘッドホンなら、音の方向・高さ・奥行きが分かる。
// 遠い音は、音量が下がり(距離の減衰)、高い音がなまる(空気の吸収)。響き(部屋の残響)は、位置を付けず、部屋全体から。
function makeSpatial(pos, t) {
  const input = ctx.createGain(); input.gain.value = 1.35 // HRTF と距離で下がる分の補正(位置を付けない音と同じくらいの大きさに)
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5 // 空気の吸収は、ごく軽く(強いと籠って聞こえる)
  const hs = ctx.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 3500; hs.gain.value = 5 // HRTFで削れる高音を戻す
  const pn = ctx.createPanner()
  pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = 1.6; pn.maxDistance = 30; pn.rolloffFactor = 0.55
  pn.coneInnerAngle = 360
  const dist = (p) => Math.hypot(p.x, p.y, p.z)
  const setP = (p, at) => { pn.positionX.setValueAtTime(p.x, at); pn.positionY.setValueAtTime(p.y, at); pn.positionZ.setValueAtTime(p.z, at) }
  const p0 = pos.from || pos
  setP(p0, t)
  lp.frequency.setValueAtTime(Math.max(14000, 21000 - dist(p0) * 800), t)
  if (pos.from) {
    const t0 = t + (pos.lead || 0), t1 = t0 + (pos.travel || 0.25) // lead: 動き出すまで、出発点にとどまる秒数
    if (t0 > t) { setP(p0, t0); lp.frequency.setValueAtTime(Math.max(14000, 21000 - dist(p0) * 800), t0) }
    pn.positionX.linearRampToValueAtTime(pos.x, t1); pn.positionY.linearRampToValueAtTime(pos.y, t1); pn.positionZ.linearRampToValueAtTime(pos.z, t1)
    lp.frequency.linearRampToValueAtTime(Math.max(14000, 21000 - dist(pos) * 800), t1)
  }
  input.connect(hs); hs.connect(lp); lp.connect(pn); pn.connect(realMaster)
  return input
}
// 画面の中の位置(px)を、聞き手からの位置(m)にする。画面の上(相手側)ほど奥、左右は画面のとおり
export function screenToWorld(cx, cy, W = window.innerWidth, H = window.innerHeight) {
  // 聞き手は盤面の手前中央。画面の左右 = 左右(端で約±72°)、上(相手側)ほど遠く・高く、下(自分側)ほど近く・低く
  const nx = Math.max(-1, Math.min(1, (cx / W - 0.5) * 2)), ny = Math.max(0, Math.min(1, cy / H))
  const az = nx * 72 * Math.PI / 180, el = (0.5 - ny) * 34 * Math.PI / 180, r = 1.3 + (1 - ny) * 5.2
  return { x: r * Math.sin(az) * Math.cos(el), y: r * Math.sin(el), z: -r * Math.cos(az) * Math.cos(el) }
}
export function sfx(name, delay = 0, arg, pos) {
  const c = config()
  if (!c.on || c.vol <= 0) return
  const fn = SOUNDS[name]; if (!fn || !ensure()) return
  try {
    realMaster.gain.value = c.vol
    const t = ctx.currentTime + 0.005 + delay
    if (pos && c.spatial && typeof ctx.createPanner === 'function') {
      const saved = master
      try { master = makeSpatial(pos, t); spatialActive = true; fn(t, arg) } finally { master = saved; spatialActive = false }
    } else fn(t, arg)
  } catch { /* 音が出せなくても、ゲームは続ける */ }
}

// 再生の1つのまとまり(同時に流れる出来事)に合う音を鳴らす。同じ音は1回にまとめ、攻撃が複数なら少しずらして重ねる(最大4つ)
// 【物理】ダメージが、この値(500)以上のとき、演出(画面の揺れ・大きい閃光)と音(低音が重くなる)が少し変わる。参考動画「500ダメージ未満/以上」
export const HEAVY_DAMAGE = 500
export const isHeavyMagic = (e) => e.type === 'damage' && !e.noNum && e.means !== '必殺' && e.dmgType === 'magic' && e.amount >= HEAVY_DAMAGE
export const isHeavyHit = (e) => e.type === 'damage' && !e.noNum && e.means !== '必殺' && e.dmgType !== 'finisher' && (e.dmgType || 'physical') === 'physical' && e.amount >= HEAVY_DAMAGE
// 出来事の音を、画面の位置に置く(立体音響)。ユニットの中心、なければチーム側(A=手前・B=奥)
const posOfUid = (uid) => {
  if (!uid || typeof document === 'undefined') return undefined
  try {
    const el = document.querySelector(`[data-uid="${uid}"], [data-crest="${uid}"]`)
    if (!el) return undefined
    const r = el.getBoundingClientRect()
    if (!(r.width > 0)) return undefined
    return screenToWorld(r.left + r.width / 2, r.top + r.height / 2)
  } catch { return undefined }
}
const posOfTeam = (team) => (typeof window === 'undefined' ? undefined : screenToWorld(window.innerWidth / 2, window.innerHeight * (team === 'A' ? 0.82 : 0.18)))
const posOfEv = (e) => posOfUid(e.target) || posOfUid(e.uid) || posOfUid(e.owner) || (e.team ? posOfTeam(e.team) : undefined)
export function sfxForEvents(grp) {
  if (!grp || !grp.length) return
  const dmg = grp.filter((e) => e.type === 'damage' && (!e.noNum || e.means !== '必殺')) // 必殺で破壊される相手へのスキルのダメージ(数字は出さない)も、ふつうの攻撃音は鳴らす。必殺ぶんの音は、必殺の前半の出来事で鳴る
  const seen = new Set()
  const once = (k, d = 0, a, pos) => { if (!seen.has(k)) { seen.add(k); sfx(k, d, a, pos) } }
  dmg.slice(0, 4).forEach((e, i) => {
    const d = i * 0.05; const p = 1 - i * 0.12
    const hp = posOfUid(e.target)
    if (e.means === '必殺' || e.dmgType === 'finisher') { sfx('hitFinisher', d, undefined, hp); return }
    sfx(e.dmgType === 'magic' ? (isHeavyMagic(e) ? 'hitMagicHeavy' : 'hitMagic') : e.dmgType === 'true' ? 'hitTrue' : isHeavyHit(e) ? 'hitHeavy' : 'hit', d, p, hp)
    if (e.crit && i === 0) sfx('crit', d + 0.02, undefined, hp)
  })
  for (const e of grp) {
    switch (e.type) {
      case 'attack': { const f = posOfUid(e.src), t = posOfUid(e.target); once('swing', 0, undefined, t ? (f ? { ...t, from: f, travel: 0.28 } : t) : undefined); break }
      case 'block': once('block', 0, undefined, posOfEv(e)); break
      case 'heal': once('heal', 0, undefined, posOfEv(e)); break
      case 'buff': once(/-\d/.test(e.text || '') ? 'debuff' : 'buff', 0, undefined, posOfEv(e)); break
      case 'keyword': once('keyword', 0, undefined, posOfEv(e)); break
      case 'summon': once(e.amulet ? 'summonAmulet' : 'summon', 0, undefined, posOfEv(e)); break
      case 'evolve': once('evolveFull', 0, undefined, posOfEv(e)); break // 参考動画では、進化の音(しゅわあーん)は閃光の約0.7秒あと(鎖のころ)から鳴る
      case 'evolveReady': once('evolveReady'); break
      case 'mpMax': once('mpMaxUp', 0, undefined, posOfEv(e)); break
      case 'crest': once('crestSet', 0, undefined, posOfEv(e)); break
      case 'evidence': once('evidence', 0, e.amount); break
      case 'act': once('act', 0, undefined, posOfEv(e)); break
      case 'finisher': once('finisherCharge', 0, undefined, posOfUid(e.src) || posOfEv(e)); break // 必殺の前半(球と鎌)。音は、ここで録音を丸ごと鳴らす
      case 'destroy': e.evid ? once('evidenceBreak', 0.1, undefined, posOfEv(e)) : once('destroy', dmg.length ? 0.08 : 0, undefined, posOfEv(e)); break // 【証拠】アミュレットの破壊は、動画(12/19 222628_1)の専用の音。映像より少しおくれて衝撃が来る
      case 'cutin': if (e.name === 'odin') { // 蹄は、画面の左下から右上まで駆けていく(0.3〜1.25秒)。音の位置も、左下 → 右上へ動かす。そのあとの、いななき・槍が刺さる音・爆発は、オーディン本体の位置で鳴らす
        const W = window.innerWidth, H = window.innerHeight
        once('odinA', 0, undefined, { ...screenToWorld(W * 0.95, H * 0.08), from: screenToWorld(W * 0.05, H * 0.95), lead: 0.3, travel: 0.95 })
        once('odinA2', 1.3, undefined, posOfUid(e.src) || screenToWorld(W * 0.5, H * 0.5))
      } break
      case 'vanish': if (e.fx === 'odin') once('odinB', 0, undefined, posOfEv(e)); once('vanish', e.fx === 'odin' ? 0.42 : 0, undefined, posOfEv(e)); break // オーディン: 雷(録音のB)と雷のあとの消滅の音は、選ばれた相手の位置 // オーディン: 雷のあと(ODIN_HIT_MS)に、ふつうの消滅の音
      case 'countdown': once('countdown', 0, undefined, posOfEv(e)); break
      case 'swap': once('swap', 0, undefined, posOfEv(e)); break
      case 'merge': if (e.kind === 'evidence') once('evidence', 0.56); else once('merge'); break // 証拠: 古いものの消滅(vanishの音)と同時に始まり、約0.56秒で数が増える閃光(動画の1.0秒)。玉が飛ぶ演出がないので「集まる」音は鳴らさない
      case 'ability': if (e.kind === 'スペル') once('spell'); else if (e.flag) once('flagGlow', 0.2); else once('ability'); break // 緑旗が光るとき(flag)は、旗の光の音
      case 'turn': once('turn'); break
      default: break
    }
  }
}
export const sfxResult = (win) => sfx(win ? 'win' : 'lose')
