import { CalendarDays } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { AppointmentRow } from '../../components/AppointmentRow/AppointmentRow.jsx'
import { AppointmentSheet } from '../../components/AppointmentSheet/AppointmentSheet.jsx'
import { BlockStrip } from '../../components/BlockStrip/BlockStrip.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { DayTable } from '../../components/DayTable/DayTable.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { PeriodNav } from '../../components/PeriodNav/PeriodNav.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { agendaContent } from '../../content/agenda.js'
import { routes } from '../../content/navigation.js'
import { usePendingCount } from '../../contexts/usePendingCount.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useAppointmentSheet } from '../../hooks/useAppointmentSheet.js'
import { useMediaQuery } from '../../hooks/useMediaQuery.js'
import { usePreloadWhenIdle } from '../../hooks/usePreloadWhenIdle.js'
import { fetchAppointments, fetchBlocks } from '../../services/appointmentsApi.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { agendaWindow, clampRange } from '../../utils/agendaWindow.js'
import { entriesByDay, mergeEntries } from '../../utils/agendaDay.js'
import { addDays, formatShortDay, formatWeekRange, startOfWeek, todayInClinic, weekDays } from '../../utils/clinicDate.js'
import { resolveDay } from '../../utils/dayParam.js'
import { loadIncomeDialog } from '../../utils/lazyDialogs.js'
import { hasPermission } from '../../utils/permissions.js'
import './AgendaPage.css'

const INCOME_PRELOAD = [loadIncomeDialog]

const content = agendaContent

// Mensagens do aviso que acompanha o link direto vindo de "Nova consulta".
const CREATED_NOTICES = { created: content.created.ok, sent: content.created.sent }

function ListSkeleton() {
  return (
    <ul className="agenda-page__skeletons" role="list">
      {[0, 1, 2, 3].map((item) => (
        <li key={item} className="agenda-page__skeleton">
          <Skeleton size="short" />
          <Skeleton size="long" />
          <Skeleton />
        </li>
      ))}
    </ul>
  )
}

/**
 * Agenda (docs/design-painel-administrativo.md, 7.3): um dia por vez no celular (lista de
 * linhas) e a semana no desktop (uma tabela por dia). O dia vem do parâmetro `dia`, e
 * `consulta` abre o detalhe por link direto. A recepção só vê de 60 dias atrás a 180 à frente: a
 * navegação para na borda e o intervalo pedido é cortado nela. Sem valor em dinheiro.
 */
