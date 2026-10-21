import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { abrirBanco, fazerBackup } from './db/connection'
import { haMigracoesPendentes, migrar, versaoDoBanco } from './db/migrate'
import { criarRepositorioCategorias } from './db/repositories/categorias'
import { criarRepositorioConfig } from './db/repositories/config'
import { criarRepositorioGastosFixos } from './db/repositories/gastos-fixos'
import { criarRepositorioParcelados } from './db/repositories/parcelados'
import { criarRepositorioImpostos } from './db/repositories/impostos'
import { criarRepositorioRenda } from './db/repositories/renda'
import { criarRepositorioWishlist } from './db/repositories/wishlist'
import { criarApifyShopping } from '../agent/search/apify-shopping'
import { criarConversas } from '../agent/conversas'
import { buscarOfertas } from '../agent/search/buscar-ofertas'
import { googleShopping } from '../agent/search/google-shopping'
import { criarCofreDoSistema, criarSegredo } from './cofre'
import { criarCotador } from './cotador'
import { linkExterno } from './links'
import { clienteOllamaAtual, criarHandlersAgente } from './ipc/agente'
import { criarHandlersConversa } from './ipc/conversa'
import { handlersApp } from './ipc/app'
import { criarHandlersCotacao } from './ipc/cotacao'
import { criarHandlersDashboard } from './ipc/dashboard'
import { criarHandlersGastosFixos } from './ipc/gastos-fixos'
import { criarHandlersParcelados } from './ipc/parcelados'
import { registrarHandlers } from './ipc/index'
import { criarHandlersRenda } from './ipc/renda'
import { criarHandlersTema } from './ipc/tema'
import { criarHandlersWishlist } from './ipc/wishlist'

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
  // Link com target=_blank (fontes da cotação) abre no navegador do sistema; nenhuma janela nova no app.
  janela.webContents.setWindowOpenHandler(({ url }) => {
    const link = linkExterno(url)
    if (link) shell.openExternal(link).catch((erro: unknown) => console.error('[links] não abriu no navegador:', erro))
    return { action: 'deny' }
  })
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

    const repositorios = {
      renda: criarRepositorioRenda(banco),
      impostos: criarRepositorioImpostos(banco),
      config: criarRepositorioConfig(banco),
      gastosFixos: criarRepositorioGastosFixos(banco),
      categorias: criarRepositorioCategorias(banco),
      parcelados: criarRepositorioParcelados(banco),
      wishlist: criarRepositorioWishlist(banco),
    }
    const cofre = criarCofreDoSistema()
    const chaveOllama = criarSegredo(repositorios.config, cofre, 'chaveOllamaCifrada')
    const tokenApify = criarSegredo(repositorios.config, cofre, 'tokenApifyCifrado')
    const clienteOllama = () => clienteOllamaAtual({ config: repositorios.config, chaveOllama })
    const cotar = criarCotador({
      tokenApify,
      cliente: clienteOllama,
      buscar: (termo, token) =>
        buscarOfertas(termo, {
          principal: googleShopping,
          reserva: token ? criarApifyShopping(token) : null,
          registrar: (erro) => console.error('[cotacao] falha inesperada na busca:', erro),
        }),
    })
    const handlers = {
      ...handlersApp,
      ...criarHandlersAgente({ config: repositorios.config, chaveOllama }),
      ...criarHandlersConversa({
        wishlist: repositorios.wishlist,
        conversas: criarConversas(),
        cliente: clienteOllama,
      }),
      ...criarHandlersRenda(repositorios),
      ...criarHandlersGastosFixos(repositorios),
      ...criarHandlersParcelados(repositorios),
      ...criarHandlersDashboard({ ...repositorios, transacao: (fazer) => banco.transaction(fazer)() }),
      ...criarHandlersCotacao({ tokenApify, cotar }),
      ...criarHandlersTema(repositorios),
      ...criarHandlersWishlist({
        ...repositorios,
        cotar,
        verificarOllama: () => clienteOllama().verificar(),
        transacao: (fazer) => banco.transaction(fazer)(),
      }),
    }
    registrarHandlers(ipcMain, handlers, (url) => url.startsWith(ORIGEM_RENDERER))
    criarJanela()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) criarJanela()
    })
  })
  .catch(falharAoIniciar)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
