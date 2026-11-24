import { Plus } from 'lucide-react'
import { useId, useState } from 'react'
import './Accordion.css'

/**
 * Accordion com um item aberto por vez. O visual vem do "interactive accordion" enviado pelo
 * usuário em 2026-11-20, sem o número antes do título (pedido dele): o título desliza e clareia,
 * o + gira até virar ×, um traço cresce sobre a linha de baixo e o conteúdo abre com mola.
 * O original usava framer-motion; aqui as molas são curvas CSS (Accordion.css).
 *
 * `items`: [{ id, title, content }]. Cada título fica num <hN> (`headingLevel`, de 2 a 6) com um
 * botão que controla a região do conteúdo (aria-expanded e aria-controls).
 */
export function Accordion({ items, headingLevel = 3, defaultOpenId = null, className }) {
  const baseId = useId()
  const [openId, setOpenId] = useState(defaultOpenId)
  const Heading = `h${headingLevel}`

  return (
    <div className={['accordion', className].filter(Boolean).join(' ')}>
      {items.map((item) => {
        const open = openId === item.id
        const buttonId = `${baseId}-${item.id}-button`
        const panelId = `${baseId}-${item.id}-panel`

        return (
          <div key={item.id} className="accordion__item" data-open={open ? '' : undefined}>
            <Heading className="accordion__heading">
              <button
                type="button"
                id={buttonId}
                className="accordion__trigger"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenId(open ? null : item.id)}
              >
                <span className="accordion__title">{item.title}</span>
                <span className="accordion__icon" aria-hidden="true">
                  <Plus size={16} strokeWidth={1.5} absoluteStrokeWidth />
                </span>
              </button>
            </Heading>

            {/* <section> com nome acessível = papel "region". */}
            <section id={panelId} aria-labelledby={buttonId} className="accordion__panel">
              <div className="accordion__panel-inner">
                <div className="accordion__content">{item.content}</div>
              </div>
            </section>
          </div>
        )
      })}
    </div>
  )
}
