import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

const wspolne = {
  globals: true,
  exclude: ['node_modules', '.next'],
}

/**
 * Dwa projekty, bo jsdom to najdroższa część testu: stawia się osobno dla
 * każdego pliku. Logika i trasy API (`*.test.ts`) go nie potrzebują.
 *   npx vitest run --project serwer
 *   npx vitest run --project ekran
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': resolve(__dirname, '.') },
  },
  test: {
    projects: [
      {
        extends: true,
        test: { ...wspolne, name: 'serwer', environment: 'node', include: ['**/*.test.ts'] },
      },
      {
        extends: true,
        test: { ...wspolne, name: 'ekran', environment: 'jsdom', setupFiles: ['./vitest.setup.ts'], include: ['**/*.test.tsx'] },
      },
    ],
  },
})
