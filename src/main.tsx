import '@fontsource/montserrat/latin-700.css'
import '@fontsource/montserrat/latin-800.css'
import '@fontsource/montserrat/latin-900.css'
import '@fontsource/montserrat/latin-900-italic.css'
import '@fontsource/noto-sans/latin-400.css'
import '@fontsource/noto-sans/latin-600.css'
import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { booth } from './lib/booth'
import { codeFromUrl } from './lib/code'

const render = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )

// Dimuat ulang di tengah sesi: kembali ke ruang yang sama.
void booth.resume(codeFromUrl()).finally(render)

// Tautan undangan dibuka di tab yang sudah memuat halaman ini: hanya hash yang berubah.
window.addEventListener('hashchange', () => location.reload())
