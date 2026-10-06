import { Wallet } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ehCompetencia, formatarCompetencia, formatarData } from '../../../core/competencia'
import { parseReais } from '../../../core/money'
import type { DetalheRenda } from '../../../shared/schemas/renda'
import { mensagemDeErro } from '../../app/api'
import { BotaoExcluir } from '../../ui/BotaoExcluir'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { Input } from '../../ui/Input'
import { Money } from '../../ui/Money'
import { Pagina } from '../../ui/Pagina'
import estilos from './RendaPage.module.css'
import { useRenda } from './useRenda'

function Detalhe({ detalhe }: { detalhe: DetalheRenda }) {
  const mesTrabalhado = formatarCompetencia(detalhe.competenciaDoSalario)
  if (detalhe.aviso?.tipo === 'sem-renda') return <Aviso>Nenhum salário vigente em {mesTrabalhado}.</Aviso>
  if (detalhe.aviso?.tipo === 'sem-tabela')
    return <Aviso>Não há tabela de {detalhe.aviso.imposto} vigente para o salário de {mesTrabalhado}.</Aviso>
  if (!detalhe.salario) return null

  const { salario } = detalhe
  const { irrf } = salario
  return (
    <dl className={estilos.linhas}>
      <dt>
        Salário bruto
        <span className={estilos.nota}>trabalhado em {mesTrabalhado}</span>
      </dt>
      <dd>
        <Money centavos={salario.salarioBruto} />
      </dd>
      <dt>INSS</dt>
      <dd>
        − <Money centavos={salario.inss} />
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
        <Money centavos={salario.liquido} />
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
      setErroForm(mensagemDeErro(falha))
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
      setErroDependentes(mensagemDeErro(falha))
    }
  }

  async function excluir(id: number) {
    try {
      await renda.excluir(id)
      setErroHistorico(undefined)
    } catch (falha) {
      setErroHistorico(mensagemDeErro(falha))
    }
  }

  return (
    <Pagina titulo="Renda">
      <MensagemErro texto={renda.erro} />
      <div className={estilos.grade}>
        <Card titulo={`Recebido em ${formatarCompetencia(renda.competencia)}`} tom="menta" icone={Wallet}>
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
              <MensagemErro texto={erroForm} />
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
          <MensagemErro texto={erroHistorico} />
          {renda.historico.length === 0 ? (
            <Aviso>Nenhum salário cadastrado.</Aviso>
          ) : (
            <ul className={estilos.historico}>
              {renda.historico.map((registro) => (
                <li key={registro.id}>
                  <span>desde {formatarData(registro.vigenteDesde)}</span>
                  <Money centavos={registro.salarioBruto} />
                  <BotaoExcluir onConfirmar={() => void excluir(registro.id)} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </Pagina>
  )
}
