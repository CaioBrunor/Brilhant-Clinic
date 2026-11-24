import { useEffect, useLayoutEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'
import { useSvgId } from '../../hooks/useSvgId.js'
import { createShapeAnimator } from '../../utils/shapeAnimator.js'
import { shapeTransform } from '../../utils/shapeCycle.js'
import { SHAPES } from './shapes.js'
import './MaskedImageReveal.css'

/**
 * Imagem quadrada revelada por um recorte de formas que crescem, respiram e
 * somem em ciclo (ver utils/shapeCycle.js).
 *
 * - `shape`: 'bento', 'grid' ou 'flutes'.
 * - `restartToken`: quando muda, o ciclo recomeça do zero.
 * - `loop`: com `true`, o ciclo completo se repete (entrada, respiro, saída e
 *   pausa). Com `false`, toca só a entrada e deixa a imagem inteira e parada.
 * - `onCyclePause`: chamado uma vez por ciclo do laço, quando a pausa começa e as
 *   formas estão todas recortadas. É o momento de trocar de imagem sem aparecer.
 * - `className`: classe extra no SVG, para quem usa ajustar o tamanho no layout.
 *
 * A escala é aplicada no atributo SVG `transform` de cada forma, e não por
 * CSS: o Safari não repinta um clipPath animado por CSS.
 * Com movimento reduzido não há recorte nem animação: a imagem aparece inteira.
 * O ciclo só roda com o SVG na tela e a aba visível.
 */
export function MaskedImageReveal({
  src,
  title,
  shape,
  restartToken,
  loop,
  onCyclePause,
  className,
}) {
  const clipId = useSvgId('recorte')
  const svgRef = useRef(null)
  const clipRef = useRef(null)
  const animatorRef = useRef(null)
  const shapesRef = useRef(SHAPES[shape])
  const onCyclePauseRef = useRef(onCyclePause)
  const loopRef = useRef(loop)
  const reducedMotion = usePrefersReducedMotion()
  const shapes = SHAPES[shape]

  useEffect(() => {
    onCyclePauseRef.current = onCyclePause
    loopRef.current = loop
  }, [onCyclePause, loop])

  // Depois de o React trocar as formas, reaplica as escalas antes da pintura:
  // as peças novas nascem sem `transform` e apareceriam inteiras por um quadro.
  useLayoutEffect(() => {
    shapesRef.current = shapes
    animatorRef.current?.setCount(shapes.length)
    animatorRef.current?.refresh()
  }, [shapes])

  // O laço completo só vale enquanto a troca é automática.
  useLayoutEffect(() => {
    animatorRef.current?.setLoop(loop)
  }, [loop])

  // Escolha do usuário: o ciclo recomeça com a imagem e o recorte novos.
  useLayoutEffect(() => {
    animatorRef.current?.restart(shapesRef.current.length)
  }, [restartToken])

  useLayoutEffect(() => {
    if (reducedMotion) {
      return undefined
    }

    const svg = svgRef.current
    const animator = createShapeAnimator({
      apply(scales) {
        const pieces = shapesRef.current

        for (const [index, element] of [...clipRef.current.children].entries()) {
          const transform = shapeTransform(pieces[index].cx, pieces[index].cy, scales[index])

          // Regravar o mesmo valor faria o navegador redesenhar a imagem à toa (na pausa
          // e entre os degraus do respiro, por exemplo).
          if (element.getAttribute('transform') !== transform) {
            element.setAttribute('transform', transform)
          }
        }
      },
      onPause: () => onCyclePauseRef.current?.(),
    })
    animatorRef.current = animator
    animator.restart(shapesRef.current.length)
    animator.setLoop(loopRef.current)

    let inView = true
    let tabVisible = document.visibilityState !== 'hidden'

    function sync() {
      if (inView && tabVisible) {
        animator.start()
      } else {
        animator.stop()
      }
    }

    function handleVisibility() {
      tabVisible = document.visibilityState !== 'hidden'
      sync()
    }

    let observer = null

    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting
        sync()
      })
      observer.observe(svg)
    }

    document.addEventListener('visibilitychange', handleVisibility)
    sync()

    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', handleVisibility)
      animator.stop()
      animatorRef.current = null
    }
  }, [reducedMotion])

  return (
    <svg
      ref={svgRef}
      className={['masked-image', className].filter(Boolean).join(' ')}
      viewBox="0 0 500 500"
      role="img"
      aria-labelledby={`${clipId}-titulo`}
    >
      <title id={`${clipId}-titulo`}>{title}</title>
      {!reducedMotion && (
        <defs>
          <clipPath id={clipId} ref={clipRef} key={shape}>
            {shapes.map(({ x, y, width, height, rx }) => (
              <rect key={`${x}-${y}`} x={x} y={y} width={width} height={height} rx={rx} />
            ))}
          </clipPath>
        </defs>
      )}
      <g clipPath={reducedMotion ? undefined : `url(#${clipId})`}>
        <image href={src} width="500" height="500" preserveAspectRatio="xMidYMid slice" />
      </g>
    </svg>
  )
}
