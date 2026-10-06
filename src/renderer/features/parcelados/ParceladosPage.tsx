import { CreditCard } from 'lucide-react'
import { useState } from 'react'
import { competenciaDe, ehCompetencia, formatarCompetencia } from '../../../core/competencia'
import type { Parcelado, ParceladoNoMes } from '../../../shared/schemas/parcelados'
import { mensagemDeErro } from '../../app/api'
import { BotaoConfirmar } from '../../ui/BotaoConfirmar'
import { BotaoExcluir } from '../../ui/BotaoExcluir'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import { Pagina } from '../../ui/Pagina'
import { ParceladoForm } from './ParceladoForm'
import layout from '../../ui/layout.module.css'
import estilos from './ParceladosPage.module.css'
import { useParcelados } from './useParcelados'

function Andamento({ item }: { item: ParceladoNoMes }) {
  const { parcelado, situacao, ultimaCompetencia } = item
  const termino = parcelado.quitadoEm
    ? `quitação em ${formatarCompetencia(parcelado.quitadoEm)}`
    : `termina em ${formatarCompetencia(ultimaCompetencia)}`
  if (situacao.parcelaAtual === null && situacao.parcelasPagas === 0)
    return <>1ª parcela em {formatarCompetencia(competenciaDe(parcelado.dataPrimeiraParcela))} · {termino}</>
  return (
    <>
      {situacao.parcelaAtual ?? situacao.parcelasPagas}/{parcelado.numParcelas} · {termino} · saldo{' '}
      <Money centavos={situacao.saldoRestante} />
    </>
  )
}

export default function ParceladosPage() {
  const parcelados = useParcelados()
  const [editando, setEditando] = useState<Parcelado>()
  const [erroLista, setErroLista] = useState<string>()
  const mesSelecionado = formatarCompetencia(parcelados.competencia)

  async function executar(acao: () => Promise<unknown>) {
    try {
      await acao()
      setErroLista(undefined)
    } catch (falha) {
      setErroLista(mensagemDeErro(falha))
    }
  }

  function excluir(id: number) {
    if (editando?.id === id) setEditando(undefined)
    void executar(() => parcelados.excluir(id))
  }

  return (
    <Pagina titulo="Parcelados">
      <MensagemErro texto={parcelados.erro} />
      <div className={estilos.grade}>
        <div className={estilos.coluna}>
          <Card titulo={`Parcelas de ${mesSelecionado}`} tom="rosa" icone={CreditCard}>
            <div className={estilos.resumo}>
              <p className={layout.total}>
                <Money centavos={parcelados.totalNoMes} />
              </p>
              <Input
                rotulo="Mês"
                type="month"
                value={parcelados.competencia}
                onChange={(evento) => ehCompetencia(evento.target.value) && parcelados.setCompetencia(evento.target.value)}
              />
            </div>
          </Card>

          <Card titulo="Em andamento (pelo término)">
            <MensagemErro texto={erroLista} />
            {parcelados.carregado && parcelados.emAndamento.length === 0 ? (
              <Aviso>Nenhum parcelado em andamento.</Aviso>
            ) : (
              <ul className={`${layout.lista} ${estilos.itens}`}>
                {parcelados.emAndamento.map((item) => (
                  <li key={item.parcelado.id}>
                    <span>
                      {item.parcelado.descricao}
                      <span className={layout.nota}>
                        <Andamento item={item} />
                      </span>
                    </span>
                    <Money centavos={item.valorNoMes} />
                    <span className={estilos.acoesLinha}>
                      <Button variante="discreto" onClick={() => setEditando(item.parcelado)}>
                        Editar
                      </Button>
                      {item.parcelado.quitadoEm ? (
                        <Button
                          variante="discreto"
                          onClick={() => void executar(() => parcelados.quitar(item.parcelado.id, null))}
                        >
                          Desfazer quitação
                        </Button>
                      ) : (
                        <BotaoConfirmar
                          rotulo="Quitar"
                          rotuloConfirmar={`Quitar saldo em ${mesSelecionado}`}
                          onConfirmar={() =>
                            void executar(() => parcelados.quitar(item.parcelado.id, parcelados.competencia))
                          }
                        />
                      )}
                      <BotaoExcluir onConfirmar={() => excluir(item.parcelado.id)} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {parcelados.encerrados.length > 0 && (
            <Card titulo="Encerrados">
              <ul className={`${layout.lista} ${estilos.itens}`}>
                {parcelados.encerrados.map(({ parcelado, ultimaCompetencia }) => (
                  <li key={parcelado.id} className={layout.suave}>
                    <span>
                      {parcelado.descricao}
                      <span className={layout.nota}>
                        {parcelado.quitadoEm ? 'quitado' : 'terminou'} em {formatarCompetencia(ultimaCompetencia)}
                      </span>
                    </span>
                    <Money centavos={parcelado.valorTotal} />
                    <span className={estilos.acoesLinha}>
                      {parcelado.quitadoEm && (
                        <Button variante="discreto" onClick={() => void executar(() => parcelados.quitar(parcelado.id, null))}>
                          Desfazer quitação
                        </Button>
                      )}
                      <BotaoExcluir onConfirmar={() => excluir(parcelado.id)} />
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <Card titulo={editando ? `Editar “${editando.descricao}”` : 'Nova compra parcelada'}>
          <ParceladoForm
            key={editando?.id ?? 'novo'}
            parcelado={editando}
            onSalvar={parcelados.salvar}
            onCancelar={editando ? () => setEditando(undefined) : undefined}
          />
        </Card>
      </div>
    </Pagina>
  )
}
