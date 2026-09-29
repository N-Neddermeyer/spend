import type { ApiSpend } from '../shared/ipc'

declare global {
  interface Window {
    api: ApiSpend
  }
}
