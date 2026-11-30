import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'

const raiz = fileURLToPath(new URL('..', import.meta.url))
// JDK 21 só deste projeto (pedido do usuário): o Java global da máquina fica intocado.
const jdk = join(raiz, '.tools', 'jdk-21')
if (!existsSync(join(jdk, 'bin'))) {
  process.stderr.write(`JDK 21 não encontrado em ${jdk}. Veja a T-28 no PLAN.md.\n`)
  process.exit(1)
}

// Roda o Gradle do projeto Android com as tarefas pedidas (ex.: assembleDebug).
const android = join(raiz, 'android')
const windows = process.platform === 'win32'
// No Windows o .bat só roda pelo shell, e o caminho vai entre aspas por causa de espaços.
const gradlew = windows ? `"${join(android, 'gradlew.bat')}"` : join(android, 'gradlew')
const resultado = spawnSync(gradlew, process.argv.slice(2), {
  cwd: android,
  stdio: 'inherit',
  shell: windows,
  env: { ...process.env, JAVA_HOME: jdk, PATH: `${join(jdk, 'bin')}${windows ? ';' : ':'}${process.env.PATH}` },
})
process.exit(resultado.status ?? 1)
