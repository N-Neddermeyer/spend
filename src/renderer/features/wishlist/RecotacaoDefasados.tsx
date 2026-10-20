import type { ResultadoRecotacao } from '../../../shared/schemas/wishlist'
import { Button } from '../../ui/Button'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import { AVISO_DE_CAPTCHA, itensDefasados, textoDaQueda } from './textos'
import type { FaseDaRecotacao, Recotacao } from './useRecotacao'
import estilos from './WishlistPage.module.css'

const ETAPA: Record<FaseDaRecotacao, string> = {
  verificando: 'verificando se o assistente responde',
  buscando: 'buscando ofertas',
  conferindo: 'o assistente confere as ofertas',
  salvando: 'salvando',
}

function Resultado({ resultado }: { resultado: ResultadoRecotacao }) {
  if (resultado.tipo === 'sem-ollama')
    return <MensagemErro texto={`Nada foi re-cotado: o assistente não respondeu (${resultado.motivo})`} />
  if (resultado.itens.length === 0) return <Aviso>Nenhuma cotação defasada para re-cotar.</Aviso>
  return (
    <>
      <Aviso>Re-cotação concluída:</Aviso>
      <ul className={`${layout.lista} ${estilos.recotados}`}>
        {resultado.itens.map(({ id, item, salva, erro, queda }) => (
          <li key={id}>
            <span>
              {item}
              <span className={layout.nota}>
                {erro && `não re-cotado: ${erro}`}
                {!erro && !salva && 'nenhuma oferta valeu; a cotação anterior continua a última'}
                {salva && (
                  <>
                    mediana <Money centavos={salva.mediana} />
                    {queda && (
                      <>
                        {' · '}
                        <strong className={estilos.queda}>{textoDaQueda(queda)}</strong>
                      </>
                    )}
                  </>
                )}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}

// Aviso de cotação defasada e "Re-cotar agora" (T-25, D44): nada roda sem clique.
export function RecotacaoDefasados({
  defasados,
  recotacao,
  bloqueado,
}: {
  defasados: string[]
  recotacao: Recotacao
  bloqueado: boolean
}) {
  const { emAndamento, etapa, resultado, erro } = recotacao
  if (!emAndamento && !resultado && !erro && defasados.length === 0) return null
  return (
    <div className={layout.formulario}>
      {emAndamento && etapa && (
        <>
          <Aviso>Re-cotando os itens defasados, um por vez: {ETAPA[etapa]}…</Aviso>
          {etapa === 'buscando' && <Aviso>{AVISO_DE_CAPTCHA}</Aviso>}
        </>
      )}
      {!emAndamento && defasados.length > 0 && (
        <div className={estilos.defasados}>
          <Aviso>{itensDefasados(defasados)}</Aviso>
          <Button disabled={bloqueado} onClick={() => void recotacao.iniciar()}>
            Re-cotar agora
          </Button>
        </div>
      )}
      <MensagemErro texto={erro} />
      {resultado && (
        <>
          <Resultado resultado={resultado} />
          <div className={layout.acoes}>
            <Button variante="discreto" onClick={recotacao.fechar}>
              Fechar
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
