import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useRef } from 'react'
import { Link, useParams } from 'react-router'
import { Button } from '../../components/Button/Button.jsx'
import { GlowCard } from '../../components/GlowCard/GlowCard.jsx'
import { MessagePage } from '../../components/MessagePage/MessagePage.jsx'
import { SectionHeading } from '../../components/SectionHeading/SectionHeading.jsx'
import { procedurePageCopy, proceduresCopy } from '../../content/landing.js'
import { sectionPath } from '../../content/navigation.js'
import { procedureDetails } from '../../content/procedureDetails.js'
import { findProcedure } from '../../content/procedures.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useReveal } from '../../hooks/useReveal.js'
import { revealProps } from '../../utils/reveal.js'
import './ProcedurePage.css'

// O SectionHeading deriva daqui o id do título (`${HEADING_ID}-titulo`), que nomeia a região.
const HEADING_ID = 'procedimento'

// A grade do passo a passo supõe 4 quadros; com outro número a lista não é mostrada.
const STEP_COUNT = 4

/** Volta à lista, trazendo o procedimento no estado: a lista reabre nele (Procedures.jsx). */
function BackLink({ slug }) {
  return (
    <Link className="procedure__back" to={sectionPath('procedimentos')} state={{ procedure: slug }}>
      <ArrowLeft aria-hidden="true" strokeWidth={1.25} />
      {procedurePageCopy.backLink}
    </Link>
  )
}

/** Passo a passo em 4 quadros numerados, ligados por setas (a seta fica só nos 3 primeiros). */
function ProcedureSteps({ steps }) {
  return (
    <ol className="procedure__steps" role="list" aria-label={procedurePageCopy.stepsLabel}>
      {steps.map((step, index) => (
        <li key={index} className="procedure__step" {...revealProps('up', index + 1)}>
          <span className="procedure__step-number" aria-hidden="true">
            {index + 1}
          </span>
          <strong className="procedure__step-title">{step.title}</strong>
          <p className="procedure__step-text">{step.text}</p>
          {index < steps.length - 1 && (
            <ArrowRight className="procedure__step-arrow" aria-hidden="true" strokeWidth={1.25} />
          )}
        </li>
      ))}
    </ol>
  )
}

function ProcedureNotFound() {
  useDocumentTitle(procedurePageCopy.notFoundTitle)

  return (
    <MessagePage
      title={procedurePageCopy.notFoundTitle}
      actions={<Button to={sectionPath('procedimentos')}>{procedurePageCopy.backLink}</Button>}
    >
      <p>{procedurePageCopy.notFoundText}</p>
    </MessagePage>
  )
}

function ProcedureContent({ procedure }) {
  const details = procedureDetails[procedure.slug]
  const rootRef = useRef(null)
  useDocumentTitle(procedure.name)
  useReveal(rootRef)

  return (
    <section
      ref={rootRef}
      className="procedure"
      data-surface="dark"
      aria-labelledby={`${HEADING_ID}-titulo`}
    >
      <div className="container">
        <BackLink slug={procedure.slug} />

        <div className="procedure__intro">
          <div className="procedure__head">
            <div {...revealProps('up')}>
              <SectionHeading
                as="h1"
                id={HEADING_ID}
                eyebrow={proceduresCopy.categoryLabels[procedure.categoryId]}
                title={
                  <>
                    {procedure.name}
                    {procedure.detail && (
                      <span className="procedure__detail"> ({procedure.detail})</span>
                    )}
                  </>
                }
                lead={details.summary}
              />
            </div>

            {details.steps?.length === STEP_COUNT && <ProcedureSteps steps={details.steps} />}
          </div>

          <div className="procedure__visual" {...revealProps('up', 1)}>
            <GlowCard className="procedure__figure">
              <img
                src={procedure.image}
                alt={procedure.imageAlt}
                width="800"
                height="800"
                fetchPriority="high"
                decoding="async"
              />
            </GlowCard>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Página de um procedimento (`/procedimentos/<slug>`): categoria, título, resumo, passo a passo e imagem. */
export function ProcedurePage() {
  const { slug } = useParams()
  const procedure = findProcedure(slug)

  return procedure ? (
    <ProcedureContent key={procedure.slug} procedure={procedure} />
  ) : (
    <ProcedureNotFound />
  )
}
