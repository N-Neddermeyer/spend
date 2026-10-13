import { safeStorage } from 'electron'
import type { RepositorioConfig } from './db/repositories/config'
import { ErroParaUsuario } from './erros'

// Cifra segredos com a chave do usuário no sistema (DPAPI no Windows): o banco guarda só o cifrado.
export interface Cofre {
  cifrar(texto: string): string
  decifrar(cifrado: string): string
}

export function criarCofreDoSistema(): Cofre {
  return {
    cifrar(texto) {
      if (!safeStorage.isEncryptionAvailable()) throw new ErroParaUsuario('O sistema não oferece criptografia para guardar a chave.')
      return safeStorage.encryptString(texto).toString('base64')
    },
    decifrar(cifrado) {
      return safeStorage.decryptString(Buffer.from(cifrado, 'base64'))
    },
  }
}

type ConfiguracaoSecreta = 'tokenApifyCifrado' | 'chaveOllamaCifrada'

export function criarSegredo(config: RepositorioConfig, cofre: Cofre, nome: ConfiguracaoSecreta) {
  return {
    // Cifrado de outro usuário ou máquina (ex.: banco copiado) não decifra: trata como ausente.
    ler(): string | null {
      const cifrado = config.ler(nome)
      if (!cifrado) return null
      try {
        return cofre.decifrar(cifrado)
      } catch {
        return null
      }
    },
    gravar(valor: string | null): void {
      config.gravar(nome, valor ? cofre.cifrar(valor) : null)
    },
  }
}

export type Segredo = ReturnType<typeof criarSegredo>
