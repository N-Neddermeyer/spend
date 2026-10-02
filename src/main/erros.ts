// Erro com mensagem pensada para o usuário; qualquer outro erro vira mensagem genérica
// no IPC para não vazar caminhos ou detalhes internos (SQLite, Ollama) para o renderer.
export class ErroParaUsuario extends Error {}
