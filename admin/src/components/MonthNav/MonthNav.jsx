import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { financeContent } from '../../content/finance.js'
import { formatMonthTitle, shiftMonthKey } from '../../utils/clinicDate.js'
import { Button } from '../Button/Button.jsx'
import './MonthNav.css'

/**
 * Seletor de mês (docs/design-painel-administrativo.md, 6.12): seta para trás, o mês por extenso
 * ("novembro de 2026", numa região `aria-live` para a troca ser anunciada) e seta para frente.
 * Mês futuro não é oferecido: no mês `max`, "Próximo mês" fica desabilitado. Se o botão usado ficar
 * desabilitado, o foco vai ao outro, para não se perder.
 */
export function MonthNav({ month, max, onChange }) {
  const previous = useRef(null)
  // O navegador pode tirar o foco de um botão que acabou de ficar desabilitado: por isso o clique
  // anota que o botão "Próximo mês" estava em uso, em vez de olhar `document.activeElement` depois.
  const usedNext = useRef(false)
  const nextDisabled = month >= max

  useEffect(() => {
    if (nextDisabled && usedNext.current) {
      previous.current.focus()
    }

    usedNext.current = false
  }, [nextDisabled, month])

  return (
    <nav className="month-nav" aria-label={financeContent.month.label}>
      <Button
        ref={previous}
        variant="icon"
        icon={ChevronLeft}
        aria-label={financeContent.month.previous}
        onClick={() => onChange(shiftMonthKey(month, -1))}
      />
      <p className="month-nav__label" aria-live="polite">
        {formatMonthTitle(month)}
      </p>
      <Button
        variant="icon"
        icon={ChevronRight}
        aria-label={financeContent.month.next}
        disabled={nextDisabled}
        onClick={() => {
          usedNext.current = true
          onChange(shiftMonthKey(month, 1))
        }}
      />
    </nav>
  )
}
