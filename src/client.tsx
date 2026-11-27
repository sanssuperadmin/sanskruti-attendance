import { createRoot } from 'react-dom/client'
import { App } from './app'
import './react.css'

window.__SANSKRUTI_REACT__ = true

const container = document.getElementById('app')
if (!container) throw new Error('App root not found')

createRoot(container).render(<App />)
