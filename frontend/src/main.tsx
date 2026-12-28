import React from 'react'
import ReactDOM from 'react-dom/client'
import { HelmetProvider } from 'react-helmet-async'
import App from './App'
import { initGA } from './config/analytics'
import { instalarRecargaAposDeploy } from './config/recarregarAposDeploy'
import './index.css'

initGA()
instalarRecargaAposDeploy()

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <HelmetProvider>
      <App />
    </HelmetProvider>
  </React.StrictMode>,
)
