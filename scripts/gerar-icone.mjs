// Gera build/icon.png (512×512, o electron-builder converte em .ico) com o mesmo desenho
// da logo do app: assets/carteira.svg como máscara e cores lidas de tokens.css.
// Uso: npx electron scripts/gerar-icone.mjs
import { Buffer } from 'node:buffer'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { app, BrowserWindow } from 'electron'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const TAMANHO = 512

const tokens = readFileSync(join(raiz, 'src/renderer/theme/tokens.css'), 'utf8')
const cor = (nome) => {
  const achado = tokens.match(new RegExp(`--cor-${nome}:\\s*(#[0-9a-f]{6})`))
  if (!achado) throw new Error(`Token --cor-${nome} não encontrado`)
  return achado[1]
}
const carteira = readFileSync(join(raiz, 'src/renderer/assets/carteira.svg')).toString('base64')

const html = `<!doctype html><html><body style="margin:0;background:transparent">
<div style="width:${TAMANHO}px;height:${TAMANHO}px;display:flex;align-items:center;justify-content:center;
  box-sizing:border-box;border-radius:112px;border:6px solid ${cor('borda')};
  background:linear-gradient(135deg,${cor('destaque-hover')},${cor('superficie')})">
  <div style="width:62%;height:62%;background:linear-gradient(135deg,${cor('texto')},${cor('ciano')});
    mask:url(data:image/svg+xml;base64,${carteira}) center/contain no-repeat"></div>
</div></body></html>`

app.whenReady().then(async () => {
  const janela = new BrowserWindow({
    width: TAMANHO,
    height: TAMANHO,
    show: false,
    frame: false,
    transparent: true,
    webPreferences: { offscreen: true },
  })
  await janela.loadURL(`data:text/html;base64,${Buffer.from(html).toString('base64')}`)
  const imagem = await janela.webContents.capturePage()
  const destino = join(raiz, 'build/icon.png')
  mkdirSync(dirname(destino), { recursive: true })
  writeFileSync(destino, imagem.resize({ width: TAMANHO, height: TAMANHO }).toPNG())
  process.stdout.write(`Ícone gerado em ${destino}\n`)
  app.quit()
})
