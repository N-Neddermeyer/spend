import { lazy, type ComponentType } from 'react'
import { CreditCard, LayoutDashboard, type LucideIcon, Receipt, Settings, ShoppingBag, Wallet } from 'lucide-react'
import DashboardPage from '../features/dashboard/DashboardPage'
import type { Tom } from '../ui/tom'

export interface Tela {
  id: string
  rotulo: string
  icone: LucideIcon
  tom: Tom
  componente: ComponentType
}

export const TELAS = [
  { id: 'dashboard', rotulo: 'Dashboard', icone: LayoutDashboard, tom: 'ciano', componente: DashboardPage },
  {
    id: 'renda',
    rotulo: 'Renda',
    icone: Wallet,
    tom: 'menta',
    componente: lazy(() => import('../features/renda/RendaPage')),
  },
  {
    id: 'gastos-fixos',
    rotulo: 'Gastos fixos',
    icone: Receipt,
    tom: 'ambar',
    componente: lazy(() => import('../features/gastos-fixos/GastosFixosPage')),
  },
  {
    id: 'parcelados',
    rotulo: 'Parcelados',
    icone: CreditCard,
    tom: 'rosa',
    componente: lazy(() => import('../features/parcelados/ParceladosPage')),
  },
  {
    id: 'wishlist',
    rotulo: 'Wishlist',
    icone: ShoppingBag,
    tom: 'violeta',
    componente: lazy(() => import('../features/wishlist/WishlistPage')),
  },
  {
    id: 'config',
    rotulo: 'Configurações',
    icone: Settings,
    tom: 'ceu',
    componente: lazy(() => import('../features/config/ConfigPage')),
  },
] as const satisfies readonly Tela[]

export type IdTela = (typeof TELAS)[number]['id']
