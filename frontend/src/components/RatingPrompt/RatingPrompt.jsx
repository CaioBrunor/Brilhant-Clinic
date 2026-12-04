import { Check, CheckCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ratingContent } from '../../content/scheduling.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { sendRating } from '../../services/schedulingApi.js'
import { todayInClinic } from '../../utils/clinicDate.js'
import { describeSchedulingError } from '../../utils/schedulingErrors.js'
import { Button } from '../Button/Button.jsx'
import { FormNotice } from '../FormNotice/FormNotice.jsx'
import { GlowCard } from '../GlowCard/GlowCard.jsx'
import './RatingPrompt.css'

const content = ratingContent
const SCORES = Array.from({ length: 11 }, (_, score) => score)

// A mensagem que substitui o formulário quando não há mais o que perguntar.
const FINAL_MESSAGES = {
  thanks: content.thanks,
  alreadyRated: content.alreadyRated,
  notAllowed: content.notAllowed,
}

// "12/11": o dia da consulta no fuso da clínica (`todayInClinic` devolve o dia de qualquer instante).
const dayAndMonth = (iso) => {
  const dayKey = todayInClinic(new Date(iso))

  return `${dayKey.slice(8, 10)}/${dayKey.slice(5, 7)}`
}

/**
 * Cartão da nota do paciente (docs/design-painel-administrativo.md, 8.2): uma pergunta de 0 a 10,
 * opcional, no topo de Minha agenda, para a consulta realizada que ainda não tem resposta. É um
 * `fieldset` com `legend` e 11 rádios nativos (setas do teclado trocam a opção), cada um com alvo
 * de 44 px; sem campo de texto. "Enviar" só vale com uma opção marcada e com conexão. Uma resposta
 * por consulta: depois de enviada (ou se o servidor disser que já existe ou que não é mais
 * possível), o cartão vira uma linha de texto. "Agora não" some com o cartão (`onDismiss`; nada fica
 * guardado no navegador). 401 vai para `onUnauthenticated`, que leva ao login.
 */
export function RatingPrompt({ appointment, onDismiss, onUnauthenticated }) {
  const online = useOnlineStatus()
  const [score, setScore] = useState(null)
  const [sending, setSending] = useState(false)
  const [final, setFinal] = useState(null)
  const [error, setError] = useState(null)
  const finalRef = useRef(null)

  // O formulário some ao terminar e o foco se perderia: ele vai para a mensagem final.
  useEffect(() => {
    if (final) {
      finalRef.current?.focus()
    }
  }, [final])

  async function submit(event) {
    event.preventDefault()

    if (score === null || sending || !online) {
      return
    }

    setSending(true)
    setError(null)

    try {
      await sendRating(appointment.id, score)
      setFinal('thanks')
    } catch (failure) {
      if (failure.code === 'UNAUTHENTICATED') {
        onUnauthenticated()
      } else if (failure.code === 'ALREADY_RATED') {
        setFinal('alreadyRated')
      } else if (failure.code === 'RATING_NOT_ALLOWED') {
        setFinal('notAllowed')
      } else if (failure.status === 429 || failure.code === 'NETWORK_ERROR' || failure.code === 'SERVER_UNAVAILABLE') {
        setError(describeSchedulingError(failure))
      } else {
        setError(content.failed)
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <GlowCard as="form" className="rating-prompt glass-card patient-panel patient-enter patient-enter--1" noValidate onSubmit={submit}>
      {!final && (
        <fieldset className="rating-prompt__fieldset" disabled={sending}>
          <legend className="rating-prompt__question">{content.question}</legend>
          <p className="rating-prompt__appointment">
            {content.appointment(dayAndMonth(appointment.startsAt), appointment.service.name)}
          </p>

          <div className="rating-prompt__scale">
            {SCORES.map((option) => (
              <label key={option} className="rating-prompt__choice">
                <input
                  className="rating-prompt__input visually-hidden"
                  type="radio"
                  name="rating"
                  value={option}
                  checked={score === option}
                  onChange={() => setScore(option)}
                />
                <span className="rating-prompt__option" aria-hidden="true">
                  {score === option && <Check className="rating-prompt__check" strokeWidth={2} />}
                  {option}
                </span>
                <span className="visually-hidden">{content.optionLabel(option)}</span>
              </label>
            ))}
          </div>

          <p className="rating-prompt__ends" aria-hidden="true">
            <span>{content.lowEnd}</span>
            <span>{content.highEnd}</span>
          </p>
        </fieldset>
      )}

      {!final && <p className="rating-prompt__hint">{content.hint}</p>}

      {!final && !online && <FormNotice tone="info">{content.offline}</FormNotice>}

      {!final && error && <FormNotice tone="error">{error}</FormNotice>}

      {!final && (
        <div className="rating-prompt__actions">
          <Button variant="solid" type="submit" disabled={score === null || sending || !online}>
            {sending ? `${content.sending}…` : content.send}
          </Button>
          <Button onClick={onDismiss} disabled={sending}>
            {content.later}
          </Button>
        </div>
      )}

      {/* Sempre no documento: o anúncio da mensagem final só funciona se a região já existia. */}
      <output ref={finalRef} className="rating-prompt__final" tabIndex={-1}>
        {final && (
          <>
            <CheckCheck className="rating-prompt__final-icon" aria-hidden="true" strokeWidth={1.5} />
            <span>{FINAL_MESSAGES[final]}</span>
          </>
        )}
      </output>
    </GlowCard>
  )
}
