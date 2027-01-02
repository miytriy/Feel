// 演出の再発チェック: 「1つの出来事 = 1回の演出」が守られているかを、本物の BattleScreen を動かして調べる。
//   使い方: node web/tools/fxcheck/check.mjs        (早い版: 決まった2場面 + 全キャラのうち一部)
//           node web/tools/fxcheck/check.mjs --all  (全キャラを3体ずつ。数分かかる。演出の仕組みを触ったあとは、こちらを流す)   (web で npm install 済みであること。ブラウザは playwright)
//   環境変数: FX_PLAYWRIGHT=playwright の読み込み先(既定 'playwright') / FX_STUB_FIREBASE, FX_REACT_DIR (vite.config.mjs 参照) / FX_OUT=出力先
// 調べること(すべての場面で):
//   C. 【全般】演出(data-testid が fx- で始まる)が出たとき、その出来事に関係ないユニット(target/src/uid のどれでもない)に出ていないか(=要らん演出が流れる)
//      と、1つのまとまりの中で、同じユニットに同じ演出が、関係する出来事の数より多く出ていないか(=同じ演出が流れ直す)。召喚・攻撃・回復・強化・カウントダウンなど、種類は問わない
//   D. 【位置】3Dのカードの画面での位置と、DOM のカード(演出の土台)の中心が、大きくずれていないか(WebGL は swiftshader)
// 場面ごとに特に数えるもの:
//   A. 召喚(summon)の出来事の数 = 召喚の演出(feel-sg)が始まった回数(1体につき1回。右の召喚物だけ流し直される、が起きていないか)
//   B. 数字つきのダメージの出来事の数 = ダメージの数字が出た回数(全体攻撃の最後の1体だけ、途中で消えて流れ直す、が起きていないか)
// 注意: 元の不具合は、この環境では再現できなかった。再現できていない不具合は、このチェックでも見つからない。演出の表示・消し方・残す仕組み(LINGER_MS / sessRef / summonSeenRef / lingerRef)を触ったら、必ず流すこと。
import { execSync } from 'node:child_process'
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const out = process.env.FX_OUT || '/tmp/fxcheck_dist'
execSync(`npx vite build -c ${path.join(here, 'vite.config.mjs')}`, { cwd: path.join(here, '../..'), stdio: 'inherit', env: { ...process.env, FX_OUT: out } })
const { chromium } = await import(process.env.FX_PLAYWRIGHT || 'playwright')
const MIME = { '.webp': 'image/webp', '.js': 'text/javascript', '.html': 'text/html', '.mp3': 'audio/mpeg', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css' }
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(out, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r) }).listen(0)
await new Promise((r) => srv.on('listening', r))
const port = srv.address().port
const b = await chromium.launch()
const ALL = process.argv.includes('--all')
const WAIT = Number(process.env.FX_WAIT_MS || 22000)

