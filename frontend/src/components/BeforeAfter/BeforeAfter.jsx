import { useEffect, useId, useRef } from 'react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.js'
import { createBeforeAfterController } from './beforeAfterController.js'
import { INITIAL_POSITION } from './motion.js'
import { MAX_POSITION, MIN_POSITION } from './position.js'
import './BeforeAfter.css'

/**
 * Comparador de antes e depois com divisor arrastável na horizontal.
 *
 * - Ponteiro: arraste (ou toque) a foto ou a escala logo abaixo dela. O fio do divisor desce da
 *   foto e vira a agulha da escala; nada fica sobre o rosto.
 * - Teclado: o controle é um <input type="range"> invisível. Setas movem 2%; Shift + seta, PageUp
 *   e PageDown movem 10%; Home e End vão aos extremos.
 * - "Antes" e "Depois" são botões: levam o divisor ao extremo correspondente.
 * - Na primeira vez que a foto aparece, o divisor faz uma varredura curta para mostrar o gesto.
 *
 * O movimento fica em `beforeAfterController.js`, sem re-render por quadro. O "antes" aparece à
 * esquerda do divisor e o "depois", à direita. Todos os textos vêm de `copy` (conteúdo da página):
 * `beforeLabel`, `afterLabel`, `beforeAction`, `afterAction`, `slider`, `description` e `valueText`.
 */
export function BeforeAfter({ before, after, copy }) {
  const rootRef = useRef(null)
  const frameRef = useRef(null)
  const rangeRef = useRef(null)
  const controllerRef = useRef(null)
  const reducedMotion = usePrefersReducedMotion()
  const reducedMotionRef = useRef(reducedMotion)
  const descriptionId = useId()

  // O controlador lê a preferência a cada uso, então ela fica numa ref e não recria o controlador.
  useEffect(() => {
    reducedMotionRef.current = reducedMotion
  }, [reducedMotion])

  useEffect(() => {
    const controller = createBeforeAfterController({
      root: rootRef.current,
      frame: frameRef.current,
      range: rangeRef.current,
      isReducedMotion: () => reducedMotionRef.current,
      valueText: copy.valueText,
    })

    controllerRef.current = controller

    return () => {
      controller.destroy()
      controllerRef.current = null
    }
  }, [copy.valueText])

  // Sem isto, o clique levaria o foco para a seção ao redor (e selecionaria texto ao arrastar),
  // tirando o foco do slider.
  const keepFocusOnRange = (event) => {
    if (event.target.closest('[data-grip]')) {
      event.preventDefault()
    }
  }

  return (
    <div
      ref={rootRef}
      className="before-after"
      // A raiz só amplia a área de arraste para mouse e toque (foto e escala); o controle
      // acessível é o <input type="range"> logo abaixo.
      role="presentation"
      onPointerDown={(event) => controllerRef.current?.pointerDown(event)}
      onPointerMove={(event) => controllerRef.current?.pointerMove(event)}
      onPointerUp={(event) => controllerRef.current?.pointerUp(event)}
      onPointerCancel={(event) => controllerRef.current?.pointerUp(event)}
      onLostPointerCapture={(event) => controllerRef.current?.pointerUp(event)}
      onMouseDown={keepFocusOnRange}
      onDragStart={(event) => event.preventDefault()}
    >
      <div ref={frameRef} className="before-after__frame" data-grip>
        <div className="before-after__after">{after}</div>
        <div className="before-after__sheet">
          <div className="before-after__sheet-image">{before}</div>
        </div>
      </div>

      <input
        ref={rangeRef}
        className="before-after__range"
        type="range"
        min={MIN_POSITION}
        max={MAX_POSITION}
        step="1"
        defaultValue={INITIAL_POSITION}
        aria-label={copy.slider}
        aria-valuetext={copy.valueText(INITIAL_POSITION, MAX_POSITION - INITIAL_POSITION)}
        aria-describedby={descriptionId}
        // VoiceOver e TalkBack mudam o valor sem teclas: o evento leva a foto junto. O onChange do
        // React cobre os eventos input e change do slider.
        onChange={(event) => controllerRef.current?.setPosition(Number(event.target.value))}
        onKeyDown={(event) => controllerRef.current?.keyDown(event)}
      />
      <p id={descriptionId} className="visually-hidden">
        {copy.description}
      </p>

      <div className="before-after__ruler" data-grip aria-hidden="true">
        <div className="before-after__ticks" />
        <div className="before-after__near">
          <div className="before-after__near-ticks" />
        </div>
        <div className="before-after__needle" />
      </div>

      <div className="before-after__legend">
        <button
          type="button"
          className="before-after__label before-after__label--before"
          aria-label={copy.beforeAction}
          onClick={() => controllerRef.current?.goTo(MAX_POSITION)}
        >
          <span className="before-after__word">{copy.beforeLabel}</span>
        </button>
        <button
          type="button"
          className="before-after__label before-after__label--after"
          aria-label={copy.afterAction}
          onClick={() => controllerRef.current?.goTo(MIN_POSITION)}
        >
          <span className="before-after__word">{copy.afterLabel}</span>
        </button>
      </div>
    </div>
  )
}
