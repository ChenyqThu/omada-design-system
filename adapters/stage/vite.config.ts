// Omada Stage Adapter · Vite config
// The upstream kit lives in skills/stageshow/kit (unmodified snapshot). It has no
// node_modules of its own, so its bare imports resolve to this adapter's install.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const mod = (name: string) => path.join(here, 'node_modules', name)

export default defineConfig({
  root: path.join(here, 'viewer'),
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^react$/, replacement: mod('react') },
      { find: /^react\/(.*)$/, replacement: mod('react') + '/$1' },
      { find: /^react-dom$/, replacement: mod('react-dom') },
      { find: /^react-dom\/(.*)$/, replacement: mod('react-dom') + '/$1' },
      { find: /^lucide-react$/, replacement: mod('lucide-react') },
    ],
    dedupe: ['react', 'react-dom'],
  },
  server: { host: '127.0.0.1', port: 4410, strictPort: true, fs: { allow: [path.resolve(here, '../..')] } },
  build: { target: 'es2022' },
})