async function run(label, query) {
  const p = await b.newPage({ viewport: { width: 430, height: 900 } })
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript(() => {
    const st = (window.__st = { log: [], summons: 0, dmg: 0, floats: 0, sg: new Map(), cur: null, pend: { s: 0, d: 0 }, groups: 0, viol: [], per: new Map() })
    let last = ''
    window.__feelGroup = (i, evs) => {
      const k = i + '|' + evs.map((x) => `${x.type}:${x.target || ''}<${x.src || ''}=${x.amount ?? ''}`).join(' ')
      if (k === last) return; last = k; if (i < 0) return
      st.groups++
      const n = new Map() // ユニットごとに、この出来事のまとまりの中で、そのユニットに関係する出来事がいくつあるか
      for (const x of evs) for (const u of new Set([x.target, x.src, x.uid].filter(Boolean))) n.set(u, (n.get(u) || 0) + 1)
      st.snap = { f: st.floats, sg: [...st.sg].map(([k, v]) => [k, v.length]) }
      st.cur = { i, n, types: evs.map((x) => x.type).join(','), cnt: new Map() }
      st.summons += st.pend.s; st.dmg += st.pend.d; st.pend = { s: 0, d: 0 } // 数えるのは、1つ前までのまとまり(いまのまとまりは、まだ演出が出ている途中かもしれない)
      for (const x of evs) { if (x.type === 'summon') st.pend.s++; if (x.type === 'damage' && x.amount > 0 && !x.noNum) st.pend.d++ }
    }
    const seen = new WeakSet()
    new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach((nd) => { if (nd.nodeType !== 1) return
      for (const el of [nd, ...nd.querySelectorAll('*')]) { if (seen.has(el)) continue; seen.add(el)
        const tid = el.getAttribute('data-testid') || ''
        if (tid.startsWith('fx-') && !/idle|probe|^fx-av-|^fx-barrier$/.test(tid) && st.cur) { // C. 全般
          const uid = el.closest('[data-uid]')?.getAttribute('data-uid')
          if (uid) { const c = st.cur; const allow = c.n.get(uid) || 0; const key = uid + '|' + tid; const k2 = (c.cnt.get(key) || 0) + 1; c.cnt.set(key, k2)
            if (!allow) st.viol.push(`関係ないユニット: ${tid} → ${uid} (出来事 #${c.i}: ${c.types})`)
            else if (k2 > allow) st.viol.push(`同じ演出が多い: ${tid} → ${uid} ×${k2} / 出来事${allow}つ (#${c.i}: ${c.types})`) } }
        const an = getComputedStyle(el).animationName
        if (tid === 'fx-summon-generic' || tid === 'fx-amulet-summon') { const uid = el.closest('[data-uid]')?.dataset.uid || '?' // 召喚の演出の根。ユニット1体につき、何回始まったか
          const arr = st.sg.get(uid) || []; arr.push(performance.now()); st.sg.set(uid, arr) }
        if (/feel-float/.test(an) && /^\d/.test(el.textContent || '')) st.floats++ } }) }).observe(document, { childList: true, subtree: true })
  })
  await p.goto(`http://localhost:${port}/?${query}&flat=1`); await p.waitForTimeout(1500)
  const start = p.getByRole('button', { name: '対戦開始' }); if (await start.count()) await start.first().click()
  const auto = p.getByRole('button', { name: 'オート' }); if (await auto.count()) await auto.first().click() // 自分の番も自動で進める
  await p.waitForTimeout(WAIT)
  const st = await p.evaluate(() => ({ summons: window.__st.summons, dmg: window.__st.dmg, floats: window.__st.snap ? window.__st.snap.f : 0, groups: window.__st.groups, viol: window.__st.viol, sg: window.__st.snap ? window.__st.snap.sg : [] })) // 演出の数は、最後のまとまりが始まった時点のもの(出来事の数と、同じ範囲にそろえる)
  await p.close()
  const sgTotal = st.sg.reduce((a, [, n]) => a + n, 0); const dup = st.sg.filter(([, n]) => n > 1)
  const probs = []
  if (sgTotal !== st.summons || dup.length) probs.push(`召喚の出来事 ${st.summons} / 召喚の演出 ${sgTotal}${dup.length ? ' (2回以上: ' + dup.map(([k, n]) => k + '×' + n).join(',') + ')' : ''}`)
  if (st.floats !== st.dmg) probs.push(`ダメージの出来事 ${st.dmg} / 数字 ${st.floats}`)
  probs.push(...[...new Set(st.viol)].slice(0, 6))
  if (errs.length) probs.push('pageerror: ' + errs[0].slice(0, 120))
  console.log(`[${label}] 出来事のまとまり ${st.groups} / 召喚 ${st.summons} / ダメージ数字 ${st.dmg} → ${probs.length ? 'NG' : 'OK'}`)
  for (const x of probs) console.log('    ' + x)
  return probs.length ? 1 : 0
}

