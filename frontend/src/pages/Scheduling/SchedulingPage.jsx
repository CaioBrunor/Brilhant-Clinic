import { ScanFace } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BookingSuccess } from '../../components/BookingSuccess/BookingSuccess.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { Calendar } from '../../components/Calendar/Calendar.jsx'
import { FaceRegionPicker } from '../../components/FaceRegionPicker/FaceRegionPicker.jsx'
import { FormNotice } from '../../components/FormNotice/FormNotice.jsx'
import { GlowCard } from '../../components/GlowCard/GlowCard.jsx'
import { PatientPage } from '../../components/PatientPage/PatientPage.jsx'
import { ServicePicker } from '../../components/ServicePicker/ServicePicker.jsx'
import { ServiceSummary } from '../../components/ServiceSummary/ServiceSummary.jsx'
import { StepPanel } from '../../components/StepPanel/StepPanel.jsx'
import { BOOKING_WINDOW_DAYS, schedulingContent } from '../../content/scheduling.js'
import { pwaContent } from '../../content/pwa.js'
import { useAuth } from '../../contexts/useAuth.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { useStepReveal } from '../../hooks/useStepReveal.js'
import {
  createAppointment,
  fetchAvailability,
  fetchAvailabilityDays,
  fetchProfessionals,
  fetchServices,
} from '../../services/schedulingApi.js'
import {
  addDays,
  capitalizeFirst,
  daysInMonth,
  formatShortDayLabel,
  monthOf,
  toDateKey,
  todayInClinic,
} from '../../utils/clinicDate.js'
import {
  describeChosenRegions,
  reconcileRegionChoice,
  summarizeRegions,
} from '../../utils/faceRegions.js'
import { describeSchedulingError } from '../../utils/schedulingErrors.js'
import { describeMissingChoices, stepStates } from '../../utils/schedulingSummary.js'
import { SlotsSection } from './SlotsSection/SlotsSection.jsx'
import './SchedulingPage.css'

const content = schedulingContent
const SUGGESTION_COUNT = 3
const NO_REGIONS_CHOSEN = { keys: [], deferred: false }

const hasChosenRegions = (choice) => choice.keys.length > 0 || choice.deferred

// Intervalo a consultar para o mês exibido: só a parte dentro da janela de agendamento.
function monthRange({ year, month }, today, maxDate) {
  const first = toDateKey(year, month, 1)
  const last = toDateKey(year, month, daysInMonth({ year, month }))

  return { from: first < today ? today : first, to: last > maxDate ? maxDate : last }
}

function loadCatalog(signal) {
  return Promise.all([fetchServices(signal), fetchProfessionals(signal)]).then(
    ([services, professionals]) => ({ services, professionals }),
  )
}

/*
 * Agendar: dia, procedimento e horário, nessa ordem (CLAUDE.md, seção 3.4). A disponibilidade
 * mostrada é informativa: quem decide é o servidor, que valida de novo ao registrar o pedido.
 * Sem conexão nada é enviado e o botão fica desabilitado.
 *
 * Procedimento com regiões do rosto ligadas ganha um painel "Região" entre o procedimento e o
 * horário (docs/design-area-do-paciente.md, 4.12): o horário só abre depois da decisão (uma ou
 * mais regiões, ou "decidir na consulta") e, aberto, não trava de novo. O pedido leva só as
 * chaves das regiões e o total mostrado, para conferência; o preço quem copia é o servidor.
 */
