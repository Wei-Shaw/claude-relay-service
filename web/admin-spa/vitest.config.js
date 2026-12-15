import { defineConfig } from 'vitest/config'
import { fileURLToPath, URL } from 'node:url'

// Node >= 25 ships its own localStorage (undefined without --localstorage-file) that hides
// jsdom's; older versions reject the flag
const nodeMajor = Number(process.versions.node.split('.')[0])
const execArgv = nodeMajor >= 25 ? ['--no-experimental-webstorage'] : []

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/__tests__/**/*.test.js'],
    poolOptions: { forks: { execArgv } }
  }
})
