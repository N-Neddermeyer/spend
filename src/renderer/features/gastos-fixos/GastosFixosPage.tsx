import { Receipt } from 'lucide-react'
import { useState } from 'react'
import type { GastoFixo } from '../../../shared/schemas/gastos-fixos'
import { mensagemDeErro } from '../../app/api'
import { BotaoExcluir } from '../../ui/BotaoExcluir'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import { Pagina } from '../../ui/Pagina'
import { GastoFixoForm } from './GastoFixoForm'
import layout from '../../ui/layout.module.css'
import estilos from './GastosFixosPage.module.css'
import { useGastosFixos } from './useGastosFixos'

export default function GastosFixosPage() {
  const gastosFixos = useGastosFixos()
  const [editando, setEditando] = useState<GastoFixo>()
  const [erroLista, setErroLista] = useState<string>()
  const nomeDaCategoria = new Map(gastosFixos.categorias.map(({ id, nome }) => [id, nome]))

  async function excluir(id: number) {
    try {
      await gastosFixos.excluir(id)
      if (editando?.id === id) setEditando(undefined)
      setErroLista(undefined)
    } catch (falha) {
      setErroLista(mensagemDeErro(falha))
    }
  }

  return (
    <Pagina titulo="Gastos fixos">
      <MensagemErro texto={gastosFixos.erro} />
      <div className={estilos.grade}>
        <Card titulo="Total mensal (ativos)" tom="ambar" icone={Receipt}>
          <p className={`${layout.total} ${estilos.resumo}`}>
            <Money centavos={gastosFixos.totalMensal} />
          </p>
          <MensagemErro texto={erroLista} />
          {gastosFixos.carregado && gastosFixos.gastos.length === 0 ? (
            <Aviso>Nenhum gasto fixo cadastrado.</Aviso>
          ) : (
            <ul className={`${layout.lista} ${estilos.itens}`}>
              {gastosFixos.gastos.map((gasto) => (
                <li key={gasto.id} className={gasto.ativo ? undefined : layout.suave}>
                  <span>
                    {gasto.nome}
                    <span className={layout.nota}>
                      {nomeDaCategoria.get(gasto.categoriaId)} · dia {gasto.diaVencimento}
                      {!gasto.ativo && ' · inativo'}
                    </span>
                  </span>
                  <Money centavos={gasto.valor} />
                  <Button variante="discreto" onClick={() => setEditando(gasto)}>
                    Editar
                  </Button>
                  <BotaoExcluir onConfirmar={() => void excluir(gasto.id)} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card titulo={editando ? `Editar “${editando.nome}”` : 'Novo gasto fixo'}>
          {gastosFixos.carregado && (
            <GastoFixoForm
              key={editando?.id ?? 'novo'}
              categorias={gastosFixos.categorias}
              gasto={editando}
              onSalvar={gastosFixos.salvar}
              onCriarCategoria={gastosFixos.criarCategoria}
              onCancelar={editando ? () => setEditando(undefined) : undefined}
            />
          )}
        </Card>
      </div>
    </Pagina>
  )
}
