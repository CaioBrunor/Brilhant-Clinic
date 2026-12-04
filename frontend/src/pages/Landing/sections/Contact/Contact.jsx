import { Clock, MapPin, MessageCircle, Navigation } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '../../../../components/Button/Button.jsx'
import { GlowCard } from '../../../../components/GlowCard/GlowCard.jsx'
import { SectionHeading } from '../../../../components/SectionHeading/SectionHeading.jsx'
import { clinic } from '../../../../content/clinic.js'
import { contactCopy } from '../../../../content/landing.js'
import { useReveal } from '../../../../hooks/useReveal.js'
import {
  buildDirectionsUrl,
  buildWhatsAppUrl,
  formatAddressLine,
} from '../../../../utils/contact.js'
import { revealProps } from '../../../../utils/reveal.js'
import './Contact.css'

function ContactCard({ icon: Icon, label, children, action, reveal }) {
  return (
    <GlowCard as="li" className="contact__card" {...reveal}>
      <Icon className="contact__icon" aria-hidden="true" strokeWidth={1.25} />
      <p className="contact__label">{label}</p>
      <div className="contact__value">{children}</div>
      {action && <div className="contact__action">{action}</div>}
    </GlowCard>
  )
}

export function Contact() {
  const { address, openingHours } = clinic
  const whatsappUrl = buildWhatsAppUrl(clinic.whatsapp, clinic.whatsappGreeting)
  const directionsUrl = buildDirectionsUrl(formatAddressLine(address))
  const rootRef = useRef(null)
  useReveal(rootRef)

  return (
    <section
      ref={rootRef}
      id="contato"
      className="section section--divided contact"
      data-surface="dark"
      aria-labelledby="contato-rotulo"
      tabIndex={-1}
    >
      <div className="container">
        <div {...revealProps('up')}>
          <SectionHeading
            id="contato"
            eyebrow={contactCopy.eyebrow}
            title={contactCopy.title}
            lead={contactCopy.lead}
          />
        </div>

        <ul className="contact__cards" role="list">
          <ContactCard
            icon={MessageCircle}
            label={contactCopy.cardLabels.whatsapp}
            reveal={revealProps('up', 0)}
            action={
              <Button href={whatsappUrl} icon={MessageCircle}>
                Conversar no WhatsApp
              </Button>
            }
          >
            <a className="contact__link" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              {clinic.whatsapp}
              <span className="visually-hidden"> (abre em nova aba)</span>
            </a>
          </ContactCard>

          <ContactCard
            icon={MapPin}
            label={contactCopy.cardLabels.address}
            reveal={revealProps('up', 1)}
            action={
              <Button href={directionsUrl} icon={Navigation}>
                Como chegar na clínica
              </Button>
            }
          >
            <address>
              {address.street}
              <br />
              {address.district}, {address.city} - {address.state}
              <br />
              CEP {address.postalCode}
            </address>
          </ContactCard>

          <ContactCard icon={Clock} label={contactCopy.cardLabels.hours} reveal={revealProps('up', 2)}>
            <dl className="contact__hours">
              {openingHours.map(({ days, periods }) => (
                <div key={days}>
                  <dt>{days}</dt>
                  <dd>{periods.join(' e ')}</dd>
                </div>
              ))}
            </dl>
          </ContactCard>
        </ul>

      </div>
    </section>
  )
}
