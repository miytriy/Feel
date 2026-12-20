// Feel - 対戦のBGM。対戦の画面に入ると流れ、出ると止まる。曲は 1曲目→2曲目 の順にくり返す(public/bgm/battle1.mp3, battle2.mp3)。
// 大きさ: 設定の「音量」のチェックがオフなら無音。オンなら「BGM」のスライダー(0〜1)× BGM_BASE。
// 曲は長いので <audio> でストリーミングする(全部をメモリに読み込まない)。タブが隠れたら止め、戻ったら続きから流す。
import { loadSettings } from './settings.js'

const TRACKS = ['/bgm/battle1.mp3', '/bgm/battle2.mp3']
const BGM_BASE = 0.4 // スライダーが100のときの <audio> の音量。曲の音量が効果音よりかなり大きい(RMS 0.22 対 0.05)ので、下げておく
const FADE_MS = 400

let audio = null
let idx = 0
let wanted = false
let fadeRaf = 0
let fadeFrom = 0

function targetVolume() {
  try {
    const s = loadSettings()
    if (s.sound === false) return 0
    return Math.max(0, Math.min(1, typeof s.bgmVolume === 'number' ? s.bgmVolume : 0.5)) * BGM_BASE
  } catch { return 0.5 * BGM_BASE }
}

function ensure() {
  if (audio || typeof Audio === 'undefined') return audio
  audio = new Audio(TRACKS[idx])
  audio.preload = 'auto'
  audio.addEventListener('ended', () => { idx = (idx + 1) % TRACKS.length; audio.src = TRACKS[idx]; if (wanted) audio.play().catch(() => {}) })
  return audio
}

function fadeTo(v, ms, done) {
  if (!audio) return
  cancelAnimationFrame(fadeRaf)
  const from = audio.volume, t0 = performance.now()
  fadeFrom = from
  const step = (now) => {
    const k = ms <= 0 ? 1 : Math.min(1, (now - t0) / ms)
    try { audio.volume = Math.max(0, Math.min(1, from + (v - from) * k)) } catch { /* 古いブラウザ */ }
    if (k < 1) fadeRaf = requestAnimationFrame(step); else if (done) done()
  }
  fadeRaf = requestAnimationFrame(step)
}

export function bgmStart() {
  wanted = true
  const a = ensure(); if (!a) return
  if (!a.paused) { fadeTo(targetVolume(), 150); return }
  a.volume = 0
  a.play().then(() => { if (wanted) fadeTo(targetVolume(), FADE_MS) }).catch(() => { /* 自動再生が止められた。次にタップしたときに、もう一度ためす */ })
}

export function bgmStop() {
  wanted = false
  if (!audio) return
  fadeTo(0, FADE_MS, () => { if (!wanted && audio) audio.pause() })
}

// 設定を変えたとき(音量のチェック・BGMのスライダー)に、すぐ反映する
export function bgmRefresh() {
  if (!audio || !wanted) return
  if (audio.paused) { audio.play().catch(() => {}) }
  fadeTo(targetVolume(), 120)
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!audio || !wanted) return
    if (document.hidden) audio.pause(); else audio.play().then(() => fadeTo(targetVolume(), 300)).catch(() => {})
  })
  // 自動再生が止められていたら、最初のタップで始める
  const kick = () => { if (wanted && audio && audio.paused && !document.hidden) { audio.volume = 0; audio.play().then(() => fadeTo(targetVolume(), FADE_MS)).catch(() => {}) } }
  document.addEventListener('pointerdown', kick, { passive: true })
  document.addEventListener('keydown', kick, { passive: true })
}
