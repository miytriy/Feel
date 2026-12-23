// 演出の再発チェック: 「1つの出来事 = 1回の演出」が守られているかを、本物の BattleScreen を動かして調べる。
//   使い方: node web/tools/fxcheck/check.mjs   (web で npm install 済みであること。ブラウザは playwright)
//   環境変数: FX_PLAYWRIGHT=playwright の読み込み先(既定 'playwright') / FX_STUB_FIREBASE, FX_REACT_DIR (vite.config.mjs 参照) / FX_OUT=出力先
// 調べること(シナリオごと):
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
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(out, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)) }).listen(0)
const port = srv.address().port
const b = await chromium.launch(); let bad = 0
for (const name of ['summon2', 'aoe_on_summons']) {
  const p = await b.newPage({ viewport: { width: 430, height: 900 } })
  p.on('pageerror', (e) => console.log('pageerror', e.message))
  await p.addInitScript(() => {
    window.__st = { log: [], groups: 0, summons: 0, dmg: 0, sg: new Map(), floats: 0 }
    let last = ''
    window.__feelGroup = (i, evs) => { const k = i + '|' + evs.map((x) => `${x.type}:${x.target || ''}<${x.src || ''}=${x.amount ?? ''}`).join(' '); if (k === last) return; last = k; if (i < 0) return; window.__st.log.push(Math.round(performance.now()) + ' ' + k)
      for (const x of evs) { if (x.type === 'summon') window.__st.summons++; if (x.type === 'damage' && x.amount > 0 && !x.noNum) window.__st.dmg++ } }
    const t0 = performance.now(); const seen = new WeakSet()
    new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach((n) => { if (n.nodeType !== 1) return
      for (const el of [n, ...n.querySelectorAll('*')]) { if (seen.has(el)) continue; seen.add(el); const an = getComputedStyle(el).animationName
        if (an === 'feel-sg' && el.closest('[data-testid=fx-summon-generic]')) { const uid = el.closest('[data-uid]')?.dataset.uid || '?'; // 物理の被弾(HitBurst)も同じ動き(feel-sg)を使うので、召喚の演出の中のものだけ数える
          const arr = window.__st.sg.get(uid) || []; if (!arr.length || performance.now() - arr[arr.length - 1] > 300) { arr.push(performance.now()); window.__st.log.push(Math.round(performance.now()) + '   ★召喚の演出が始まった ' + uid) }; window.__st.sg.set(uid, arr) }
        if (/feel-float/.test(an) && /^\d/.test(el.textContent || '')) window.__st.floats++ } }) }).observe(document, { childList: true, subtree: true })
  })
  await p.goto(`http://localhost:${port}/?s=${name}`); await p.waitForTimeout(1500)
  const start = p.getByRole('button', { name: '対戦開始' }); if (await start.count()) await start.first().click()
  const auto = p.getByRole('button', { name: 'オート' }); if (await auto.count()) await auto.first().click() // 自分の番も自動で進める
  await p.waitForTimeout(22000)
  const st = await p.evaluate(() => ({ log: window.__st.log, summons: window.__st.summons, dmg: window.__st.dmg, floats: window.__st.floats, sg: [...window.__st.sg].map(([k, v]) => [k, v.length]) }))
  if (process.env.FX_DEBUG) console.log(st.log.join('\n'))
  const sgTotal = st.sg.reduce((a, [, n]) => a + n, 0); const dup = st.sg.filter(([, n]) => n > 1)
  const okA = sgTotal === st.summons && dup.length === 0; const okB = st.floats === st.dmg
  console.log(`[${name}] 召喚の出来事 ${st.summons} / 召喚の演出 ${sgTotal}${dup.length ? ' (2回以上: ' + dup.map(([k, n]) => k + '×' + n).join(',') + ')' : ''} → ${okA ? 'OK' : 'NG'} | ダメージの出来事 ${st.dmg} / 数字 ${st.floats} → ${okB ? 'OK' : 'NG'}`)
  if (!okA || !okB) bad++
  await p.close()
}
await b.close(); srv.close()
console.log(bad ? `NG: ${bad} シナリオで「1回の出来事が2回以上/0回」の演出があった` : 'OK: すべてのシナリオで「1つの出来事 = 1回の演出」')
process.exit(bad ? 1 : 0)
