import { spawnSync } from 'node:child_process'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import electron from 'electron'

const raiz = fileURLToPath(new URL('..', import.meta.url))
const vitest = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url))

// Roda o Vitest com o Node embutido no Electron: o better-sqlite3 é compilado
// para a ABI do Electron, não para o Node do sistema.
const resultado = spawnSync(electron, [vitest, 'run', ...process.argv.slice(2)], {
  cwd: raiz,
  stdio: 'inherit',
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
})
process.exit(resultado.status ?? 1)
