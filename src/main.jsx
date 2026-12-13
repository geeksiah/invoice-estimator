import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/geist/400.css'
import '@fontsource/geist/500.css'
import '@fontsource/geist/600.css'
import './styles/tokens.css'
import './styles/kit.css'
import './styles/layout.css'
import './styles/pickers.css'
import App from './App.jsx'
import { StoreProvider } from './lib/store.jsx'
import { ToastProvider } from './ui/kit.jsx'
import { ConfirmProvider } from './ui/pickers.jsx'

createRoot(document.getElementById('root')).render(
  <StoreProvider><ToastProvider><ConfirmProvider><App /></ConfirmProvider></ToastProvider></StoreProvider>,
)
