import { useState } from 'react'
import { Button } from '../../components/Button/Button.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { ServiceForm } from '../../components/ServiceForm/ServiceForm.jsx'
import { ServicesList } from '../../components/ServicesList/ServicesList.jsx'
import { Sheet } from '../../components/Sheet/Sheet.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { WorkingHoursEditor } from '../../components/WorkingHoursEditor/WorkingHoursEditor.jsx'
import { settingsContent } from '../../content/settings.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { fetchProfessionals } from '../../services/appointmentsApi.js'
import { fetchServiceSettings, fetchWorkingHours } from '../../services/settingsApi.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { categoryLabel } from '../../utils/settings.js'
import './SettingsPage.css'

const content = settingsContent

function Skeletons({ count, label }) {
  return (
    <div className="settings-page__skeletons">
      <output className="visually-hidden">{label}</output>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="settings-page__skeleton" aria-hidden="true">
          <Skeleton size="long" />
          <Skeleton size="short" />
        </div>
      ))}
    </div>
  )
}

function SectionError({ message, onRetry }) {
  return (
    <div className="settings-page__error">
      <Notice tone="error">{message}</Notice>
      <Button onClick={onRetry}>{content.retry}</Button>
    </div>
  )
}

// A mensagem de quem salvou um procedimento: com preço novo, diz que já está público no site.
function savedMessage(service, changes) {
  if (!('priceCents' in changes)) {
    return content.services.saved(service.name)
  }

  return service.priceCents === null ? content.services.savedNoPrice(service.name) : content.services.savedPrice(service.name)
}

/**
 * Configurações (docs/design-painel-administrativo.md, 7.12), só da proprietária. Procedimentos:
 * duração, preço (público no site) e ativo, editados numa folha. Horário de atendimento: editor
 * semanal da profissional. Mudar duração ou horário vale só para os pedidos novos; as consultas já
 * marcadas não mudam, e a tela diz isso. A API confere a permissão de novo.
 */
export function SettingsPage() {
  const online = useOnlineStatus()
  const services = useApiResource((signal) => fetchServiceSettings(signal), 'services')
  const professionals = useApiResource((signal) => fetchProfessionals(signal), 'professionals')
  // O horário é de uma profissional só (a da clínica); a tela usa a primeira da lista.
  const professional = professionals.data?.[0] ?? null
  const hours = useApiResource((signal) => fetchWorkingHours(professional.id, signal), professional ? `hours:${professional.id}` : null)
  const [notice, setNotice] = useState(null)
  const [editing, setEditing] = useState(null)
  // Os procedimentos que o servidor devolveu depois de salvar, por cima da lista carregada (a
  // identidade da lista carregada diz a que lista eles se aplicam).
  const [local, setLocal] = useState({ base: null, changed: new Map() })

  const changed = services.data && local.base === services.data ? local.changed : new Map()
  const rows = services.data ? services.data.map((service) => changed.get(service.id) ?? service) : []

  function onSaved(service, changes) {
    setEditing(null)

    if (Object.keys(changes).length === 0) {
      return
    }

    setLocal((current) => {
      const next = new Map(current.base === services.data ? current.changed : [])
      next.set(service.id, service)
      return { base: services.data, changed: next }
    })
    setNotice({ tone: 'success', text: savedMessage(service, changes) })
  }

  function onGone() {
    setEditing(null)
    setNotice({ tone: 'warning', text: content.services.notFound })
    services.reload()
  }

  return (
    <div className="settings-page">
      <PageHeading>{content.pageTitle}</PageHeading>

      {notice && (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      <section className="settings-page__section" aria-labelledby="settings-services" aria-busy={services.refreshing || undefined}>
        <h2 id="settings-services">{content.services.title}</h2>
        <p className="settings-page__intro">{content.services.intro}</p>

        {services.status === 'loading' && <Skeletons count={4} label={content.services.loading} />}

        {services.status === 'error' && <SectionError message={describeLoadFailure(services.error, content.services.loadFailed)} onRetry={services.reload} />}

        {services.status === 'ready' && (
          <ServicesList services={rows} disabled={!online} onEdit={(service) => setEditing(service)} />
        )}
      </section>

      <section className="settings-page__section" aria-labelledby="settings-hours">
        <h2 id="settings-hours">{content.hours.title}</h2>

        {(professionals.status === 'loading' || (professional && hours.status === 'loading')) && (
          <Skeletons count={3} label={content.hours.loading} />
        )}

        {professionals.status === 'error' && <SectionError message={describeLoadFailure(professionals.error, content.hours.loadFailed)} onRetry={professionals.reload} />}

        {professionals.status === 'ready' && !professional && <p className="settings-page__intro">{content.hours.noProfessional}</p>}

        {hours.status === 'error' && <SectionError message={describeLoadFailure(hours.error, content.hours.loadFailed)} onRetry={hours.reload} />}

        {professional && hours.status === 'ready' && (
          <>
            <p className="settings-page__intro">{content.hours.intro(professional.name)}</p>
            <WorkingHoursEditor key={professional.id} professionalId={professional.id} periods={hours.data} />
          </>
        )}
      </section>

      {editing && (
        <Sheet title={content.form.title} onClose={() => setEditing(null)} focusFirstField>
          <ServiceForm service={editing} categoryLabel={categoryLabel(editing.category)} onSaved={onSaved} onGone={onGone} />
        </Sheet>
      )}
    </div>
  )
}
