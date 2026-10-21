import { z } from 'zod'

export const competenciaSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Competência deve ser YYYY-MM')
export const idSchema = z.number().int().positive()
export const vazioSchema = z.object({}).strict()

// Cor #rrggbb em minúsculas (categorias e gráficos do Dashboard).
export const corSchema = z.string().toLowerCase().regex(/^#[0-9a-f]{6}$/, 'Cor no formato #rrggbb')

// Teto de sanidade para qualquer valor (R$ 10 milhões): mantém produtos como
// base × alíquota bem abaixo do maior inteiro seguro.
export const VALOR_MAXIMO = 1_000_000_000
