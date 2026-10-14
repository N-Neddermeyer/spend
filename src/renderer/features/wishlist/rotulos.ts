import type { Prioridade, StatusWishlist } from '../../../shared/schemas/wishlist'

export const ROTULO_PRIORIDADE: Record<Prioridade, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }
export const ROTULO_STATUS: Record<StatusWishlist, string> = { desejado: 'Desejado', comprado: 'Comprado', desistiu: 'Desisti' }
