// Feel - 設定(この端末のブラウザに保存する)。対戦まわりのオン・オフ。演出と CPU の待ち時間は 700ms 固定(速さの設定は廃止)。
const KEY = 'feel.settings.v1'
export const CPU_DELAY_MS = 700 // 再生の速さ・CPUの待ち時間は固定(11/28 設定を廃止)
const DEFAULTS = { fitField: true, autoEnd: true, overlap: true, sound: true, spatial: true, volume: 0.6, bgmVolume: 0.5, board3d: true, boardAngle: 50, cardLean: 90, layoutMode: 'auto', boardAlign: 'left' } // overlap: 軽い演出(回復・強化・カウントダウンなど)は、前の演出が終わる前に次を流す(試験)。autoEnd: ユニットの行動手段がひとつも無いとき、自動でターンを終了する。fitField: 操作パネルで盤面が隠れるとき、盤面を自動で縮める(スマホ)

export function loadSettings(storage = globalThis.localStorage) {
  try {
    const s = JSON.parse(storage.getItem(KEY) || 'null')
    return { fitField: typeof s?.fitField === 'boolean' ? s.fitField : DEFAULTS.fitField, autoEnd: typeof s?.autoEnd === 'boolean' ? s.autoEnd : DEFAULTS.autoEnd, overlap: typeof s?.overlap === 'boolean' ? s.overlap : DEFAULTS.overlap, sound: typeof s?.sound === 'boolean' ? s.sound : DEFAULTS.sound, spatial: typeof s?.spatial === 'boolean' ? s.spatial : DEFAULTS.spatial, volume: typeof s?.volume === 'number' ? s.volume : DEFAULTS.volume, bgmVolume: typeof s?.bgmVolume === 'number' ? s.bgmVolume : DEFAULTS.bgmVolume, board3d: typeof s?.board3d === 'boolean' ? s.board3d : DEFAULTS.board3d, boardAngle: typeof s?.boardAngle === 'number' ? Math.max(30, Math.min(89, s.boardAngle)) : DEFAULTS.boardAngle, cardLean: typeof s?.cardLean === 'number' ? Math.max(10, Math.min(90, s.cardLean)) : DEFAULTS.cardLean, layoutMode: ['auto', 'phone', 'pc'].includes(s?.layoutMode) ? s.layoutMode : DEFAULTS.layoutMode, boardAlign: ['left', 'center', 'right'].includes(s?.boardAlign) ? s.boardAlign : DEFAULTS.boardAlign }
  } catch {
    return { ...DEFAULTS }
  }
}
export function saveSettings(settings, storage = globalThis.localStorage) {
  try { storage.setItem(KEY, JSON.stringify(settings)); try { globalThis.dispatchEvent?.(new Event('feel-settings')) } catch {} return true } catch { return false }
}
export const cpuDelayOf = () => CPU_DELAY_MS
