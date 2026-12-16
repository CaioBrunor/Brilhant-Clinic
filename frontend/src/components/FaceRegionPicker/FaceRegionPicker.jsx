import { Check } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { schedulingContent } from '../../content/scheduling.js'
import { useMediaQuery } from '../../hooks/useMediaQuery.js'
import {
  describeAnnouncement,
  describeRegionPrice,
  summarizeRegions,
} from '../../utils/faceRegions.js'
import { formatPrice } from '../../utils/formatPrice.js'
import { FaceMap } from '../FaceMap/FaceMap.jsx'
import { FACE_MAP_REGIONS, FACE_MAP_SIZE } from '../FaceMap/faceMapArt.js'
import './FaceRegionPicker.css'

const content = schedulingContent.faceRegions

// Quanto tempo o aviso "não está disponível" fica sob o rosto.
const BLOCKED_NOTICE_MS = 4000

// No toque não há hover: o nome da região tocada fica sobre o rosto por este tempo.
const TOUCH_LABEL_MS = 1800

// Posição da âncora da região em porcentagem do rosto (o valor vem da arte, não existe como classe).
const percent = (value, total) => `${(value / total) * 100}%`

/**
 * Nome da região ativa, sobre a âncora dela (a posição vem da arte). Perto da borda do rosto, o
 * rótulo é empurrado para dentro do quadro: o rosto é estreito no celular e o nome, numa linha só,
 * passaria da borda do cartão. Sem medida (sem layout), fica centrado na âncora.
 */
function FaceLabel({ region, stageRef }) {
  const labelRef = useRef(null)
  const [shiftPx, setShiftPx] = useState(0)
  const { anchor, name, placement } = region

  useLayoutEffect(() => {
    const stageWidth = stageRef.current.clientWidth
    const half = labelRef.current.offsetWidth / 2

    if (!stageWidth) {
      return
    }

    const anchorPx = (anchor.x / FACE_MAP_SIZE.width) * stageWidth
    const clamped = Math.min(Math.max(anchorPx, half), stageWidth - half)

    setShiftPx(clamped - anchorPx)
  }, [anchor.x, stageRef])

  const left = percent(anchor.x, FACE_MAP_SIZE.width)

  return (
    <span
      ref={labelRef}
      className="face-map__label"
      aria-hidden="true"
      data-placement={placement}
      style={{
        left: shiftPx === 0 ? left : `calc(${left} + ${shiftPx}px)`,
        top: percent(anchor.y, FACE_MAP_SIZE.height),
      }}
    >
      {name}
    </span>
  )
}

function Total({ summary, deferred }) {
  if (deferred) {
    return (
      <dl className="face-map__total">
        <dt className="face-map__total-term">{content.total}</dt>
        <dd className="face-map__total-value face-map__total-value--pending">{content.totalDeferred}</dd>
      </dl>
    )
  }

  if (summary.count === 0) {
    return <p className="face-map__total face-map__total--empty">{content.none}</p>
  }

  const pending = summary.totalCents === null

  return (
    <dl className="face-map__total">
      <dt className="face-map__total-term">{content.total}</dt>
      <dd
        // A troca do texto reinicia o fade curto do CSS.
        key={summary.totalCents ?? 'pending'}
        className={
          pending ? 'face-map__total-value face-map__total-value--pending' : 'face-map__total-value'
        }
      >
        {pending ? content.priceToConfirm : formatPrice(summary.totalCents)}
      </dd>
      {!pending && summary.unpricedCount > 0 && (
        <dd className="face-map__total-note">{content.unpriced(summary.unpricedCount)}</dd>
      )}
    </dl>
  )
}

/**
 * Escolha das regiões do rosto para um procedimento (docs/design-area-do-paciente.md, 4.12). A
 * lista de caixas é o controle principal, acessível por teclado e leitor de tela; o rosto é um
 * atalho de mouse e toque que mexe nas mesmas caixas (a escolha vive num lugar só: `choice`).
 * "Prefiro decidir na consulta" exclui as regiões, e uma região escolhida desmarca a decisão.
 * O total é informativo: só soma as regiões com preço, e o servidor copia o preço dele ao
 * registrar o pedido. `regions`: `[{ key, label, priceCents }]` ligadas ao procedimento.
 */
