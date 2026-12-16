import { Info } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Button } from '../../components/Button/Button.jsx'
import { IndicatorCard } from '../../components/IndicatorCard/IndicatorCard.jsx'
import { MonthNav } from '../../components/MonthNav/MonthNav.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { indicatorsContent } from '../../content/indicators.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchFinanceIndicators, fetchIndicators } from '../../services/indicatorsApi.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { currentMonth, isMonthKey } from '../../utils/clinicDate.js'
import { buildCommercialCards, buildFinancialCards, buildOperationalCards } from '../../utils/indicators.js'
import { hasPermission } from '../../utils/permissions.js'
import './IndicatorsPage.css'

const content = indicatorsContent

function CardSkeletons({ count, label }) {
  return (
    <>
      <output className="visually-hidden">{content.loadingGroup(label)}</output>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="indicators-page__skeleton" aria-hidden="true">
          <Skeleton size="short" />
          <Skeleton size="long" />
          <Skeleton />
        </div>
      ))}
    </>
  )
}

function GroupError({ message, onRetry }) {
  return (
    <div className="indicators-page__error">
      <Notice tone="error">{message}</Notice>
      <Button onClick={onRetry}>{content.retry}</Button>
    </div>
  )
}

/**
 * Indicadores do mês (docs/design-painel-administrativo.md, 7.8; docs/painel-administrativo.md,
 * 6.2). Três grupos de cartões: Financeiros (só quem tem `finance.view`, de uma chamada própria a
 * /finance/indicators), Operacionais e Comerciais (de /indicators, sem dinheiro). Quem não tem a
 * permissão financeira nunca dispara a segunda chamada nem vê o grupo ou o custo por paciente novo.
 * Cada chamada falha sozinha. A troca de mês recarrega tudo.
 */
export function IndicatorsPage() {
  const { permissions } = useStaffAuth()
  const canSeeFinance = hasPermission(permissions, 'finance.view')
  const [params, setParams] = useSearchParams()
  const now = currentMonth()
  const requested = params.get('mes')
  // Só vale um mês real e que não seja o futuro; qualquer outro texto volta ao mês atual.
  const month = isMonthKey(requested) && requested <= now ? requested : now
  const closed = month < now

  const operational = useApiResource((signal) => fetchIndicators({ month }, signal), `indicators:${month}`)
  // Sem a permissão a chave é null: o recurso nem chama a API.
  const finance = useApiResource(
    (signal) => fetchFinanceIndicators({ month }, signal),
    canSeeFinance ? `finance-indicators:${month}` : null,
  )

  const operationalCards = operational.status === 'ready' ? buildOperationalCards(operational.data) : []
  const financialCards = finance.status === 'ready' ? buildFinancialCards(finance.data) : []
  const commercialCards =
    operational.status === 'ready'
      ? buildCommercialCards({
          ...operational.data,
          closed,
          finance: canSeeFinance && finance.status === 'ready' ? finance.data : undefined,
        })
      : []
  // Enquanto o custo por paciente novo ainda chega, um esqueleto guarda o lugar dele.
  const waitingForCac = operational.status === 'ready' && canSeeFinance && finance.status === 'loading'

  function goToMonth(target) {
    setParams(target === now ? {} : { mes: target }, { replace: true })
  }

  return (
    <div className="indicators-page">
      <div className="indicators-page__header">
        <PageHeading>{content.pageTitle}</PageHeading>
        <MonthNav month={month} max={now} onChange={goToMonth} />
      </div>

      {canSeeFinance && (
        <section className="indicators-page__group" aria-labelledby="indicators-financial">
          <h2 id="indicators-financial">{content.groups.financial}</h2>
          <div className="indicators-page__grid card-grid card-grid--even">
            {finance.status === 'loading' && <CardSkeletons count={4} label={content.groups.financial} />}
            {financialCards.map((card) => (
              <IndicatorCard key={card.id} card={card} />
            ))}
          </div>
          {finance.status === 'error' && <GroupError message={describeLoadFailure(finance.error, content.failed.financial)} onRetry={finance.reload} />}
        </section>
      )}

      <section className="indicators-page__group" aria-labelledby="indicators-operational">
        <h2 id="indicators-operational">{content.groups.operational}</h2>
        <div className="indicators-page__grid card-grid card-grid--even">
          {operational.status === 'loading' && <CardSkeletons count={4} label={content.groups.operational} />}
          {operationalCards.map((card) => (
            <IndicatorCard key={card.id} card={card} />
          ))}
        </div>
        {operational.status === 'error' && <GroupError message={describeLoadFailure(operational.error, content.failed.operational)} onRetry={operational.reload} />}
      </section>

      <section className="indicators-page__group" aria-labelledby="indicators-commercial">
        <h2 id="indicators-commercial">{content.groups.commercial}</h2>
        <p className="indicators-page__note">
          <Info className="indicators-page__note-icon" aria-hidden="true" strokeWidth={1.75} />
          {content.commercialNote}
        </p>
        <div className="indicators-page__grid card-grid card-grid--even">
          {operational.status === 'loading' && <CardSkeletons count={canSeeFinance ? 3 : 2} label={content.groups.commercial} />}
          {commercialCards.map((card) => (
            <IndicatorCard key={card.id} card={card} />
          ))}
          {waitingForCac && <CardSkeletons count={1} label={content.groups.commercial} />}
        </div>
        {operational.status === 'error' && <GroupError message={describeLoadFailure(operational.error, content.failed.operational)} onRetry={operational.reload} />}
      </section>
    </div>
  )
}
