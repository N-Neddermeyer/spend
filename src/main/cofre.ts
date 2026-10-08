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
      if (!safeStorage.isEncryptionAvailable()) throw new ErroParaUsuario('O sistema não oferece criptografia para guardar o token.')
      return safeStorage.encryptString(texto).toString('base64')
    },
    decifrar(cifrado) {
      return safeStorage.decryptString(Buffer.from(cifrado, 'base64'))
    },
  }
}

export function criarTokenApify(config: RepositorioConfig, cofre: Cofre) {
  return {
    // Cifrado de outro usuário ou máquina (ex.: banco copiado) não decifra: trata como sem token.
    ler(): string | null {
      const cifrado = config.ler('tokenApifyCifrado')
      if (!cifrado) return null
      try {
        return cofre.decifrar(cifrado)
      } catch {
        return null
      }
    },
    gravar(token: string | null): void {
      config.gravar('tokenApifyCifrado', token ? cofre.cifrar(token) : null)
    },
  }
}

export type TokenApify = ReturnType<typeof criarTokenApify>
