import { durationToConfirmSlugs } from '../../content/pendingDurations.js'
import { schedulingContent } from '../../content/scheduling.js'
import { formatDuration } from '../../utils/formatDuration.js'
import { formatPrice } from '../../utils/formatPrice.js'
import './ServiceSummary.css'

const content = schedulingContent.serviceSummary
const regionsContent = schedulingContent.faceRegions

const priceText = (priceCents) =>
  priceCents === null ? content.priceToConfirm : formatPrice(priceCents)

// "a confirmar com a clínica" é texto corrido, não um número em destaque.
const valueClass = (pending) =>
  pending ? 'service-summary__value service-summary__value--pending' : 'service-summary__value'

/**
 * Resumo do procedimento escolhido: duração média e valor. Em procedimento com regiões, o valor é
 * o total das regiões escolhidas (`regionChoice`: `{ deferred, count, totalCents }`; `totalCents`
 * nulo quando nenhuma escolhida tem preço; sem nenhuma escolhida, pede "Escolha as regiões") e não o preço do procedimento. O contêiner fica sempre montado
 * (vazio, ele anula o espaçamento do painel) e não é uma região viva: a região viva do
 * agendamento é o resumo da ação (`<output>` em SchedulingPage), uma só.
 */
export function ServiceSummary({ service, regionChoice }) {
  // Só o preço que a clínica cadastrou no banco; sem ele, "a confirmar com a clínica".
  const priceCents = regionChoice ? regionChoice.totalCents : (service?.priceCents ?? null)
  const deferred = Boolean(regionChoice?.deferred)
  // Com regiões e nenhuma escolhida, "a confirmar" seria ambíguo: o valor ainda depende da escolha.
  const choosing = Boolean(regionChoice) && !deferred && regionChoice.count === 0
  let priceLabel = priceText(priceCents)
  if (deferred) {
    priceLabel = regionsContent.totalDeferred
  } else if (choosing) {
    priceLabel = regionsContent.choose
  }
  const durationPending = service ? durationToConfirmSlugs.includes(service.slug) : false

  return (
    <div className="service-summary">
      {service && (
        <div className="service-summary__body">
          <dl className="service-summary__list">
            <div className="service-summary__item">
              <dt className="service-summary__term">{content.duration}</dt>
              <dd className={valueClass(durationPending)}>
                {durationPending ? content.durationToConfirm : formatDuration(service.durationMinutes)}
              </dd>
            </div>
            <div className="service-summary__item">
              <dt className="service-summary__term">{content.price}</dt>
              <dd className={valueClass(deferred || choosing || priceCents === null)}>
                {priceLabel}
              </dd>
            </div>
          </dl>
          <p className="service-summary__payment">{content.payment}</p>
        </div>
      )}
    </div>
  )
}
