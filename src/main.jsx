import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'

try { console.info('[TrackAll] versão', typeof __APP_BUILD__ === 'undefined' ? 'dev' : __APP_BUILD__); } catch { /* ignora */ }

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