// 決まった場面(複数召喚・全体攻撃のあとに召喚物)
let bad = 0
for (const name of ['summon2', 'aoe_on_summons', 'odin']) bad += await run(name, `s=${name}`)
// 全キャラ: 3体ずつのチームで、ダミー3体と戦う
// D. 位置: 3Dのカードの画面での位置が、DOM のカード(演出が付く土台)の中心から、カードの大きさの半分以上ずれていないか(演出が3Dのカードからずれる不具合の検査)
async function align(mode = 'left') {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const p = await br.newPage({ viewport: { width: 1366, height: 650 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript((m) => { localStorage.setItem('feel.unlock.v1', '962255388d5b3db96433bbda6758179ad5e89a5f88e86b12c53d031c1d9fd736'); localStorage.setItem('feel.settings.v1', JSON.stringify({ boardAlign: m })) }, mode)
  await p.goto(`http://localhost:${port}/?s=team&ids=dragon_4_01,witch_2_02,royal_2_01&fxcheck=1`); await p.waitForTimeout(1500)
  const start = p.getByRole('button', { name: '対戦開始' }); if (await start.count()) await start.first().click()
  await p.waitForTimeout(4000)
  const r = await p.evaluate(() => { if (!window.__b3dCardScreen) return null
    return window.__b3dCardScreen().map((c) => { const el = document.querySelector(`[data-uid="${c.uid}"]`); if (!el) return null; const q = el.getBoundingClientRect(); return { uid: c.uid, dx: Math.round(c.x - (q.left + q.width / 2)), dy: Math.round(c.y - (q.top + q.height / 2)), lim: Math.round(Math.max(q.width, q.height) * 0.5) } }).filter(Boolean) })
  await br.close()
  if (!r) { console.log('[位置] 3D盤面が見つからない(スキップ)'); return 0 }
  const ng = r.filter((x) => Math.abs(x.dx) > x.lim || Math.abs(x.dy) > x.lim)
  console.log(`[位置 ${mode}] 3Dカード ${r.length}枚 → ${ng.length || errs.length ? 'NG' : 'OK'}`)
  for (const x of ng.slice(0, 6)) console.log(`    ${x.uid}: ずれ (${x.dx}, ${x.dy}) / 許容 ${x.lim}`)
  return ng.length || errs.length ? 1 : 0
}
// G. 揃え設定: 左/中央/右で、ユニットが5枠のなかで正しく寄るか(平らな盤面で、段ごとの寄りを測る。向かって左=自分の段は左、相手の段は右)
async function alignRows(mode, ids, scene = null) {
  const br = await chromium.launch()
  const p = await br.newPage({ viewport: { width: 1366, height: 650 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript((m) => { localStorage.setItem('feel.unlock.v1', '962255388d5b3db96433bbda6758179ad5e89a5f88e86b12c53d031c1d9fd736'); localStorage.setItem('feel.settings.v1', JSON.stringify({ boardAlign: m })) }, mode)
  await p.goto(`http://localhost:${port}/?${scene ? `s=${scene}` : `s=team&ids=${ids}`}&flat=1`); await p.waitForTimeout(1500)
  const start = p.getByRole('button', { name: '対戦開始' }); if (await start.count()) await start.first().click()
  await p.waitForTimeout(scene ? 9000 : 3000)
  const rows = await p.evaluate(() => [0, 1, 2, 3].map((i) => { const r = document.querySelector(`[data-row3d="${i}"]`); const g = r && r.querySelector('[data-row-grid]'); if (!g) return null; const gr = g.getBoundingClientRect(); const cs = [...g.querySelectorAll('[data-uid]')].map((c) => c.getBoundingClientRect()); if (!cs.length) return { i, n: 0 }; const L = Math.min(...cs.map((c) => c.left)), R = Math.max(...cs.map((c) => c.right)); const st = getComputedStyle(g); const cols = st.gridTemplateColumns.split(' ').map(parseFloat).filter((x) => x > 0); const span = cols.reduce((a, b) => a + b, 0) + (parseFloat(st.columnGap) || 0) * Math.max(0, cols.length - 1); return { i, n: cs.length, gL: gr.left, gR: gr.left + span, L, R, cell: cs[0].width } }))
  await br.close()
  const bad = []
  for (const r of rows) {
    if (!r || !r.n) continue
    const tol = 3
    const me = r.i >= 2 // 自分の段(下の2段)。相手の段は、左右が逆
    const want = mode === 'center' ? 'center' : (mode === 'left') === me ? 'left' : 'right'
    const okL = Math.abs(r.L - r.gL) < tol, okR = Math.abs(r.R - r.gR) < tol * 2 + (r.gR - r.gL) * 0.02
    const okC = Math.abs((r.L + r.R) / 2 - (r.gL + r.gR) / 2) < tol + 1
    const okR2 = Math.abs(r.R - r.gR) < tol + 1
    const ok = want === 'left' ? okL : want === 'right' ? okR2 : okC
    if (!ok) bad.push(`段${r.i}(${r.n}体, 期待:${want}) L=${Math.round(r.L - r.gL)} R=${Math.round(r.gR - r.R)}`)
  }
  console.log(`[揃え ${mode}${scene ? ' ' + scene : ''}] ${bad.length || errs.length ? 'NG' : 'OK'} ${bad.join(' / ')} (各段の体数 ${rows.map((r) => (r ? r.n ?? 0 : '-')).join(',')})`)
  return bad.length || errs.length ? 1 : 0
}
for (const m of ['left', 'center', 'right']) bad += await alignRows(m, 'dragon_4_01,witch_2_02,royal_2_01')
for (const m of ['left', 'center', 'right']) bad += await alignRows(m, '', 'summon2') // 召喚場(召喚物の段)にも効くか
// E. 開幕: 対戦の始まりの演出(BATTLE START)が、1回の対戦で1回だけ出て、時間が来たら消えているか
async function startFx() {
  const br = await chromium.launch()
  const p = await br.newPage({ viewport: { width: 1366, height: 650 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript(() => {
    localStorage.setItem('feel.unlock.v1', '962255388d5b3db96433bbda6758179ad5e89a5f88e86b12c53d031c1d9fd736')
    window.__bs = 0
    new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach((nd) => { if (nd.nodeType === 1 && (nd.getAttribute('data-testid') === 'battle-start-fx' || nd.querySelector('[data-testid="battle-start-fx"]'))) window.__bs++ }) }).observe(document, { childList: true, subtree: true })
  })
  await p.goto(`http://localhost:${port}/?s=team&ids=dragon_4_01,witch_2_02,royal_2_01`); await p.waitForTimeout(1500)
  const start = p.getByRole('button', { name: '対戦開始' }); if (await start.count()) await start.first().click()
  await p.waitForTimeout(6000)
  const r = await p.evaluate(() => ({ n: window.__bs, left: document.querySelectorAll('[data-testid="battle-start-fx"]').length }))
  await br.close()
  const ng = r.n !== 1 || r.left !== 0 || errs.length
  console.log(`[開幕] BATTLE START が出た回数 ${r.n} / 残っている ${r.left} → ${ng ? 'NG' : 'OK'}`)
  return ng ? 1 : 0
}
bad += await startFx()
// F. ファンファーレ演出(オーディンの登場演出)が、1回の出来事につき1回だけ出て、終わったら残らないか
async function cutinFx() {
  const br = await chromium.launch()
  const p = await br.newPage({ viewport: { width: 1366, height: 650 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript(() => {
    localStorage.setItem('feel.unlock.v1', '962255388d5b3db96433bbda6758179ad5e89a5f88e86b12c53d031c1d9fd736')
    window.__ci = 0
    new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach((nd) => { if (nd.nodeType === 1 && nd.getAttribute('data-testid') === 'fx-odin-cutin') window.__ci++ }) }).observe(document, { childList: true, subtree: true })
  })
  await p.goto(`http://localhost:${port}/?s=odin`); await p.waitForTimeout(1500)
  const start = p.getByRole('button', { name: '対戦開始' }); if (await start.count()) await start.first().click()
  await p.waitForTimeout(8000)
  const r = await p.evaluate(() => ({ n: window.__ci, left: document.querySelectorAll('[data-testid="fx-odin-cutin"]').length }))
  await br.close()
  const ng = r.n !== 1 || r.left !== 0 || errs.length
  console.log(`[登場演出] オーディンの登場演出が出た回数 ${r.n} / 残っている ${r.left} → ${ng ? 'NG' : 'OK'}`)
  return ng ? 1 : 0
}
bad += await cutinFx()
bad += await align()
bad += await align('center')
bad += await align('right')
const probe = await b.newPage(); await probe.goto(`http://localhost:${port}/?s=summon2`); await probe.waitForTimeout(800)
const ids = await probe.evaluate(() => window.__feelIds); await probe.close()
const teams = []; for (let i = 0; i < ids.length; i += 3) teams.push(ids.slice(i, i + 3))
const pick = ALL ? teams : teams.filter((_, i) => i % 8 === 0) // 早い版は、8チームに1つ(全体の約1/8)
console.log(`全キャラ ${ids.length}体 → ${pick.length}/${teams.length} チームを流す`)
const PAR = Number(process.env.FX_PAR || 5); let next = 0
const rs = await Promise.all(Array.from({ length: PAR }, async () => { let n = 0; while (next < pick.length) { const t = pick[next++]; n += await run('team ' + t.join('+'), `s=team&ids=${t.join(',')}`) } return n })) // 並べて流すので、数は最後にまとめて足す
bad += rs.reduce((a, n) => a + n, 0)
await b.close(); srv.close()
console.log(bad ? `NG: ${bad} 場面で「要らん演出・同じ演出の流れ直し・数の食い違い」があった` : 'OK: すべての場面で「1つの出来事 = 1回の演出」(関係ないユニットにも出ていない)')
process.exit(bad ? 1 : 0)
