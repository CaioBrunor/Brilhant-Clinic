import { Clock, MapPin, MessageCircle, Navigation } from 'lucide-react'
import { Button } from '../../components/Button/Button.jsx'
import { GlowCard } from '../../components/GlowCard/GlowCard.jsx'
import { PatientPage } from '../../components/PatientPage/PatientPage.jsx'
import { clinicPageContent as content } from '../../content/account.js'
import { clinic } from '../../content/clinic.js'
import { buildDirectionsUrl, buildWhatsAppUrl, formatAddressLine } from '../../utils/contact.js'
import './ClinicInfoPage.css'

const WHATSAPP_URL = buildWhatsAppUrl(clinic.whatsapp, clinic.whatsappGreeting)
const DIRECTIONS_URL = buildDirectionsUrl(formatAddressLine(clinic.address))

/*
 * A clínica: WhatsApp, endereço com rota e horário de atendimento (dados de content/clinic.js),
 * em três cartões de mesma altura. O brilho dourado que segue o ponteiro é dos cartões.
 */
export function ClinicInfoPage() {
  const { address, openingHours } = clinic

  return (
    <PatientPage title={content.title} intro={content.intro}>
      <div className="clinic-info patient-enter patient-enter--1">
        <GlowCard
          as="section"
          className="clinic-info__card glass-card clinic-info__card--whatsapp"
          aria-labelledby="clinic-whatsapp"
        >
          <span className="clinic-info__icon-wrap">
            <MessageCircle className="clinic-info__icon" aria-hidden="true" strokeWidth={1.25} />
          </span>
          <h2 id="clinic-whatsapp" className="patient-panel__title clinic-info__label">
            {content.whatsappLabel}
          </h2>
          <p className="clinic-info__value clinic-info__value--display">{clinic.whatsapp}</p>
          <Button className="clinic-info__action" href={WHATSAPP_URL} variant="solid">
            {content.whatsappAction}
          </Button>
        </GlowCard>

        <GlowCard
          as="section"
          className="clinic-info__card glass-card clinic-info__card--address"
          aria-labelledby="clinic-address"
        >
          <span className="clinic-info__icon-wrap">
            <MapPin className="clinic-info__icon" aria-hidden="true" strokeWidth={1.25} />
          </span>
          <h2 id="clinic-address" className="patient-panel__title clinic-info__label">
            {content.addressLabel}
          </h2>
          <address className="clinic-info__value">
            {address.street}
            <br />
            {address.district}, {address.city} - {address.state}
            <br />
            CEP {address.postalCode}
          </address>
          <Button className="clinic-info__action" href={DIRECTIONS_URL} icon={Navigation}>
            {content.directionsAction}
          </Button>
        </GlowCard>

        <GlowCard
          as="section"
          className="clinic-info__card glass-card clinic-info__card--hours"
          aria-labelledby="clinic-hours"
        >
          <span className="clinic-info__icon-wrap">
            <Clock className="clinic-info__icon" aria-hidden="true" strokeWidth={1.25} />
          </span>
          <h2 id="clinic-hours" className="patient-panel__title clinic-info__label">
            {content.hoursLabel}
          </h2>
          <dl className="clinic-info__hours">
            {openingHours.map(({ days, periods }) => (
              <div key={days}>
                <dt>{days}</dt>
                <dd>{periods.join(content.hoursJoin)}</dd>
              </div>
            ))}
          </dl>
        </GlowCard>
      </div>
    </PatientPage>
  )
}
