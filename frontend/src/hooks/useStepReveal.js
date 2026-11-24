import { useEffect, useRef } from 'react'

const ARROW_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

// Folga entre o cabeçalho fixo e o topo do painel para ele contar como "à vista".
const HEADER_GAP_PX = 8

// `--header-height` em pixels (o token está em rem).
function headerHeightPx() {
  const root = document.documentElement
  const value = getComputedStyle(root).getPropertyValue('--header-height').trim()
  const amount = Number.parseFloat(value)

  if (Number.isNaN(amount)) {
    return 0
  }

  return value.endsWith('rem') ? amount * Number.parseFloat(getComputedStyle(root).fontSize) : amount
}

/**
 * Revelação dos passos do agendamento: quando a quantidade de passos revelados SOBE (nunca na
 * montagem, nunca ao trocar uma escolha já feita), leva o foco ao título do passo novo e rola
 * até o painel dele se for preciso.
 *
 * - Foco no `<h2>` (sem rolar: a rolagem é só a de baixo), para o leitor de tela anunciar o passo
 *   e o Tab seguinte cair no primeiro controle dele. Exceção: se a escolha foi feita com seta
 *   num grupo de rádios (a seta já escolhe), o foco não sai do grupo, no meio da navegação
 *   (WCAG 3.2.2); quem usa leitor de tela é avisado pela região viva do resumo da ação.
 * - Rolagem só se o topo do painel não estiver na metade de cima da janela, abaixo do cabeçalho
 *   fixo (no desktop de três colunas o passo novo já está ao lado). Suave, exceto com
 *   `prefers-reduced-motion: reduce`, quando é um salto.
 *
 * `titleRefs[i]` é o título do passo i + 2 (o primeiro passo nunca é revelado); `lastKeyRef.current` guarda a última tecla do
 * formulário (nulo depois de um toque ou clique).
 */
export function useStepReveal(revealedCount, { titleRefs, lastKeyRef }) {
  const previous = useRef(revealedCount)

  useEffect(() => {
    const grew = revealedCount > previous.current
    previous.current = revealedCount

    if (!grew) {
      return
    }

    const title = titleRefs[revealedCount - 2]?.current

    if (!title) {
      return
    }

    if (!ARROW_KEYS.has(lastKeyRef.current)) {
      title.focus({ preventScroll: true })
    }

    const panel = title.closest('.step')
    const { top } = panel.getBoundingClientRect()

    if (top < headerHeightPx() + HEADER_GAP_PX || top > window.innerHeight * 0.5) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      panel.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
    }
  }, [revealedCount, titleRefs, lastKeyRef])
}
