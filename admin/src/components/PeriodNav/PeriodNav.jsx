import { ChevronLeft, ChevronRight } from 'lucide-react'
import { agendaContent } from '../../content/agenda.js'
import { Button } from '../Button/Button.jsx'
import './PeriodNav.css'

/**
 * Navegação de período da Agenda (docs/design-painel-administrativo.md, 6.12): seta para trás, o
 * período ("ter., 24 de nov." ou "23 a 29 de nov. de 2026"), seta para frente e o botão que volta
 * a hoje (ou a esta semana). O período fica numa região `aria-live` para a troca ser anunciada. No
 * celular a barra é fixa no topo da lista; o limite da janela da recepção desabilita a seta.
 */
export function PeriodNav({
  label,
  previousLabel,
  nextLabel,
  todayLabel,
  previousDisabled = false,
  nextDisabled = false,
  onPrevious,
  onNext,
  onToday,
}) {
  return (
    <nav className="period-nav" aria-label={agendaContent.period.label}>
      <Button variant="icon" icon={ChevronLeft} aria-label={previousLabel} disabled={previousDisabled} onClick={onPrevious} />
      <p className="period-nav__label" aria-live="polite">
        {label}
      </p>
      <Button variant="icon" icon={ChevronRight} aria-label={nextLabel} disabled={nextDisabled} onClick={onNext} />
      <Button onClick={onToday}>{todayLabel}</Button>
    </nav>
  )
}
