/** Variáveis do brilho: posição do ponteiro em pixels (x, y) e como proporção da janela (xp, yp). */
export function pointerToGlowVars(clientX, clientY, width, height) {
  const ratio = (value, total) => (total > 0 ? String(Number((value / total).toFixed(3))) : '0')

  return {
    x: String(clientX),
    y: String(clientY),
    xp: ratio(clientX, width),
    yp: ratio(clientY, height),
  }
}

/**
 * Um único ouvinte de `pointermove` para todos os cards de brilho.
 *
 * As variáveis são gravadas no próprio card (uma vez por quadro), e só nos
 * cards que estão na tela: gravar no elemento raiz recalcularia o estilo da
 * página inteira a cada movimento. O ouvinte só existe enquanto houver algum
 * card visível. `createObserver(callback)` cria o IntersectionObserver; sem ele
 * (null), todos os cards contam como visíveis.
 *
 * `attach(card)` devolve a função que solta o card.
 */
export function createGlowTracker({ target, viewport, requestFrame, cancelFrame, createObserver }) {
  const attached = new Set()
  const visible = new Set()
  let observer = null
  let listening = false
  let frameId = null
  let latest = null

  function writeVars(card) {
    if (!latest) {
      return
    }

    const { width, height } = viewport()
    const vars = pointerToGlowVars(latest.clientX, latest.clientY, width, height)

    for (const [name, value] of Object.entries(vars)) {
      card.style.setProperty(`--${name}`, value)
    }
  }

  function flush() {
    frameId = null
    visible.forEach(writeVars)
  }

  function handlePointerMove(event) {
    latest = { clientX: event.clientX, clientY: event.clientY }

    if (frameId === null) {
      frameId = requestFrame(flush)
    }
  }

  function syncListener() {
    if (visible.size > 0 && !listening) {
      listening = true
      target.addEventListener('pointermove', handlePointerMove, { passive: true })
    } else if (visible.size === 0 && listening) {
      listening = false
      target.removeEventListener('pointermove', handlePointerMove)

      if (frameId !== null) {
        cancelFrame(frameId)
        frameId = null
      }
    }
  }

  function handleEntries(entries) {
    for (const { target: card, isIntersecting } of entries) {
      if (isIntersecting && attached.has(card)) {
        visible.add(card)
        writeVars(card)
      } else {
        visible.delete(card)
      }
    }

    syncListener()
  }

  return {
    attach(card) {
      attached.add(card)

      if (createObserver) {
        observer ??= createObserver(handleEntries)
        observer.observe(card)
      } else {
        visible.add(card)
      }

      syncListener()

      return () => {
        if (!attached.delete(card)) {
          return
        }

        visible.delete(card)
        observer?.unobserve(card)

        if (attached.size === 0) {
          observer?.disconnect()
          observer = null
        }

        syncListener()
      }
    },
  }
}
