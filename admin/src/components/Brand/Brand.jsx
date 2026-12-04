import { Link } from 'react-router'
import emblem from '../../assets/brand/emblem.webp'
import { appContent } from '../../content/app.js'
import { routes } from '../../content/navigation.js'
import './Brand.css'

/**
 * Marca da barra de topo (docs/design-painel-administrativo.md, 0.9): o emblema da clínica no
 * quadrado mocha, o nome, um filete e "Painel administrativo" (o filete e a frase somem até
 * 1050 px). É um link para a Agenda, como a marca da referência volta à visão inicial. O emblema
 * é decorativo (o nome ao lado diz tudo).
 */
export function Brand() {
  return (
    <Link className="brand" to={routes.agenda}>
      <span className="brand__mark">
        <img className="brand__emblem" src={emblem} alt="" width="14" height="21" />
      </span>
      <strong className="brand__name">{appContent.brandName}</strong>
      <span className="brand__divider" aria-hidden="true" />
      <span className="brand__subtitle">{appContent.brandSubtitle}</span>
    </Link>
  )
}
