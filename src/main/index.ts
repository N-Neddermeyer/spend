import { join } from 'node:path'
import { app, BrowserWindow, dialog } from 'electron'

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

  const devServer = process.env['ELECTRON_RENDERER_URL']
  const carregamento = devServer ? janela.loadURL(devServer) : janela.loadFile(join(__dirname, '../renderer/index.html'))
  carregamento.catch(falharAoIniciar)
}

app
  .whenReady()
  .then(() => {
    criarJanela()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) criarJanela()
    })
  })
  .catch(falharAoIniciar)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
