import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    // temas.test.ts (T-26) lê tokens.css com `?raw`; sem isto o Vitest entrega CSS vazio.
    css: { include: [/tokens\.css/] },
  },
})
