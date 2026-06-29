import { defineConfig } from 'vitest/config'

export default defineConfig({
  server: { port: 5290 },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.js', 'extension/**/*.test.js'],
  },
})
