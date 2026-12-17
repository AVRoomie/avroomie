import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { contentSecurityPolicy } from './csp.ts'

/** Adds the Content Security Policy <meta> tag to the built index.html (not in dev; see csp.ts). */
const csp = (): Plugin => ({
  name: 'avroomie-csp',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy() }, injectTo: 'head-prepend' },
  ],
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), csp()],
  // GitHub Pages serves the site at https://avroomie.github.io/avroomie/, so asset URLs need this prefix.
  base: '/avroomie/',
  // The 3D view (three.js, ~600 kB raw / ~150 kB gzipped) is a separate lazy chunk on purpose.
  build: { chunkSizeWarningLimit: 700 },
})
