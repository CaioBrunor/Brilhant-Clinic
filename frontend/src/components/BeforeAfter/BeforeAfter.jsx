import { ChevronsLeftRight } from 'lucide-react'
import { useRef, useState } from 'react'
import { MAX_POSITION, MIN_POSITION, positionFromKey, positionFromPointer } from './position.js'
import './BeforeAfter.css'

/**
 * Comparador de antes e depois com divisor arrastável.
 *
 * - Ponteiro: arraste (ou toque) em qualquer ponto da moldura.
 * - Teclado: setas movem o divisor; Shift + seta, PageUp e PageDown movem
 *   mais; Home e End vão aos extremos.
 *
 * O controle é um <input type="range"> invisível: teclado e leitores de tela
 * usam o slider nativo, enquanto o ponteiro é tratado pela moldura inteira.
 *
 * `before` e `after` recebem o conteúdo de cada lado (imagem ou ilustração).
 * O "antes" aparece à esquerda do divisor e o "depois", à direita.
 */
export function BeforeAfter({
  before,
  after,
  beforeLabel = 'Antes',
  afterLabel = 'Depois',
  initialPosition = 50,
  children,
}) {
  const [position, setPosition] = useState(initialPosition)
  const frameRef = useRef(null)
  const rangeRef = useRef(null)
  const draggingRef = useRef(false)

  const moveToPointer = (clientX) => {
    const next = positionFromPointer(clientX, frameRef.current.getBoundingClientRect())

    if (next !== null) {
      setPosition(next)
    }
  }

  const handlePointerDown = (event) => {
    // Só o botão principal do mouse arrasta; toque e caneta sempre arrastam.
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return
    }

    draggingRef.current = true
    // Mantém o arraste mesmo que o ponteiro saia da moldura.
    event.currentTarget.setPointerCapture(event.pointerId)
    // Depois de arrastar, as setas do teclado continuam do mesmo ponto.
    rangeRef.current.focus({ preventScroll: true })
    moveToPointer(event.clientX)
  }

  const handlePointerMove = (event) => {
    if (draggingRef.current) {
      moveToPointer(event.clientX)
    }
  }

  const handlePointerEnd = () => {
    draggingRef.current = false
  }

  // Sem isto, o clique levaria o foco para a seção ao redor (e selecionaria
  // texto ao arrastar), tirando o foco do slider.
  const keepFocusOnRange = (event) => {
    event.preventDefault()
  }

  // Passos iguais em todos os navegadores (o padrão do range varia).
  const handleKeyDown = (event) => {
    const next = positionFromKey(event.key, position, { large: event.shiftKey })

    if (next !== null) {
      event.preventDefault()
      setPosition(next)
    }
  }

  const roundedPosition = Math.round(position)

  return (
    <div
      ref={frameRef}
      className="before-after"
      // A moldura só amplia a área de arraste para mouse e toque; o controle
      // acessível é o <input type="range"> logo abaixo.
      role="presentation"
      // Estilo inline justificado: a posição muda a cada movimento do
      // ponteiro e chega ao CSS por uma variável.
      style={{ '--before-after-position': `${position}%` }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onMouseDown={keepFocusOnRange}
    >
      {/* Cada rótulo pertence à sua camada e some junto com ela. */}
      <div className="before-after__layer">
        <div className="before-after__media">{after}</div>
        <span className="before-after__label before-after__label--after">{afterLabel}</span>
      </div>
      <div className="before-after__layer before-after__layer--before">
        <div className="before-after__media">{before}</div>
        <span className="before-after__label before-after__label--before">{beforeLabel}</span>
      </div>

      <input
        ref={rangeRef}
        className="before-after__range"
        type="range"
        min={MIN_POSITION}
        max={MAX_POSITION}
        step="1"
        value={roundedPosition}
        aria-label="Divisor entre antes e depois"
        aria-valuetext={`${roundedPosition}% da imagem mostra o antes`}
        onChange={(event) => setPosition(Number(event.target.value))}
        onKeyDown={handleKeyDown}
      />
      <div className="before-after__divider" aria-hidden="true">
        <span className="before-after__handle">
          <ChevronsLeftRight strokeWidth={1.75} />
        </span>
      </div>

      {children}
    </div>
  )
}
