import { useState } from 'react'

const clamp = (value, last) => Math.min(Math.max(value, 0), last)

/**
 * O dia (ou mês) ativo de um gráfico, por mouse, toque e teclado (docs/design-painel-administrativo.md,
 * 14.10). `count` é quantos pontos o gráfico tem; `indexFromX` converte a posição horizontal (em px,
 * dentro da área) no ponto mais próximo; `pageStep` é o salto de PageUp e PageDown (0 = sem salto).
 *
 * Em repouso nada está ativo e o gráfico mostra o último ponto (`shown`). O mouse ativa ao passar e
 * desativa ao sair; o toque fica no último ponto tocado; Esc volta ao último. `announced` só muda por
 * tecla: é o que a região `aria-live` lê (nunca a cada movimento do mouse).
 */
export function useChartCursor({ count, indexFromX, pageStep = 0 }) {
  const last = count - 1
  const [active, setActive] = useState(null)
  const [announced, setAnnounced] = useState(null)
  const shown = active === null ? last : clamp(active, last)

  function moveTo(index) {
    const next = clamp(index, last)
    setActive(next)
    setAnnounced(next)
  }

  function onKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const targets = {
      ArrowLeft: shown - 1,
      ArrowRight: shown + 1,
      Home: 0,
      End: last,
      PageUp: pageStep > 0 ? shown - pageStep : null,
      PageDown: pageStep > 0 ? shown + pageStep : null,
    }

    if (event.key === 'Escape') {
      setActive(null)
      setAnnounced(last)
    } else if (targets[event.key] != null) {
      moveTo(targets[event.key])
    } else {
      return
    }

    event.preventDefault()
  }

  function pointAt(event) {
    const { left } = event.currentTarget.getBoundingClientRect()

    setActive(clamp(indexFromX(event.clientX - left), last))
  }

  return {
    shown,
    active,
    announced,
    handlers: {
      onKeyDown,
      onPointerDown: pointAt,
      onPointerMove: pointAt,
      // O toque fica no último ponto tocado; só o mouse volta ao repouso ao sair.
      onPointerLeave: (event) => {
        if (event.pointerType === 'mouse') {
          setActive(null)
        }
      },
    },
  }
}
