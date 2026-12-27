// Feel - BGM。場面(scene)ごとに曲を決める。
//   'home'   対戦以外の、すべての画面 … public/bgm/home.mp3 を1曲ぐるぐる(くり返し。最初と最後の無音は切ってある)。bgmBase('home') で、ずっと流す。
//   'battle' 対戦(ステージ)            … public/bgm/battle_runecraft.mp3 の1曲だけをくり返す。対戦の画面が bgmPlay('battle')、出るとき bgmStop('battle')。出ると、ホームの曲に戻る。
// 場面が変わるときは、いまの曲を短く小さくしてから、次の曲を大きくしていく。
// 大きさ: 設定の「音量」のチェックがオフなら無音。オンなら「BGM」のスライダー(0〜1)× BGM_BASE。
// 曲は長いので <audio> でストリーミングする(全部をメモリに読み込まない)。タブが隠れたら止め、戻ったら続きから流す。
import { loadSettings } from './settings.js'

const SCENES = { home: ['/bgm/home.mp3'], battle: ['/bgm/battle_runecraft.mp3'] }
const BGM_BASE = 0.5 // スライダーが100のときの <audio> の音量。曲(battle_runecraft.mp3 は、平均 -21.6dB に整えてある)が、効果音(RMS 約 -26dB)より、うるさくならない大きさにしてある
const FADE_MS = 400

let audio = null
let scene = null // いま流したい場面(null=止める)
let idx = 0
let fadeRaf = 0
let token = 0

function targetVolume() {
  try {
    const s = loadSettings()
    if (s.sound === false) return 0
    const v = Math.max(0, Math.min(1, typeof s.bgmVolume === 'number' ? s.bgmVolume : 0.5))
    return v * v * BGM_BASE // 耳に合わせて、小さいほうを細かく変えられるように2乗にする(スライダーの50は、100の4分の1の音量)
  } catch { return 0.25 * BGM_BASE }
}

function ensure() {
  if (audio || typeof Audio === 'undefined') return audio
  audio = new Audio()
  audio.preload = 'auto'
  audio.addEventListener('ended', () => {
    if (!scene) return
    const list = SCENES[scene]; idx = (idx + 1) % list.length; audio.src = list[idx]; audio.play().catch(() => {})
  })
  return audio
}

function fadeTo(v, ms, done) {
  if (!audio) return
  cancelAnimationFrame(fadeRaf)
  const from = audio.volume, t0 = performance.now()
  const step = (now) => {
    const k = ms <= 0 ? 1 : Math.min(1, (now - t0) / ms)
    try { audio.volume = Math.max(0, Math.min(1, from + (v - from) * k)) } catch { /* 古いブラウザ */ }
    if (k < 1) fadeRaf = requestAnimationFrame(step); else if (done) done()
  }
  fadeRaf = requestAnimationFrame(step)
}

function loadScene(sc) {
  const a = audio; idx = 0
  a.src = SCENES[sc][0]; a.volume = 0
  a.play().then(() => { if (scene === sc) fadeTo(targetVolume(), FADE_MS) }).catch(() => { /* 自動再生が止められた。次にタップしたときに、もう一度ためす */ })
}

// 曲の決め方: 上に重ねる場面(overlay=対戦)があればそれ、なければ土台の場面(base=ホームの曲。対戦以外の画面ではずっと流す)。どちらも無ければ止める。
let base = null
let overlay = null
let cur = null // いま <audio> に入っている場面

function apply() {
  const want = overlay || base
  scene = want
  const my = ++token
  const a = ensure()
  if (!want) { if (!a) return; fadeTo(0, FADE_MS, () => { if (token === my && !scene && audio) audio.pause() }); return }
  if (!a) return
  if (cur === want && !a.paused) { fadeTo(targetVolume(), 150); return }
  if (a.paused || !a.src) { cur = want; loadScene(want); return }
  // 別の場面の曲が流れている → 小さくしてから、切り替える
  fadeTo(0, 250, () => { if (token === my && scene === want) { cur = want; loadScene(want) } })
}

// 土台の場面(ホーム)。対戦以外の画面にいる間、ずっと流す
export function bgmBase(sc) { base = sc && SCENES[sc] ? sc : null; apply() }
// 上に重ねる場面(対戦)。出ると、土台の場面に戻る
export function bgmPlay(sc) { if (!SCENES[sc]) return; overlay = sc; apply() }
export function bgmStop(sc) { if (sc && overlay !== sc) return; overlay = null; apply() }

// 設定を変えたとき(音量のチェック・BGMのスライダー)に、すぐ反映する
export function bgmRefresh() {
  if (!audio || !scene) return
  if (audio.paused) { audio.play().catch(() => {}) }
  fadeTo(targetVolume(), 120)
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!audio || !scene) return
    if (document.hidden) audio.pause(); else audio.play().then(() => fadeTo(targetVolume(), 300)).catch(() => {})
  })
  // 自動再生が止められていたら、最初のタップ・キーで始める
  const kick = () => { if (scene && audio && audio.paused && !document.hidden) { if (!audio.src) { loadScene(scene) } else { audio.volume = 0; audio.play().then(() => fadeTo(targetVolume(), FADE_MS)).catch(() => {}) } } }
  document.addEventListener('pointerdown', kick, { passive: true })
  document.addEventListener('keydown', kick, { passive: true })
}
