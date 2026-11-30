import { builtinModules } from 'node:module'
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

const camada = (nome) => [`**/${nome}`, `**/${nome}/**`]
const NODE = [...builtinModules, ...builtinModules.map((modulo) => `node:${modulo}`)]
const NATIVOS = ['electron', 'better-sqlite3', ...NODE]

const proibir = (...grupos) => ({
  'no-restricted-imports': [
    'error',
    { patterns: [{ group: grupos.flat(), message: 'Import proibido entre camadas (SPEC §3).' }] },
  ],
})

export default tseslint.config(
  { ignores: ['out/', 'dist/', 'node_modules/', '.tools/', 'android/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': 'error',
    },
  },
  {
    files: ['src/main/**/*.ts', 'src/preload/**/*.ts'],
    rules: proibir(camada('renderer'), camada('mobile')),
  },
  {
    files: ['src/main/**/*.ts'],
    rules: { 'no-console': ['error', { allow: ['error'] }] },
  },
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Diálogos nativos travam o teclado dos campos no Electron/Windows; confirmar dentro da página.
      'no-alert': 'error',
      ...proibir(camada('main'), camada('preload'), camada('agent'), camada('mobile'), NATIVOS),
    },
  },
  {
    files: ['src/renderer/ui/**/*.{ts,tsx}'],
    rules: proibir(camada('main'), camada('preload'), camada('agent'), camada('features'), camada('mobile'), NATIVOS),
  },
  {
    // Celular (D48): sem Electron, sem módulos nativos do Node e sem tocar nas telas por dentro.
    files: ['src/mobile/**/*.ts'],
    rules: proibir(camada('preload'), camada('agent'), camada('features'), NATIVOS),
  },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      ...proibir(camada('main'), camada('preload'), camada('renderer'), camada('agent'), NATIVOS),
      'no-restricted-globals': ['error', { name: 'fetch', message: 'core não faz I/O (SPEC §3).' }],
    },
  },
  {
    files: ['src/shared/**/*.ts'],
    rules: proibir(camada('main'), camada('preload'), camada('renderer'), camada('agent'), camada('core'), NATIVOS),
  },
)
