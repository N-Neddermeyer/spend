import { BrowserWindow, session, type Session } from 'electron'
import { comLinksDiretos } from './links-diretos'
import { cardsParaAbrir, ofertasDosPaineisGoogle } from './ofertas'
import { ErroDeBusca, type SearchProvider } from './search-provider'

// Sessão própria e persistente: cookies (e a liberação de um captcha resolvido) valem para as
// próximas buscas e não se misturam com a janela do app.
const PARTICAO = 'persist:busca-precos'
const AGENTE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const INICIO = 'https://www.google.com.br/?hl=pt-BR'
const PAGINA_DE_BLOQUEIO = '/sorry/'
// Busca e captcha ficam no Google; qualquer outro destino é bloqueado (inclusive links clicados no captcha).
const DOMINIOS_PERMITIDOS = /^https:\/\/(www\.)?google\.com(\.br)?\//
const ESPERA_INICIO_MS = 2500
const ESPERA_CAPTCHA_MS = 120_000
const ESPERA_CARREGAR_MS = 20_000
const ESPERA_CARDS_MS = 15_000
const ESPERA_SCRIPT_MS = 5_000
const CARDS_LIDOS = 12
const ESPERA_PAINEL_MS = 3_000
const ESPERA_PAINEIS_MS = 25_000
const INTERVALO_MS = 500
const TAMANHO_CAPTCHA = { width: 480, height: 640 }

export class CaptchaNaoResolvido extends ErroDeBusca {}

let sessaoConfigurada: Session | null = null
let sessaoAquecida = false

function urlDaBusca(termo: string): string {
  return `https://www.google.com.br/search?q=${encodeURIComponent(termo)}&udm=28&hl=pt-BR&gl=br`
}

const esperar = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms))

function comPrazo<T>(tarefa: Promise<T>, ms: number): Promise<T> {
  let limite: ReturnType<typeof setTimeout> | undefined
  const estouro = new Promise<never>((_resolver, rejeitar) => {
    limite = setTimeout(() => rejeitar(new ErroDeBusca('O Google Shopping não respondeu a tempo.')), ms)
  })
  return Promise.race([tarefa, estouro]).finally(() => clearTimeout(limite))
}

// Configura a sessão uma vez só: os handlers ficam presos à sessão, que vive o app inteiro.
function sessaoDaBusca(): Session {
  if (sessaoConfigurada) return sessaoConfigurada
  const sessao = session.fromPartition(PARTICAO)
  sessao.setUserAgent(AGENTE, 'pt-BR,pt')
  sessao.setPermissionRequestHandler((_conteudo, _permissao, responder) => responder(false))
  sessao.setPermissionCheckHandler(() => false)
  sessao.on('will-download', (evento) => evento.preventDefault())
  sessaoConfigurada = sessao
  return sessao
}

// Redirecionamentos (ex.: para o captcha) abortam o loadURL com ERR_ABORTED; o que importa é onde a página parou.
async function carregar(janela: BrowserWindow, url: string): Promise<void> {
  try {
    await comPrazo(janela.loadURL(url), ESPERA_CARREGAR_MS)
  } catch (erro) {
    if (erro instanceof ErroDeBusca) throw erro
    if (!String(erro).includes('ERR_ABORTED')) throw new ErroDeBusca('Não foi possível abrir o Google Shopping. Verifique a internet.')
  }
}

function criarJanela(): BrowserWindow {
  const janela = new BrowserWindow({
    show: false,
    width: 1280,
    height: 1600,
    title: 'SPEND — confirme que você não é um robô',
    autoHideMenuBar: true,
    webPreferences: {
      session: sessaoDaBusca(),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      // Oculta, a página teria os timers freados e a espera pelos painéis passaria do prazo.
      backgroundThrottling: false,
    },
  })
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  janela.webContents.on('will-navigate', (evento, url) => {
    if (!DOMINIOS_PERMITIDOS.test(url)) evento.preventDefault()
  })
  return janela
}

