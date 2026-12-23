import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
// 環境変数: FX_OUT=出力先(既定 /tmp/fxcheck_dist) / FX_STUB_FIREBASE=スタブのパス(firebase を入れていない環境用) / FX_REACT_DIR=react のある node_modules
const alias = {}
if (process.env.FX_STUB_FIREBASE) for (const k of ['firebase/app', 'firebase/auth', 'firebase/firestore']) alias[k] = process.env.FX_STUB_FIREBASE
if (process.env.FX_REACT_DIR) { alias.react = path.join(process.env.FX_REACT_DIR, 'react'); alias['react-dom'] = path.join(process.env.FX_REACT_DIR, 'react-dom') }
export default defineConfig({ root: here, publicDir: path.join(here, '../../public'), plugins: [react()], resolve: { alias }, build: { outDir: process.env.FX_OUT || '/tmp/fxcheck_dist', emptyOutDir: true, minify: false }, server: { fs: { strict: false } } })
