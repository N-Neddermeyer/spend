// Entrada do app Android (D48). A ordem dos imports importa: o `window.api` do celular
// precisa existir antes de o React do desktop (renderer/main) fazer a primeira chamada.
import './instalar-api'
import '../renderer/main'
