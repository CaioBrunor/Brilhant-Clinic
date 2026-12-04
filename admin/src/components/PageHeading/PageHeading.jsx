import { useContext, useEffect, useRef } from 'react'
import { appContent } from '../../content/app.js'
import { StaffAuthContext } from '../../contexts/staffAuthContext.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import './PageHeading.css'

/**
 * O `h1` da tela: um por tela. Ao abrir a tela, recebe o foco (`tabIndex={-1}`, sem anel):
 * quem usa leitor de tela ouve o nome da nova tela, e o teclado recomeça daqui. Também
 * define o título da aba ("Minha conta · Painel Brilhant Clinic").
 *
 * Com sessão, a linha pequena acima do título diz quem está nela, "Brunna Emanuelly ·
 * Proprietária" (docs/design-painel-administrativo.md, 0.9): é o nome e o perfil que ficavam no
 * rodapé da barra lateral, no lugar do "Bem-vinda" da referência. Sem sessão (erro de rota), não
 * aparece. O contexto é lido direto: a tela de erro fica fora do provider em alguns testes.
 */
export function PageHeading({ title, children, className }) {
  const ref = useRef(null)
  const staff = useContext(StaffAuthContext)?.staff
  const text = title ?? (typeof children === 'string' ? children : undefined)

  useDocumentTitle(text)

  useEffect(() => {
    ref.current?.focus()
  }, [])

  return (
    <div className="page-heading">
      {staff && (
        <p className="page-heading__greeting">
          {staff.name} · {appContent.roles[staff.role]}
        </p>
      )}
      <h1 ref={ref} id="titulo" className={className} tabIndex={-1}>
        {children}
      </h1>
    </div>
  )
}
