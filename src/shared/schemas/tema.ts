import { z } from 'zod'

// Temas do app (T-26, D45), definidos em renderer/theme/tokens.css: Padrão (:root), Claro e Escuro.
export const TEMAS = ['padrao', 'claro', 'escuro'] as const
export const temaSchema = z.enum(TEMAS)
export type Tema = z.infer<typeof temaSchema>
