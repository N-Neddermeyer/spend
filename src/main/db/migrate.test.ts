import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, fazerBackup, type Banco } from './connection'
import { carregarMigracoes, haMigracoesPendentes, migrar, MIGRACOES, versaoDoBanco } from './migrate'

const tabelas = (banco: Banco) =>
  (banco.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as { name: string }[]).map(
    (tabela) => tabela.name,
  )

const exemplo = carregarMigracoes({
  './migrations/001_a.sql': 'CREATE TABLE a (id INTEGER PRIMARY KEY);',
  './migrations/002_b.sql': 'CREATE TABLE b (id INTEGER PRIMARY KEY);',
})

let banco: Banco
beforeEach(() => {
  banco = abrirBanco(':memory:')
})
afterEach(() => banco.close())

describe('carregarMigracoes', () => {
  it('ordena pela versão', () => {
    const migracoes = carregarMigracoes({ './m/002_b.sql': 'x', './m/001_a.sql': 'y' })
    expect(migracoes.map((migracao) => migracao.nome)).toEqual(['001_a', '002_b'])
  })

  it('rejeita nome fora do padrão e sequência com buraco ou repetida', () => {
    expect(() => carregarMigracoes({ './m/1_a.sql': '' })).toThrow(/Nome de migração inválido/)
    expect(() => carregarMigracoes({ './m/001_a.sql': '', './m/003_c.sql': '' })).toThrow(/Sequência/)
    expect(() => carregarMigracoes({ './m/001_a.sql': '', './x/001_b.sql': '' })).toThrow(/Sequência/)
  })
})

describe('migrar', () => {
  it('aplica as pendentes uma única vez e atualiza user_version', () => {
    expect(migrar(banco, exemplo)).toEqual({ de: 0, para: 2 })
    expect(migrar(banco, exemplo)).toEqual({ de: 2, para: 2 })
    expect(versaoDoBanco(banco)).toBe(2)
    expect(tabelas(banco)).toEqual(['a', 'b'])
  })

  it('aplica só as novas quando o banco já está em uma versão anterior', () => {
    migrar(banco, exemplo.slice(0, 1))
    expect(migrar(banco, exemplo)).toEqual({ de: 1, para: 2 })
  })

  it('faz rollback de todas as pendentes se uma falhar', () => {
    const comErro = carregarMigracoes({
      './m/001_a.sql': 'CREATE TABLE a (id INTEGER PRIMARY KEY);',
      './m/002_b.sql': 'CREATE TABLE b (id INTEGER PRIMARY KEY); SELECT * FROM tabela_inexistente;',
    })
    expect(() => migrar(banco, comErro)).toThrow()
    expect(versaoDoBanco(banco)).toBe(0)
    expect(tabelas(banco)).toEqual([])
  })

  it('recusa banco mais novo que o app', () => {
    banco.pragma('user_version = 9')
    expect(() => migrar(banco, exemplo)).toThrow(/mais nova que o app/)
  })

  it('aplica as migrações reais do app', () => {
    const { para } = migrar(banco, MIGRACOES)
    expect(para).toBe(MIGRACOES.length)
    expect(tabelas(banco)).toContain('config')
  })
})

describe('haMigracoesPendentes', () => {
  it('indica se o banco está atrás da última migração', () => {
    expect(haMigracoesPendentes(banco, exemplo)).toBe(true)
    migrar(banco, exemplo)
    expect(haMigracoesPendentes(banco, exemplo)).toBe(false)
  })
})

describe('abrirBanco e fazerBackup', () => {
  it('liga as chaves estrangeiras', () => {
    expect(banco.pragma('foreign_keys', { simple: true })).toBe(1)
  })

  it('gera cópia completa do banco', () => {
    migrar(banco, exemplo)
    banco.prepare('INSERT INTO a (id) VALUES (42)').run()

    const pasta = mkdtempSync(join(tmpdir(), 'spend-'))
    const destino = join(pasta, 'backup.db')
    fazerBackup(banco, destino)

    const copia = abrirBanco(destino)
    expect(versaoDoBanco(copia)).toBe(2)
    expect(copia.prepare('SELECT id FROM a').get()).toEqual({ id: 42 })
    copia.close()
    rmSync(pasta, { recursive: true, force: true })
  })
})
