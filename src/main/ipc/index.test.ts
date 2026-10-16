import { describe, expect, it, vi } from 'vitest'
import { canais } from '../../shared/ipc'
import { CANAL_PROGRESSO } from '../../shared/progresso'
import { ErroParaUsuario } from '../erros'
import { criarDespachante, registrarHandlers, type Handlers } from './index'

// O despachante é genérico; os testes exercitam só o canal app:ping.
const comPing = (ping: Handlers['app:ping']): Handlers => ({ 'app:ping': ping }) as Partial<Handlers> as Handlers

const handlers = comPing(({ mensagem }) => ({ resposta: `pong: ${mensagem}`, recebidoEm: '2026-09-29' }))

const ERRO_INESPERADO = { ok: false, erro: 'Erro inesperado. Veja o log do aplicativo.' }

describe('despachante IPC', () => {
  it('valida a entrada e chama o handler', async () => {
    const despachar = criarDespachante(handlers)
    expect(await despachar('app:ping', { mensagem: 'oi' })).toEqual({
      ok: true,
      dados: { resposta: 'pong: oi', recebidoEm: '2026-09-29' },
    })
  })

  it('rejeita entrada inválida sem chamar o handler', async () => {
    const handler = vi.fn(handlers['app:ping'])
    const despachar = criarDespachante({ ...handlers, 'app:ping': handler })

    const resultados = await Promise.all([
      despachar('app:ping', { mensagem: '' }),
      despachar('app:ping', { mensagem: 42 }),
      despachar('app:ping', undefined),
    ])

    for (const resultado of resultados) {
      expect(resultado.ok).toBe(false)
      if (!resultado.ok) expect(resultado.erro).toMatch(/^Entrada inválida/)
    }
    expect(handler).not.toHaveBeenCalled()
  })

  it('rejeita canal desconhecido, inclusive nomes herdados de Object', async () => {
    const despachar = criarDespachante(handlers)
    expect(await despachar('fs:apagar', {})).toEqual({ ok: false, erro: 'Canal desconhecido: fs:apagar' })
    expect((await despachar('toString', {})).ok).toBe(false)
  })

  it('repassa a mensagem de ErroParaUsuario', async () => {
    const despachar = criarDespachante(
      comPing(() => {
        throw new ErroParaUsuario('Cadastre a renda primeiro')
      }),
    )
    expect(await despachar('app:ping', { mensagem: 'oi' })).toEqual({ ok: false, erro: 'Cadastre a renda primeiro' })
  })

  it('esconde detalhes de erro inesperado e de saída fora do contrato', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const erroInterno = criarDespachante(
      comPing(() => {
        throw new Error('SQLITE_CANTOPEN C:\\Users\\x\\spend.db')
      }),
    )
    const saidaInvalida = criarDespachante(comPing(() => ({ resposta: 1 }) as never))

    expect(await erroInterno('app:ping', { mensagem: 'oi' })).toEqual(ERRO_INESPERADO)
    expect(await saidaInvalida('app:ping', { mensagem: 'oi' })).toEqual(ERRO_INESPERADO)
    expect(log).toHaveBeenCalledTimes(2)
    log.mockRestore()
  })
})

describe('registrarHandlers', () => {
  const ORIGEM = 'file:///C:/spend/out/renderer/index.html'
  const janela = (fechada = false) => ({ isDestroyed: () => fechada, send: vi.fn() })

  function registrar() {
    const ipcMain = { handle: vi.fn() }
    registrarHandlers(ipcMain, handlers, (url) => url.startsWith(ORIGEM))
    const [, callback] = ipcMain.handle.mock.calls[0] as [string, (evento: unknown, entrada: unknown) => unknown]
    return { ipcMain, callback }
  }

  it('registra exatamente os canais do contrato', () => {
    const { ipcMain } = registrar()
    expect(ipcMain.handle.mock.calls.map(([canal]) => canal)).toEqual(Object.keys(canais))
  })

  it('repassa a entrada da origem permitida ao despachante', async () => {
    const { callback } = registrar()
    expect(await callback({ senderFrame: { url: ORIGEM }, sender: janela() }, { mensagem: 'oi' })).toMatchObject({ ok: true })
  })

  it('o progresso volta só para a janela que chamou, e não para uma já fechada', async () => {
    const ipcMain = { handle: vi.fn() }
    const comProgresso: Handlers = {
      ...handlers,
      'app:ping': ({ mensagem }, contexto) => {
        contexto?.avisarProgresso('buscando')
        return { resposta: mensagem, recebidoEm: 'agora' }
      },
    }
    registrarHandlers(ipcMain, comProgresso, (url) => url.startsWith(ORIGEM))
    const [, callback] = ipcMain.handle.mock.calls[0] as [string, (evento: unknown, entrada: unknown) => Promise<unknown>]
    const aberta = janela()
    await callback({ senderFrame: { url: ORIGEM }, sender: aberta }, { mensagem: 'oi' })
    expect(aberta.send).toHaveBeenCalledWith(CANAL_PROGRESSO, 'buscando')

    const fechada = janela(true)
    await expect(callback({ senderFrame: { url: ORIGEM }, sender: fechada }, { mensagem: 'oi' })).resolves.toMatchObject({ ok: true })
    expect(fechada.send).not.toHaveBeenCalled()
  })

  it('recusa mensagem de outra origem ou sem frame', async () => {
    const { callback } = registrar()
    const recusa = { ok: false, erro: 'Origem não autorizada' }
    expect(await callback({ senderFrame: { url: 'https://site-malicioso.com' } }, { mensagem: 'oi' })).toEqual(recusa)
    expect(await callback({ senderFrame: null }, { mensagem: 'oi' })).toEqual(recusa)
  })
})