// Mostra o captcha do Google para o usuário resolver e espera a página voltar para a busca.
function resolverCaptcha(janela: BrowserWindow): Promise<void> {
  return new Promise((resolver, rejeitar) => {
    const limite = setTimeout(() => terminar(new CaptchaNaoResolvido('O captcha do Google não foi resolvido a tempo.')), ESPERA_CAPTCHA_MS)
    const aoNavegar = (_evento: unknown, url: string) => {
      if (DOMINIOS_PERMITIDOS.test(url) && !url.includes(PAGINA_DE_BLOQUEIO)) terminar()
    }
    const aoFechar = () => terminar(new CaptchaNaoResolvido('A janela do captcha foi fechada.'))

    function terminar(erro?: Error) {
      clearTimeout(limite)
      if (!janela.isDestroyed()) {
        janela.webContents.off('did-navigate', aoNavegar)
        janela.off('closed', aoFechar)
      }
      if (erro) rejeitar(erro)
      else resolver()
    }

    janela.webContents.on('did-navigate', aoNavegar)
    janela.once('closed', aoFechar)
    janela.setSize(TAMANHO_CAPTCHA.width, TAMANHO_CAPTCHA.height)
    janela.center()
    janela.show()
    janela.focus()
  })
}

// Cards orgânicos visíveis da grade. Os patrocinados ("Produtos Patrocinados") são os cards com
// data-dtld e ficam de fora; a cópia oculta de cada card (sem painel) não tem área na tela.
const CARDS_ORGANICOS = `[...document.querySelectorAll('[data-pv][jsaction]')]
  .filter((card) => !card.closest('[data-dtld]') && card.getClientRects().length > 0 && card.innerText.includes('R$'))`

const LISTAR_CARDS = `${CARDS_ORGANICOS}.map((card) => card.innerText)`

// A grade é montada por JavaScript depois do carregamento, um carrossel de cada vez: espera
// aparecer algum card e a quantidade parar de crescer, para não escolher só entre os primeiros.
async function cardsCarregados(janela: BrowserWindow): Promise<unknown> {
  const limite = Date.now() + ESPERA_CARDS_MS
  let anterior = -1
  let cards: unknown = []
  while (Date.now() < limite) {
    cards = await comPrazo(janela.webContents.executeJavaScript(LISTAR_CARDS), ESPERA_SCRIPT_MS)
    const quantidade = Array.isArray(cards) ? cards.length : 0
    if (quantidade > 0 && quantidade === anterior) return cards
    anterior = quantidade
    await esperar(INTERVALO_MS)
  }
  return cards
}

// Roda na página: clica nos cards escolhidos e lê as ofertas do painel que abre (links /goto).
function lerPaineis(escolhidos: number[]): string {
  return `(async () => {
  const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms))
  const limite = Date.now() + ${ESPERA_PAINEIS_MS - ESPERA_SCRIPT_MS}
  const cards = ${CARDS_ORGANICOS}
  const lidos = []
  // Perto do prazo devolve o que já leu, em vez de perder tudo no estouro.
  for (const posicao of ${JSON.stringify(escolhidos)}) {
    const card = cards[posicao]
    if (Date.now() > limite) break
    if (!card) continue
    const antes = new Set([...document.querySelectorAll('a[href*="/goto?"]')].map((a) => a.href))
    card.click()
    let links = []
    const prazo = Math.min(Date.now() + ${ESPERA_PAINEL_MS}, limite)
    while (links.length === 0 && Date.now() < prazo) {
      await esperar(100)
      links = [...document.querySelectorAll('a[href*="/goto?"]')].filter((a) => !antes.has(a.href) && a.innerText.includes('R$'))
    }
    lidos.push({ texto: card.innerText, links: links.map((a) => ({ texto: a.innerText, href: a.href })) })
  }
  return lidos
})()`
}

async function buscarNoGoogleShopping(termo: string) {
  const janela = criarJanela()
  try {
    // Na primeira busca da sessão, passar pela página inicial reduz a chance de captcha.
    if (!sessaoAquecida) {
      await carregar(janela, INICIO)
      await esperar(ESPERA_INICIO_MS)
      sessaoAquecida = true
    }
    const url = urlDaBusca(termo)
    await carregar(janela, url)
    if (janela.webContents.getURL().includes(PAGINA_DE_BLOQUEIO)) {
      await resolverCaptcha(janela)
      janela.hide()
    }
    // A grade mistura carrosséis (ex.: "Opções em alta", vistos antes): abre só os cards mais parecidos com a busca.
    const escolhidos = cardsParaAbrir(await cardsCarregados(janela), termo, CARDS_LIDOS)
    const lidos: unknown = await comPrazo(janela.webContents.executeJavaScript(lerPaineis(escolhidos)), ESPERA_PAINEIS_MS)
    return await comLinksDiretos(ofertasDosPaineisGoogle(lidos))
  } finally {
    if (!janela.isDestroyed()) janela.destroy()
  }
}

// Fonte principal (D4): de graça, captcha resolvido pelo usuário quando aparecer.
export const googleShopping: SearchProvider = { fonte: 'google', buscar: buscarNoGoogleShopping }
