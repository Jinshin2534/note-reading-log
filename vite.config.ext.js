import { defineConfig } from 'vite'
import { resolve } from 'node:path'

const root = resolve(process.cwd(), 'extension')

export default defineConfig({
  root,
  base: './',
  build: {
    outDir: resolve(process.cwd(), 'extension-dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(root, 'popup.html'),
        app: resolve(root, 'app.html'),
      },
    },
  },
})
