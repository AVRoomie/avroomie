import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves the site at https://avroomie.github.io/avroomie/, so asset URLs need this prefix.
  base: '/avroomie/',
  // The 3D view (three.js, ~600 kB raw / ~150 kB gzipped) is a separate lazy chunk on purpose.
  build: { chunkSizeWarningLimit: 700 },
})
