import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import './PatientPage.css'

/**
 * Corpo das páginas da área do paciente: título da aba, h1, texto de apoio e o conteúdo.
 * `patient-panel` organiza o conteúdo de um painel (a aparência de vidro vem do `glass-card`);
 * `patient-enter` (com `--1` a `--4`) faz a entrada em sequência, uma vez ao montar.
 */
export function PatientPage({ title, intro, children }) {
  useDocumentTitle(title)

  return (
    <div className="patient-page">
      <header className="patient-page__header patient-enter">
        <h1 className="patient-page__title">{title}</h1>
        {intro && <p className="patient-page__intro">{intro}</p>}
      </header>
      {children}
    </div>
  )
}