export function SchedulingPage() {
  const online = useOnlineStatus()
  const { expireSession } = useAuth()
  const today = todayInClinic()
  const maxDate = addDays(today, BOOKING_WINDOW_DAYS)

  const [month, setMonth] = useState(() => monthOf(today))
  const [date, setDate] = useState(null)
  const [serviceId, setServiceId] = useState(null)
  const [slot, setSlot] = useState(null)
  const [sending, setSending] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const [created, setCreated] = useState(null)
  const calendarRef = useRef(null)
  const focusChosenDay = useRef(false)
  // Títulos dos painéis revelados e a última tecla do formulário, para a revelação dos passos.
  const serviceTitleRef = useRef(null)
  const timeTitleRef = useRef(null)
  const lastKeyRef = useRef(null)
  const [regionChoice, setRegionChoice] = useState(NO_REGIONS_CHOSEN)
  // Procedimentos recarregados depois de um 409 de regiões; valem no lugar do catálogo inicial.
  const [refreshedServices, setRefreshedServices] = useState(null)

  const catalog = useApiResource(loadCatalog, 'catalog')

  const range = monthRange(month, today, maxDate)
  const days = useApiResource(
    (signal) => fetchAvailabilityDays({ ...range, serviceId }, signal),
    `${range.from}|${range.to}|${serviceId ?? ''}`,
  )
  const slots = useApiResource(
    (signal) => fetchAvailability({ date, serviceId }, signal),
    date && serviceId ? `${date}|${serviceId}` : null,
  )

  const availableDates = useMemo(
    () => (days.status === 'ready' ? new Set(days.data.filter((day) => day.available).map((day) => day.date)) : null),
    [days.status, days.data],
  )

  // Sem a lista de dias (carregando ou com erro) não há o que sugerir: null, não "nenhum dia".
  const suggestedDates = availableDates
    ? [...availableDates]
        .filter((day) => day > (date ?? ''))
        .sort()
        .slice(0, SUGGESTION_COUNT)
    : null

  const catalogReady = catalog.status === 'ready'
  const services = refreshedServices ?? (catalogReady ? catalog.data.services : null)
  const selectedService = services?.find((service) => service.id === serviceId) ?? null
  const regions = selectedService?.faceRegions ?? []
  const hasRegions = regions.length > 0
  const regionSummary = summarizeRegions(regions, regionChoice.keys)
  const regionMissing = hasRegions && !hasChosenRegions(regionChoice)

  const canSubmit = Boolean(date && serviceId && slot) && !regionMissing && online && !sending

  function chooseDate(next) {
    setDate(next)
    setSlot(null)
    setSubmitError(null)
  }

  // O chip desmonta ao ser ativado e o foco iria para o <body>: ele segue para o dia escolhido.
  function pickSuggestedDate(next) {
    focusChosenDay.current = true
    chooseDate(next)
  }

  useEffect(() => {
    if (focusChosenDay.current) {
      focusChosenDay.current = false
      // Sem rolar: no celular o calendário está acima e a página não pode voltar ao topo.
      calendarRef.current?.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true })
    }
  }, [date])

  function chooseService(next) {
    setServiceId(next)
    setSlot(null)
    setRegionChoice(NO_REGIONS_CHOSEN)
    setSubmitError(null)
  }

  function chooseRegions(next) {
    setRegionChoice(next)
    setSubmitError(null)
  }

  // O servidor recusou porque as regiões ou os preços mudaram: busca os procedimentos de novo e
  // fica com as escolhas que ainda valem. Dia e horário não se perdem. Devolve se deu certo.
  async function refreshServices() {
    try {
      const fresh = await fetchServices()
      const current = fresh.find((service) => service.id === serviceId)

      setRefreshedServices(fresh)

      if (!current) {
        chooseService(null)
        return true
      }

      const kept = reconcileRegionChoice(regionChoice, current.faceRegions)

      setRegionChoice(kept)

      return true
    } catch (error) {
      if (error.code === 'UNAUTHENTICATED') {
        expireSession()
      }

      return false
    }
  }

  function refreshAvailability() {
    slots.reload()
    days.reload()
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!canSubmit) {
      return
    }

    setSending(true)
    setSubmitError(null)

    try {
      setCreated(
        await createAppointment({
          serviceId,
          professionalId: slot.professionalId,
          startsAt: slot.startsAt,
          ...(hasRegions && {
            faceRegions: regionChoice.deferred ? undefined : regionSummary.chosen.map(({ key }) => key),
            faceRegionsDeferred: regionChoice.deferred,
            displayedTotalCents: regionSummary.totalCents,
          }),
        }),
      )
    } catch (error) {
      let message = describeSchedulingError(error)

      if (error.code === 'UNAUTHENTICATED') {
        expireSession()
      } else if (error.code === 'SLOT_UNAVAILABLE') {
        // Alguém reservou antes: o horário some da escolha e a lista é buscada de novo.
        setSlot(null)
        refreshAvailability()
      } else if (error.code === 'FACE_REGIONS_CHANGED' && !(await refreshServices())) {
        message = content.errors.regionsRefreshFailed
      }
      setSubmitError(message)
    } finally {
      setSending(false)
    }
  }

  function scheduleAnother() {
    setCreated(null)
    setSlot(null)
    refreshAvailability()
  }

  const missing = describeMissingChoices({ date, service: serviceId, slot, regionMissing })
  // Enquanto o catálogo carrega, os três passos esperam; depois seguem as escolhas.
  const [dateState, serviceState, timeState] = catalogReady
    ? stepStates({ date, service: serviceId, slot })
    : ['todo', 'todo', 'todo']

  // Os passos se revelam a cada escolha. O 1 nunca trava; o 2 espera o dia; o 3 espera o
  // procedimento. Dia e procedimento não se desmarcam: o que abriu fica aberto. A região não
  // trava o horário: ela só segura o botão Agendar. Se o catálogo ainda não chegou, o passo 2
  // abre (por escolha do dia) com o esqueleto da lista.
  const serviceLocked = !date
  const timeLocked = !(date && serviceId)
  const regionState = hasChosenRegions(regionChoice) ? 'done' : 'current'
  let regionMeta
  if (regionChoice.deferred) {
    regionMeta = content.faceRegions.metaDeferred
  } else if (regionSummary.count > 0) {
    regionMeta = content.faceRegions.meta(regionSummary.count)
  }

  // Foco e rolagem da revelação vão para o procedimento e o horário, nunca para a região.
  const titleRefs = useMemo(() => [serviceTitleRef, timeTitleRef], [])
  useStepReveal(1 + Number(!serviceLocked) + Number(!timeLocked), { titleRefs, lastKeyRef })

  if (created) {
    return (
      <PatientPage title={content.title} intro={content.intro}>
        <BookingSuccess appointment={created} onScheduleAnother={scheduleAnother} />
      </PatientPage>
    )
  }

  if (catalog.status === 'error') {
    return (
      <PatientPage title={content.title} intro={content.intro}>
        <div className="scheduling__status">
          <FormNotice tone="error">{content.loadFailed}</FormNotice>
          <Button className="patient-page__retry" onClick={catalog.reload}>
            {content.retry}
          </Button>
        </div>
      </PatientPage>
    )
  }

  // O mesmo formulário e os mesmos painéis valem no carregamento e no estado pronto: as
  // alturas não mudam quando os dados chegam e a entrada da página não se repete.
  return (
    <PatientPage title={content.title} intro={content.intro}>
      {/*
        A última tecla/ponteiro decide, na revelação, se o foco pode sair de um grupo de rádios
        (ver useStepReveal). O <form> só observa: os controles de dentro é que são interativos.
      */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <form
        className="scheduling"
        data-regions={hasRegions || undefined}
        data-action-notice={Boolean(submitError) || !online || undefined}
        noValidate
        onSubmit={handleSubmit}
        onKeyDown={(event) => {
          lastKeyRef.current = event.key
        }}
        onPointerDown={() => {
          lastKeyRef.current = null
        }}
      >
        <StepPanel
          number={1}
          title={content.steps.date}
          state={dateState}
          className="scheduling__date patient-enter patient-enter--1"
        >
          <div
            ref={calendarRef}
            className="scheduling__calendar"
            data-days-failed={days.status === 'error' || undefined}
          >
            <Calendar
              month={month}
              onMonthChange={setMonth}
              selectedDate={date}
              onSelect={chooseDate}
              availableDates={availableDates}
              loading={days.status === 'loading'}
              today={today}
              maxDate={maxDate}
            />
          </div>
          {days.status === 'loading' && (
            <output className="visually-hidden">{content.calendar.loadingDays}</output>
          )}
          {days.status === 'error' && (
            <>
              <FormNotice tone="error">{content.calendar.daysFailed}</FormNotice>
              <Button className="patient-page__retry" onClick={days.reload}>
                {content.retry}
              </Button>
            </>
          )}
        </StepPanel>

        <StepPanel
          number={2}
          title={content.steps.service}
          state={serviceState}
          locked={serviceLocked}
          titleRef={serviceTitleRef}
          className="scheduling__service patient-enter patient-enter--2"
        >
          <ServicePicker
            legend={content.steps.service}
            services={services}
            value={serviceId}
            onChange={chooseService}
          />
        </StepPanel>


        <StepPanel
          number={3}
          title={content.steps.time}
          state={timeState}
          locked={timeLocked}
          titleRef={timeTitleRef}
          meta={date ? capitalizeFirst(formatShortDayLabel(date)) : undefined}
          className="scheduling__time patient-enter patient-enter--3"
        >
          {!timeLocked && (
            <SlotsSection
              slots={slots}
              professionals={catalogReady ? catalog.data.professionals : []}
              selectedStartsAt={slot?.startsAt}
              onSelect={setSlot}
              suggestedDates={suggestedDates}
              onPickDate={pickSuggestedDate}
            />
          )}
          <ServiceSummary
            service={selectedService}
            regionChoice={
              hasRegions
                ? {
                    deferred: regionChoice.deferred,
                    count: regionSummary.count,
                    totalCents: regionSummary.totalCents,
                  }
                : undefined
            }
          />
        </StepPanel>

        {hasRegions && (
          <StepPanel
            icon={ScanFace}
            title={content.faceRegions.title}
            state={regionState}
            locked={false}
            meta={regionMeta}
            className="scheduling__region"
          >
            <FaceRegionPicker
              key={serviceId}
              regions={regions}
              serviceName={selectedService.name}
              choice={regionChoice}
              onChange={chooseRegions}
            />
          </StepPanel>
        )}

        <GlowCard
          className="scheduling__action glass-card patient-enter patient-enter--4"
        >
          {submitError && <FormNotice tone="error">{submitError}</FormNotice>}
          {!online && (
            <FormNotice tone="info">
              <strong>{pwaContent.scheduling.offlineTitle}.</strong>{' '}
              {pwaContent.scheduling.offlineMessage}
            </FormNotice>
          )}
          <output className="scheduling__summary">
            {missing ? (
              <span key={missing}>{missing}</span>
            ) : (
              <span key={`${date}|${slot.startsAt}`} className="scheduling__summary-chosen">
                <strong>
                  {formatShortDayLabel(date)} · {slot.time}
                </strong>
                <span className="scheduling__summary-service">
                  {hasRegions
                    ? describeChosenRegions(selectedService.name, regionSummary.chosen, regionChoice.deferred)
                    : selectedService?.name}
                </span>
              </span>
            )}
          </output>
          <Button
            type="submit"
            variant="solid"
            disabled={!canSubmit}
            aria-busy={sending || undefined}
          >
            {sending ? content.submit.submitting : content.submit.label}
          </Button>
        </GlowCard>
      </form>
    </PatientPage>
  )
}
