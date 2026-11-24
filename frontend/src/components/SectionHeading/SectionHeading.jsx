import './SectionHeading.css'

/**
 * Cabeçalho de seção no estilo editorial: rótulo em caixa alta com filete,
 * título em serifa com degradê dourado e texto de apoio opcional.
 *
 * Os ids derivam de `id`: `${id}-rotulo` (o rótulo, que nomeia a região da
 * seção) e `${id}-titulo` (o <h2>).
 */
export function SectionHeading({ id, eyebrow, title, lead, className }) {
  return (
    <div className={['section-heading', className].filter(Boolean).join(' ')}>
      <p id={`${id}-rotulo`} className="section-heading__eyebrow">
        {eyebrow}
      </p>
      <h2 id={`${id}-titulo`} className="section-heading__title">
        {title}
      </h2>
      {lead && <p className="section-heading__lead">{lead}</p>}
    </div>
  )
}
