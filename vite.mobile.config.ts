import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Build do app Android (D48): o mesmo React do desktop, com o `window.api` do celular (src/mobile).
export default defineConfig({
  root: resolve(__dirname, 'src/mobile'),
  base: './',
  plugins: [react()],
  build: {
    outDir: resolve(__dirname, 'out/mobile'),
    emptyOutDir: true,
  },
})
