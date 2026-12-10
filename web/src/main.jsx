import React from 'react'
import ReactDOM from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.jsx'
import { LoginHost } from './LoginDialog.jsx'
import { KeyHelpHost } from './KeysUI.jsx'

registerSW({ immediate: true })

// 新しい版に更新されたあと、開きっぱなしの古い画面が、なくなった部品(画面ごとのJS)を読もうとして失敗し、画面が真っ黒になることがある。
// 読み込みに失敗したら、1回だけ自動で再読み込みして、新しい版に切り替える(続けて失敗するときは、繰り返さない)
window.addEventListener('vite:preloadError', (e) => {
  try {
    const at = Number(sessionStorage.getItem('feel-reload-at') || 0)
    if (Date.now() - at < 30000) return
    sessionStorage.setItem('feel-reload-at', String(Date.now()))
  } catch { /* 保存できなくても、再読み込みはする */ }
  e.preventDefault()
  location.reload()
})

ReactDOM.createRoot(document.getElementById('root')).render(<><App /><LoginHost /><KeyHelpHost /></>)
