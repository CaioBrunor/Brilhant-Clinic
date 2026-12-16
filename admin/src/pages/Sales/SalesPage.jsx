import { Banknote, RefreshCw } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '../../components/Button/Button.jsx'
import { CategoryExpenseChart } from '../../components/CategoryExpenseChart/CategoryExpenseChart.jsx'
import { CumulativeChart } from '../../components/CumulativeChart/CumulativeChart.jsx'
import { IndicatorCard } from '../../components/IndicatorCard/IndicatorCard.jsx'
import { MonthNav } from '../../components/MonthNav/MonthNav.jsx'
import { MonthsChart } from '../../components/MonthsChart/MonthsChart.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { ServiceRevenueChart } from '../../components/ServiceRevenueChart/ServiceRevenueChart.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { routes } from '../../content/navigation.js'
import { salesContent } from '../../content/sales.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { fetchFinanceDashboard } from '../../services/financeApi.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { currentMonth, formatDayMonth, formatMonthTitle, isMonthKey } from '../../utils/clinicDate.js'
import { buildTotalsCards, hasLaterEntries, isEmptyDashboard } from '../../utils/salesSummary.js'
import './SalesPage.css'

const content = salesContent
const TOTAL_CARDS = 3
const CHART_CARDS = 4
const RANKED_SKELETON_LINES = 5

function SalesSkeleton() {
  return (
    <>
      <output className="visually-hidden">{content.loading}</output>
      <div className="sales-page__totals" aria-hidden="true">
        {Array.from({ length: TOTAL_CARDS }, (_, index) => (
          <div key={index} className="sales-page__skeleton">
            <div className="sales-page__skeleton-title">
              <Skeleton size="short" />
            </div>
            <div className="sales-page__skeleton-number">
              <Skeleton size="long" />
            </div>
            <Skeleton />
            <Skeleton size="long" />
          </div>
        ))}
      </div>
      <div className="sales-page__charts" aria-hidden="true">
        {Array.from({ length: CHART_CARDS }, (_, index) => (
          <div key={index} className="sales-page__skeleton sales-page__skeleton--chart">
            <div className="sales-page__skeleton-title">
              <Skeleton />
            </div>
            <Skeleton size="long" />
            {index < 2 ? (
              <>
                <Skeleton />
                <Skeleton />
                <Skeleton />
                <div className="sales-page__skeleton-plot">
                  <Skeleton />
                </div>
              </>
            ) : (
              Array.from({ length: RANKED_SKELETON_LINES }, (_, line) => <Skeleton key={line} />)
            )}
          </div>
        ))}
      </div>
    </>
  )
}

function SalesTotals({ dashboard, partial, laterEntries }) {
  return (
    <section aria-labelledby="sales-totals">
      <h2 id="sales-totals" className="visually-hidden">
        {content.totalsHidden}
      </h2>
      <div className="sales-page__totals">
        {buildTotalsCards(dashboard, partial, laterEntries).map((card) => (
          <div key={card.id} className={`sales-page__total sales-page__total--${card.id}`}>
            <IndicatorCard card={card} />
          </div>
        ))}
      </div>
    </section>
  )
}

function SalesBody({ dashboard, month, partial }) {
  const financeLink = `${routes.finance}?mes=${month}`
  // Lançamento com data depois de hoje entra nos totais e não no dia a dia: o "até 29/11" deixa de valer.
  const laterEntries = partial && hasLaterEntries(dashboard)

  return (
    <>
      {laterEntries && <Notice tone="info">{content.laterEntries}</Notice>}
      {partial && !laterEntries && (
        <p className="sales-page__through">{content.through(formatDayMonth(dashboard.throughDate))}</p>
      )}

      {dashboard.missingIncomeCount > 0 && (
        <Notice tone="warning">
          <div className="sales-page__missing">
            <p>{content.missing(dashboard.missingIncomeCount)}</p>
            <Button variant="ghost" to={financeLink}>
              {content.missingLink}
            </Button>
          </div>
        </Notice>
      )}

      {isEmptyDashboard(dashboard) ? (
        <div className="sales-page__empty">
          <Banknote className="sales-page__empty-icon" aria-hidden="true" strokeWidth={1.5} />
          <p>{content.emptyPage(formatMonthTitle(month))}</p>
          <Button to={financeLink}>{content.goFinance}</Button>
        </div>
      ) : (
        <>
          <SalesTotals dashboard={dashboard} partial={partial} laterEntries={laterEntries} />
          <div className="sales-page__charts">
            <CumulativeChart dashboard={dashboard} laterEntries={laterEntries} />
            <MonthsChart dashboard={dashboard} partial={partial} laterEntries={laterEntries} />
            <ServiceRevenueChart dashboard={dashboard} />
            <CategoryExpenseChart dashboard={dashboard} />
          </div>
        </>
      )}
    </>
  )
}

/**
 * Vendas (docs/design-painel-administrativo.md, seção 14), só da proprietária (`finance.view`, a
 * mesma do Financeiro; a rota já recusa quem não tem, então a tela nem chega a chamar a API para a
 * recepção). Por mês: os três totais com a comparação em palavras e quatro gráficos. É registro
 * interno, não cobrança. Uma chamada só; a troca de mês volta tudo ao esqueleto, para nunca mostrar
 * os números de outro mês sob o título deste.
 */
export function SalesPage() {
  const online = useOnlineStatus()
  const [params, setParams] = useSearchParams()
  const now = currentMonth()
  const requested = params.get('mes')
  // Só vale um mês real e que não seja o futuro; qualquer outro texto volta ao mês atual.
  const month = isMonthKey(requested) && requested <= now ? requested : now
  const sales = useApiResource((signal) => fetchFinanceDashboard({ month }, signal), `sales:${month}`)
  const bodyRef = useRef(null)

  // Uma falha leva o foco à região, para quem usa leitor de tela ouvir o aviso no lugar certo.
  useEffect(() => {
    if (sales.status === 'error') {
      bodyRef.current?.focus()
    }
  }, [sales.status])

  function goToMonth(target) {
    setParams(target === now ? {} : { mes: target }, { replace: true })
  }

  return (
    <div className="sales-page">
      <div className="sales-page__header">
        <PageHeading>{content.pageTitle}</PageHeading>
        <MonthNav month={month} max={now} onChange={goToMonth} />
      </div>

      <div ref={bodyRef} className="sales-page__body" tabIndex={-1} aria-busy={sales.status === 'loading' || undefined}>
        {sales.status === 'loading' && <SalesSkeleton />}

        {sales.status === 'error' && (
          <div className="sales-page__error">
            <Notice tone="error">{online ? describeLoadFailure(sales.error, content.failed) : content.offline}</Notice>
            <Button icon={RefreshCw} disabled={!online} onClick={sales.reload}>
              {content.retry}
            </Button>
          </div>
        )}

        {sales.status === 'ready' && <SalesBody dashboard={sales.data} month={month} partial={month === now} />}
      </div>
    </div>
  )
}
