import { useState, type FormEvent } from 'react'
import { ehCompetencia, formatarCompetencia, formatarData } from '../../../core/competencia'
import { parseReais } from '../../../core/money'
import type { DetalheRenda } from '../../../shared/schemas/renda'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import { Money } from '../../ui/Money'
import { Pagina } from '../../ui/Pagina'
import estilos from './RendaPage.module.css'
import { useRenda } from './useRenda'

function mensagemDe(falha: unknown): string {
  return falha instanceof Error ? falha.message : String(falha)
}

function Detalhe({ detalhe }: { detalhe: DetalheRenda }) {
  if (detalhe.status === 'sem-renda') return <p className={estilos.aviso}>Nenhum salário vigente neste mês.</p>
  if (detalhe.status === 'sem-tabela')
    return <p className={estilos.aviso}>Não há tabela de {detalhe.tipo} vigente neste mês.</p>

  const { irrf } = detalhe
  return (
    <dl className={estilos.linhas}>
      <dt>Salário bruto</dt>
      <dd>
        <Money centavos={detalhe.salarioBruto} />
      </dd>
      <dt>INSS</dt>
      <dd>
        − <Money centavos={detalhe.inss} />
      </dd>
      <dt>
        IRRF
        <span className={estilos.nota}>
          {irrf.deducaoAplicada === 'simplificada' ? 'desconto simplificado' : 'deduções legais'}
          {irrf.reducao > 0 && (
            <>
              {' · '}tabela <Money centavos={irrf.impostoTabela} /> − redução <Money centavos={irrf.reducao} />
            </>
          )}
        </span>
      </dt>
      <dd>
        − <Money centavos={irrf.irrf} />
      </dd>
      <dt className={estilos.total}>Líquido</dt>
      <dd className={estilos.total}>
        <Money centavos={detalhe.liquido} />
      </dd>
    </dl>
  )
}

export default function RendaPage() {
  const renda = useRenda()
  const [valor, setValor] = useState('')
  const [vigenteDesde, setVigenteDesde] = useState('')
  const [erroForm, setErroForm] = useState<string>()
  const [erroValor, setErroValor] = useState<string>()
  const [dependentes, setDependentes] = useState<string>()
  const [erroDependentes, setErroDependentes] = useState<string>()
  const [erroHistorico, setErroHistorico] = useState<string>()
  const [confirmandoExclusao, setConfirmandoExclusao] = useState<number>()

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    setErroForm(undefined)
    let salarioBruto: number
    try {
      salarioBruto = parseReais(valor)
      setErroValor(undefined)
    } catch {
      setErroValor('Informe um valor como 6.000,00')
      return
    }
    try {
      await renda.salvar({ salarioBruto, vigenteDesde })
      setValor('')
      setVigenteDesde('')
    } catch (falha) {
      setErroForm(mensagemDe(falha))
    }
  }

  async function salvarDependentes(evento: FormEvent) {
    evento.preventDefault()
    if (dependentes === undefined) return
    if (dependentes.trim() === '') {
      setErroDependentes('Informe a quantidade (0 se não houver)')
      return
    }
    try {
      await renda.definirDependentes(Number(dependentes))
      setDependentes(undefined)
      setErroDependentes(undefined)
    } catch (falha) {
      setErroDependentes(mensagemDe(falha))
    }
  }

  // Confirmação dentro da página: o window.confirm nativo do Electron no Windows
  // deixa os campos sem receber teclado depois de fechado.
  async function excluir(id: number) {
    setConfirmandoExclusao(undefined)
    try {
      await renda.excluir(id)
      setErroHistorico(undefined)
    } catch (falha) {
      setErroHistorico(mensagemDe(falha))
    }
  }

  return (
    <Pagina titulo="Renda">
      {renda.erro && (
        <p role="alert" className={estilos.erro}>
          {renda.erro}
        </p>
      )}
      <div className={estilos.grade}>
        <Card titulo={`Detalhe de ${formatarCompetencia(renda.competencia)}`}>
          <div className={estilos.seletorMes}>
            <Input
              rotulo="Mês"
              type="month"
              value={renda.competencia}
              onChange={(evento) => ehCompetencia(evento.target.value) && renda.setCompetencia(evento.target.value)}
            />
          </div>
          {renda.detalhe && <Detalhe detalhe={renda.detalhe} />}
        </Card>

        <div className={estilos.coluna}>
          <Card titulo="Novo salário ou reajuste">
            <form className={estilos.formulario} onSubmit={salvar}>
              <Input
                rotulo="Salário bruto (R$)"
                inputMode="decimal"
                placeholder="6.000,00"
                value={valor}
                onChange={(evento) => setValor(evento.target.value)}
                erro={erroValor}
                required
              />
              <Input
                rotulo="Vigente desde"
                type="date"
                value={vigenteDesde}
                onChange={(evento) => setVigenteDesde(evento.target.value)}
                required
              />
              {erroForm && (
                <p role="alert" className={estilos.erro}>
                  {erroForm}
                </p>
              )}
              <Button type="submit">Salvar</Button>
            </form>
          </Card>

          <Card titulo="Dependentes no IRRF">
            <form className={estilos.formulario} onSubmit={salvarDependentes}>
              <Input
                rotulo="Quantidade"
                type="number"
                min={0}
                max={30}
                value={dependentes ?? renda.dependentes}
                onChange={(evento) => setDependentes(evento.target.value)}
                erro={erroDependentes}
              />
              <Button type="submit" disabled={dependentes === undefined}>
                Salvar
              </Button>
            </form>
          </Card>
        </div>

        <Card titulo="Histórico">
          {erroHistorico && (
            <p role="alert" className={estilos.erro}>
              {erroHistorico}
            </p>
          )}
          {renda.historico.length === 0 ? (
            <p className={estilos.aviso}>Nenhum salário cadastrado.</p>
          ) : (
            <ul className={estilos.historico}>
              {renda.historico.map((registro) => (
                <li key={registro.id}>
                  <span>desde {formatarData(registro.vigenteDesde)}</span>
                  <Money centavos={registro.salarioBruto} />
                  {confirmandoExclusao === registro.id ? (
                    <span className={estilos.confirmacao}>
                      <Button onClick={() => void excluir(registro.id)}>Confirmar exclusão</Button>
                      <Button variante="discreto" onClick={() => setConfirmandoExclusao(undefined)}>
                        Cancelar
                      </Button>
                    </span>
                  ) : (
                    <Button variante="discreto" onClick={() => setConfirmandoExclusao(registro.id)}>
                      Excluir
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Pagina>
  )
}
