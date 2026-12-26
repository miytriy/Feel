// 【威圧】のオーラ(外へ流れる炎)を、WebGL2のシェーダー(aura.frag)から、ループする透明WebPのコマに焼く。
// 使い方: cd web && node tools/aura-shader/bake.mjs   →  public/fx/aura-{0..N-1}.webp  (要: playwright, sharp は使わず Python/Pillow で変換)
import fs from 'node:fs'; import path from 'node:path'
import { execFileSync } from 'node:child_process'
const { chromium } = await import(path.resolve('node_modules/playwright/index.mjs'))
const here = path.dirname(new URL(import.meta.url).pathname)
const frag = fs.readFileSync(path.join(here, 'aura.frag'), 'utf8')
const N = 16, STEP = 0.1, W = 600, H = 800
const tmp = '/tmp/aura_frames'; fs.mkdirSync(tmp, { recursive: true })
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: W, height: H } })
await p.setContent(`<canvas id=c width=${W} height=${H}></canvas>`)
const frames = await p.evaluate(async ({ frag, N, STEP, W, H }) => {
  const gl = document.getElementById('c').getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true })
  if (!gl) throw new Error('no webgl2')
  const vs = `#version 300 es\nin vec2 aPos; out vec2 vUv; void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }`
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o }
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(pr); gl.useProgram(pr)
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(pr, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const out = []
  for (let i = 0; i < 2 * N; i++) {
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform1f(gl.getUniformLocation(pr, 'uTime'), i * STEP)
    gl.uniform2f(gl.getUniformLocation(pr, 'uRes'), W, H)
    gl.uniform1f(gl.getUniformLocation(pr, 'uTransparent'), 1.0)
    gl.drawArrays(gl.TRIANGLES, 0, 6)
    const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px)
    out.push(btoa(String.fromCharCode(...px.subarray(0, 0)))) // placeholder (下で別に返す)
    window.__px = window.__px || []; window.__px.push(px)
  }
  return out.length
}, { frag, N, STEP, W, H })
for (let i = 0; i < frames; i++) {
  const b64 = await p.evaluate((i) => { const px = window.__px[i]; let s = ''; for (let k = 0; k < px.length; k += 32768) s += String.fromCharCode(...px.subarray(k, k + 32768)); return btoa(s) }, i)
  fs.writeFileSync(`${tmp}/f${String(i).padStart(2, '0')}.rgba`, Buffer.from(b64, 'base64'))
}
await b.close()
execFileSync('python3', [path.join(here, 'blend.py'), tmp, String(N), String(W), String(H), path.resolve('public/fx')], { stdio: 'inherit' })
