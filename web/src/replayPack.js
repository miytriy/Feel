// Feel - リプレイの中身の圧縮・展開と、再生用の「にせの通信」(画面側)
// 保存する形: gzip → base64 の文字列(使えない端末では、そのままの JSON)
import { replayStates } from './battle/replay.js'

const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s) }
const fromB64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0))
const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer())

// rec = { init, seed, actions, winner?, reason? } → { data, enc }
export async function packReplay(rec) {
  const json = JSON.stringify(rec)
  if (typeof CompressionStream === 'undefined') return { data: json, enc: 'json' }
  return { data: toB64(await pipe(new TextEncoder().encode(json), new CompressionStream('gzip'))), enc: 'gz' }
}
export async function unpackReplay(data, enc) {
  if (enc === 'json') return JSON.parse(data)
  return JSON.parse(new TextDecoder().decode(await pipe(fromB64(data), new DecompressionStream('gzip'))))
}

// 再生用の、にせの対戦サーバー: 対人戦の画面(BattleScreen の online)に、記録した盤面を1手ずつ届ける。行動は受け付けない
// 戻り値: { client, init, ok } / ok が false なら、途中までしか再現できなかった(エンジンが変わった等)
export function replayClient(rec) {
  const { states, ok } = replayStates(rec)
  const last = states[states.length - 1]
  const handlers = new Set()
  const client = {
    on(fn) {
      handlers.add(fn)
      setTimeout(() => {
        states.slice(1, -1).forEach((state, i) => fn({ type: 'update', seq: i + 1, state, left: null }))
        const winner = last.winner || rec.winner || 'draw'
        fn({ type: 'end', winner, reason: last.winner ? 'battle' : rec.reason || 'surrender', state: last, seq: states.length })
      }, 0)
      return () => handlers.delete(fn)
    },
    action() {}, surrender() {}, leave() {}, close() {},
  }
  return { client, init: states[0], ok, total: states.length - 1 }
}