export function FaceRegionPicker({ regions, serviceName, choice, onChange }) {
  const baseId = useId()
  const [activeKey, setActiveKey] = useState(null)
  const [blockedKey, setBlockedKey] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  const touch = useMediaQuery('(hover: none)')
  const touchTimer = useRef(null)
  const stageRef = useRef(null)

  const availableKeys = regions.map((region) => region.key)
  const summary = summarizeRegions(regions, choice.keys)

  useEffect(() => {
    if (!blockedKey) {
      return undefined
    }

    const timer = setTimeout(() => setBlockedKey(null), BLOCKED_NOTICE_MS)

    return () => clearTimeout(timer)
  }, [blockedKey])

  useEffect(() => () => clearTimeout(touchTimer.current), [])

  function activate(key) {
    setActiveKey(key)

    if (key) {
      setBlockedKey(null)
    }
  }

  function toggleRegion(key) {
    const region = regions.find((item) => item.key === key)
    const wasChosen = choice.keys.includes(key)
    const keys = wasChosen ? choice.keys.filter((item) => item !== key) : [...choice.keys, key]

    onChange({ keys, deferred: wasChosen ? choice.deferred : false })
    setAnnouncement(
      describeAnnouncement({
        type: wasChosen ? 'removed' : 'chosen',
        label: region.label,
        after: summarizeRegions(regions, keys),
        clearedDeferred: !wasChosen && choice.deferred,
      }),
    )
  }

  // Tocar no rosto escolhe e, sem hover, mostra o nome por um instante (ou até tocar em outra).
  function toggleFromFace(key) {
    toggleRegion(key)

    if (touch) {
      clearTimeout(touchTimer.current)
      touchTimer.current = setTimeout(() => setActiveKey(null), TOUCH_LABEL_MS)
    }
  }

  function toggleDeferred() {
    const deferred = !choice.deferred

    onChange({ keys: deferred ? [] : choice.keys, deferred })
    setAnnouncement(
      describeAnnouncement({
        type: deferred ? 'deferred' : 'deferred-removed',
        clearedRegions: deferred && choice.keys.length > 0,
      }),
    )
  }

  const activeRegion = availableKeys.includes(activeKey) ? FACE_MAP_REGIONS[activeKey] : null

  function caption() {
    if (blockedKey) {
      return content.unavailable(FACE_MAP_REGIONS[blockedKey].name, serviceName)
    }

    const active = regions.find((region) => region.key === activeKey)

    if (!active) {
      return content.instruction
    }

    return (
      <>
        <span className="face-map__caption-name">{active.label}</span> ·{' '}
        {describeRegionPrice(active.priceCents)}
      </>
    )
  }

  return (
    <div className="face-map">
      <figure className="face-map__figure" aria-hidden="true">
        <div ref={stageRef} className="face-map__stage">
          <FaceMap
            availableKeys={availableKeys}
            selectedKeys={choice.keys}
            activeKey={activeKey}
            onToggle={toggleFromFace}
            onBlocked={setBlockedKey}
            onActivate={activate}
          />
          {activeRegion && <FaceLabel key={activeKey} region={activeRegion} stageRef={stageRef} />}
        </div>
        <figcaption className="face-map__caption">{caption()}</figcaption>
      </figure>

      <div className="face-map__controls">
        <fieldset className="face-map__list">
          <legend className="face-map__legend">{content.legend}</legend>
          <ul className="face-map__options" role="list">
            {regions.map((region) => {
              const nameId = `${baseId}-${region.key}-name`
              const priceId = `${baseId}-${region.key}-price`
              const noteId = `${baseId}-${region.key}-note`
              const note = content.notes[region.key]
              const priced = region.priceCents !== null

              return (
                <li key={region.key}>
                  {/* O hover só acende a região no rosto; o controle é a caixa de dentro. */}
                  {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
                  <label
                    className="face-map__option"
                    onMouseEnter={() => activate(region.key)}
                    onMouseLeave={() => activate(null)}
                  >
                    <input
                      className="face-map__input"
                      type="checkbox"
                      checked={choice.keys.includes(region.key)}
                      onChange={() => toggleRegion(region.key)}
                      onFocus={() => !touch && activate(region.key)}
                      onBlur={() => activate(null)}
                      aria-labelledby={nameId}
                      aria-describedby={note ? `${priceId} ${noteId}` : priceId}
                    />
                    <span className="face-map__mark" aria-hidden="true">
                      <Check className="face-map__mark-icon" strokeWidth={2.5} />
                    </span>
                    <span className="face-map__name">
                      <span id={nameId}>{region.label}</span>
                      {note && (
                        <span id={noteId} className="face-map__note">
                          {note}
                        </span>
                      )}
                    </span>
                    <span
                      id={priceId}
                      className={priced ? 'face-map__price' : 'face-map__price face-map__price--pending'}
                    >
                      {describeRegionPrice(region.priceCents)}
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>

          <label className="face-map__option face-map__option--later">
            <input
              className="face-map__input"
              type="checkbox"
              checked={choice.deferred}
              onChange={toggleDeferred}
            />
            <span className="face-map__mark" aria-hidden="true">
              <Check className="face-map__mark-icon" strokeWidth={2.5} />
            </span>
            <span className="face-map__name">{content.deferredOption}</span>
          </label>
        </fieldset>

        <output className="visually-hidden">{announcement}</output>
        <Total summary={summary} deferred={choice.deferred} />
      </div>
    </div>
  )
}
