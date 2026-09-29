import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { abrirBanco, fazerBackup } from './db/connection'
import { haMigracoesPendentes, migrar, versaoDoBanco } from './db/migrate'
import { handlersApp } from './ipc/app'
import { registrarHandlers } from './ipc/index'

const DEV_SERVER = process.env['ELECTRON_RENDERER_URL']
const ARQUIVO_RENDERER = join(__dirname, '../renderer/index.html')
const ORIGEM_RENDERER = DEV_SERVER ?? pathToFileURL(ARQUIVO_RENDERER).href

function falharAoIniciar(erro: unknown): void {
  dialog.showErrorBox('SPEND não conseguiu iniciar', erro instanceof Error ? erro.message : String(erro))
  app.quit()
}

function criarJanela(): void {
  const janela = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'SPEND',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  janela.once('ready-to-show', () => janela.show())
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  janela.webContents.on('will-navigate', (evento) => evento.preventDefault())

  const carregamento = DEV_SERVER ? janela.loadURL(DEV_SERVER) : janela.loadFile(ARQUIVO_RENDERER)
  carregamento.catch(falharAoIniciar)
}

app
  .whenReady()
  .then(() => {
    const caminhoBanco = join(app.getPath('userData'), 'spend.db')
    const banco = abrirBanco(caminhoBanco)
    app.on('will-quit', () => banco.close())

    const versao = versaoDoBanco(banco)
    if (versao > 0 && haMigracoesPendentes(banco)) fazerBackup(banco, `${caminhoBanco}.v${versao}-${Date.now()}.bak`)
    migrar(banco)

    registrarHandlers(ipcMain, { ...handlersApp }, (url) => url.startsWith(ORIGEM_RENDERER))
    criarJanela()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) criarJanela()
    })
  })
  .catch(falharAoIniciar)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