export function AgendaPage() {
  const { staff, permissions } = useStaffAuth()
  const { refresh: refreshPending } = usePendingCount()
  const desktop = useMediaQuery('(min-width: 64rem)')
  const [params, setParams] = useSearchParams()
  const location = useLocation()

  const today = todayInClinic()
  const window = useMemo(() => agendaWindow(staff.role, today), [staff.role, today])
  const day = resolveDay(params.get('dia'), today, window)
  const days = useMemo(() => (desktop ? weekDays(day) : [day]), [desktop, day])
  const range = useMemo(() => clampRange({ from: days[0], to: days.at(-1) }, window), [days, window])

  const agenda = useApiResource(
    (signal) =>
      Promise.all([fetchAppointments(range, signal), fetchBlocks(range, signal)]).then(([appointments, blocks]) => ({
        appointments,
        blocks,
      })),
    range ? `${range.from}:${range.to}` : null,
  )

  const entries = useMemo(
    () => (agenda.data ? entriesByDay(days, agenda.data.appointments, agenda.data.blocks) : null),
    [agenda.data, days],
  )

  // O diálogo "Informar valor" (zod e formulário) é baixado no tempo ocioso depois da agenda pronta, para o primeiro
  // clique não esperar. Só para quem pode informar valor: a recepção nunca baixa o pacote de dinheiro.
  usePreloadWhenIdle(INCOME_PRELOAD, { enabled: hasPermission(permissions, 'finance.view'), ready: agenda.status === 'ready' })

  const reloadAgenda = agenda.reload
  const onChanged = useCallback(() => {
    reloadAgenda()
    refreshPending()
  }, [reloadAgenda, refreshPending])

  const clearLink = useCallback(() => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('consulta')
        return next
      },
      { replace: true },
    )
  }, [setParams])

  // Link direto (?consulta=...) e o aviso que veio de "Nova consulta": lidos uma vez, ao abrir.
  const [initial] = useState(() => ({
    id: params.get('consulta'),
    notice: CREATED_NOTICES[location.state?.notice]
      ? { tone: 'success', text: CREATED_NOTICES[location.state.notice] }
      : null,
  }))
  const detail = useAppointmentSheet({
    role: staff.role,
    initialId: initial.id,
    initialNotice: initial.notice,
    onChanged,
    onClosed: clearLink,
  })

  function goToDay(target) {
    setParams(target === today ? {} : { dia: target }, { replace: true })
  }

  const step = desktop ? 7 : 1
  const monday = startOfWeek(day)
  const previousTarget = addDays(desktop ? monday : day, -step)
  const nextTarget = addDays(desktop ? monday : day, step)
  const previousDisabled = Boolean(window) && (desktop ? addDays(monday, -1) < window.min : previousTarget < window.min)
  const nextDisabled = Boolean(window) && (desktop ? addDays(monday, 7) > window.max : nextTarget > window.max)
  const canRegister = hasPermission(permissions, 'offsite.create')

  const nav = (
    <PeriodNav
      label={desktop ? formatWeekRange(monday) : formatShortDay(day)}
      previousLabel={desktop ? content.period.previousWeek : content.period.previousDay}
      nextLabel={desktop ? content.period.nextWeek : content.period.nextDay}
      todayLabel={desktop ? content.period.thisWeek : content.today}
      previousDisabled={previousDisabled}
      nextDisabled={nextDisabled}
      onPrevious={() => goToDay(previousTarget)}
      onNext={() => goToDay(nextTarget)}
      onToday={() => goToDay(today)}
    />
  )

  return (
    <div className="agenda-page">
      <div className="agenda-page__header">
        <PageHeading>{content.pageTitle}</PageHeading>
        <div className="agenda-page__nav">{nav}</div>
      </div>

      {!range && <Notice tone="info">{content.outsideWindow}</Notice>}

      {agenda.status === 'loading' && range && (
        <div aria-busy="true">
          <output className="visually-hidden">{content.loading}</output>
          <ListSkeleton />
        </div>
      )}

      {agenda.status === 'error' && (
        <div className="agenda-page__error">
          <Notice tone="error">
            {describeLoadFailure(agenda.error, agenda.error.status === 403 ? content.forbidden : content.loadFailed)}
          </Notice>
          <Button onClick={agenda.reload}>
            {content.retry}
          </Button>
        </div>
      )}

      {entries && desktop && (
        <div className="agenda-page__week" aria-busy={agenda.refreshing || undefined}>
          {days.map((dayKey) => (
            <DayTable key={dayKey} dayKey={dayKey} entries={entries.get(dayKey)} today={dayKey === today} onOpen={detail.open} />
          ))}
        </div>
      )}

      {entries && !desktop && (
        <MobileDay
          entries={entries.get(day)}
          canRegister={canRegister}
          refreshing={agenda.refreshing}
          onOpen={detail.open}
        />
      )}

      {detail.sheet && (
        <AppointmentSheet
          status={detail.sheet.status}
          appointment={detail.sheet.appointment}
          notice={detail.sheet.notice}
          staffRole={staff.role}
          onClose={detail.close}
          onDone={detail.onDone}
          onConflict={detail.onConflict}
          onRetry={detail.retry}
        />
      )}
    </div>
  )
}

function MobileDay({ entries, canRegister, refreshing, onOpen }) {
  const items = mergeEntries(entries)
  const count = entries.appointments.length

  return (
    <section className="agenda-page__day" aria-busy={refreshing || undefined}>
      <p className="agenda-page__count">{count === 0 ? content.noAppointments : content.appointmentCount(count)}</p>

      {items.length > 0 && (
        <ul className="agenda-page__list" role="list">
          {items.map((item) =>
            item.type === 'block' ? (
              <BlockStrip key={item.key} as="li" block={item.block} />
            ) : (
              <AppointmentRow key={item.key} appointment={item.appointment} onOpen={onOpen} />
            ),
          )}
        </ul>
      )}

      {count === 0 && (
        <div className="agenda-page__empty">
          <CalendarDays className="agenda-page__empty-icon" aria-hidden="true" strokeWidth={1.5} />
          <p>{content.noAppointmentsDay}</p>
          {canRegister && (
            <Button to={routes.newAppointment}>{content.registerAppointment}</Button>
          )}
        </div>
      )}
    </section>
  )
}
