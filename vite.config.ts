import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base relatif supaya bisa di-hosting di subfolder mana pun (mis. GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: { target: ['es2022', 'safari15'] },
})
