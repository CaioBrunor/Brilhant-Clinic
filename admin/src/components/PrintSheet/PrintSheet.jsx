import { ArrowLeft, Printer, ShieldAlert } from 'lucide-react'
import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { anamnesisContent } from '../../content/anamnesis.js'
import { Button } from '../Button/Button.jsx'
import './PrintSheet.css'

const content = anamnesisContent.print

/**
 * Casca das duas folhas de impressão (docs/design-painel-administrativo.md, 19.7), FORA da casca do painel: uma
 * barra de ferramentas que não imprime ("Voltar", "Imprimir" e os avisos) e a folha. O "Imprimir" é um botão: a
 * caixa de impressão nunca abre sozinha.
 *
 * `backTo` é para onde "Voltar" leva quando a folha foi aberta direto pelo endereço ou numa aba nova (sem histórico
 * dentro do painel): `navigate(-1)` sairia do painel. Com histórico, volta à tela de onde a pessoa veio.
 *
 * `documentTitle` é o título do documento, que o navegador guarda no histórico e sugere como nome do PDF. Por
 * regra de segurança (computador compartilhado), ele NUNCA leva o nome do paciente: só o modelo e, na preenchida,
 * a data. O título anterior volta ao sair. `withHealthData` liga o aviso de que a folha tem dados de saúde.
 */
export function PrintSheet({ documentTitle, backTo, withHealthData = false, children }) {
  const navigate = useNavigate()
  // A primeira entrada do histórico do roteador tem a chave 'default': antes dela não há tela do painel.
  const hasHistory = useLocation().key !== 'default'

  useEffect(() => {
    const previous = document.title
    document.title = documentTitle

    return () => {
      document.title = previous
    }
  }, [documentTitle])

  return (
    <div className="print-sheet">
      <div className="print-sheet__toolbar">
        <div className="print-sheet__buttons">
          <Button variant="ghost" icon={ArrowLeft} onClick={() => (hasHistory ? navigate(-1) : navigate(backTo, { replace: true }))}>
            {content.back}
          </Button>
          <Button variant="primary" icon={Printer} onClick={() => window.print()}>
            {content.print}
          </Button>
        </div>
        <p className="print-sheet__hint">{content.pdfHint}</p>
        {withHealthData && (
          <p className="print-sheet__warning">
            <ShieldAlert className="print-sheet__warning-icon" aria-hidden="true" strokeWidth={1.75} />
            <span>
              {content.healthWarning} {content.pdfWarning}
            </span>
          </p>
        )}
      </div>
      <main className="print-sheet__page" id="conteudo">
        {children}
      </main>
    </div>
  )
}
