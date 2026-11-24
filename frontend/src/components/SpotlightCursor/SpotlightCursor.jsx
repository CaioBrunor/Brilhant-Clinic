import { useEffect, useRef } from 'react'
import './SpotlightCursor.css'

// Mouse de verdade e sem "reduzir movimento": em toque o efeito não faz sentido.
const ENABLED_QUERY = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'

/**
 * Luz suave que segue o mouse (componente "spotlight-cursor" enviado pelo usuário,
 * adaptado). O original redesenhava um canvas do tamanho da tela a cada atualização do
 * monitor, mesmo com o mouse parado; aqui é um círculo de luz numa camada própria da GPU,
 * movido só por `transform` e só quando o mouse se mexe: o navegador não repinta nada.
 *
 * Vale em todo o site, inclusive no hero (pedido do usuário em 2026-11-18). Sobre áreas com
 * `data-spotlight="strong"` (o hero, que já é claro) a luz fica mais forte, para não sumir.
 * Some quando o mouse sai da janela. Não intercepta cliques.
 */
export function SpotlightCursor() {
  const spotRef = useRef(null)

  useEffect(() => {
    const spot = spotRef.current
    const media = typeof window.matchMedia === 'function' ? window.matchMedia(ENABLED_QUERY) : null
    let frameId = null
    let zoneCheckId = null
    let x = 0
    let y = 0
    let listening = false

    function place() {
      frameId = null
      spot.style.transform = `translate3d(${x}px, ${y}px, 0)`
    }

    function show(visible) {
      spot.dataset.visible = visible ? 'true' : 'false'
    }

    // Trocar a força repinta o círculo uma vez; só acontece ao cruzar a borda da área.
    function setZone(target) {
      const zone =
        target instanceof Element && target.closest('[data-spotlight="strong"]') ? 'strong' : 'normal'
      if (spot.dataset.zone !== zone) {
        spot.dataset.zone = zone
      }
    }

    // Rolando com o mouse parado, o que está sob o cursor muda: confere uma vez por quadro.
    function checkZone() {
      zoneCheckId = null
      setZone(document.elementFromPoint(x, y))
    }

    function handleScroll() {
      if (spot.dataset.visible === 'true') {
        zoneCheckId ??= requestAnimationFrame(checkZone)
      }
    }

    function handleMove(event) {
      if (event.pointerType !== 'mouse') {
        return
      }

      show(true)
      setZone(event.target)
      x = event.clientX
      y = event.clientY
      frameId ??= requestAnimationFrame(place)
    }

    // relatedTarget nulo: o mouse saiu da janela.
    function handleOut(event) {
      if (!event.relatedTarget) {
        show(false)
      }
    }

    function sync() {
      const enabled = media?.matches ?? false

      if (enabled && !listening) {
        listening = true
        window.addEventListener('pointermove', handleMove, { passive: true })
        window.addEventListener('scroll', handleScroll, { passive: true })
        document.addEventListener('pointerout', handleOut)
      } else if (!enabled && listening) {
        listening = false
        window.removeEventListener('pointermove', handleMove)
        window.removeEventListener('scroll', handleScroll)
        document.removeEventListener('pointerout', handleOut)
        show(false)
      }
    }

    sync()
    media?.addEventListener?.('change', sync)

    return () => {
      media?.removeEventListener?.('change', sync)
      window.removeEventListener('pointermove', handleMove)
      window.removeEventListener('scroll', handleScroll)
      document.removeEventListener('pointerout', handleOut)
      if (frameId !== null) {
        cancelAnimationFrame(frameId)
      }
      if (zoneCheckId !== null) {
        cancelAnimationFrame(zoneCheckId)
      }
    }
  }, [])

  return <div ref={spotRef} className="spotlight-cursor" data-visible="false" aria-hidden="true" />
}
