import { useRef } from 'react'
import { BeforeAfter } from '../../../../components/BeforeAfter/BeforeAfter.jsx'
import { SectionHeading } from '../../../../components/SectionHeading/SectionHeading.jsx'
import { about } from '../../../../content/clinic.js'
import { aboutCopy } from '../../../../content/landing.js'
import { useReveal } from '../../../../hooks/useReveal.js'
import { revealProps } from '../../../../utils/reveal.js'
import './About.css'

/*
 * Caso real do comparador: foto de paciente, publicada com autorização escrita dela
 * (confirmada pelo usuário em 2026-11-19; CLAUDE.md, seção 2). As duas metades vêm da mesma
 * foto, só cortadas (scripts/generate-before-after.py): sem retoque, sem ajuste de cor.
 * Os arquivos ficam em public/images/antes-e-depois/ e são servidos com este caminho fixo.
 */
const CASE_DIR = '/images/antes-e-depois'
function CasePhoto({ src720, src1320, alt }) {
  return (
    <img
      src={src1320}
      srcSet={`${src720} 720w, ${src1320} 1320w`}
      sizes="(min-width: 64rem) 36rem, 92vw"
      width="1320"
      height="1171"
      loading="lazy"
      decoding="async"
      alt={alt}
    />
  )
}

export function About() {
  const rootRef = useRef(null)
  useReveal(rootRef)

  return (
    <section
      ref={rootRef}
      id="sobre"
      className="section about"
      data-surface="dark"
      aria-labelledby="sobre-rotulo"
      tabIndex={-1}
    >
      <div className="container about__layout">
        {/* O texto vem primeiro no DOM: no celular lê-se o texto, depois o comparador e a legenda. */}
        <div className="about__text" {...revealProps('right', 1)}>
          <SectionHeading id="sobre" eyebrow={aboutCopy.eyebrow} title={aboutCopy.title} />
          <p className="about__lead">{about.lead}</p>
          <p className="about__body">{about.body}</p>
        </div>

        <figure className="about__media" {...revealProps('left')}>
          <BeforeAfter
            before={
              <CasePhoto
                src720={`${CASE_DIR}/antes-720.webp`}
                src1320={`${CASE_DIR}/antes-1320.webp`}
                alt="Antes: testa com linhas de expressão marcadas"
              />
            }
            after={
              <CasePhoto
                src720={`${CASE_DIR}/depois-720.webp`}
                src1320={`${CASE_DIR}/depois-1320.webp`}
                alt="Depois: a mesma testa, sem as linhas marcadas"
              />
            }
          />
          <figcaption className="about__caption">
            <p className="about__caption-hint">{aboutCopy.hint}</p>
            <p className="about__caption-note">{aboutCopy.notice}</p>
          </figcaption>
        </figure>
      </div>
    </section>
  )
}
