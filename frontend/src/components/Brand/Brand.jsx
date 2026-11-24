import { Link } from 'react-router'
import emblemUrl from '../../assets/brand/emblem.webp'
import { clinic } from '../../content/clinic.js'
import { routes } from '../../content/navigation.js'
import './Brand.css'

/**
 * Marca da clínica: emblema da logo com o nome ao lado. Com `compact`, é só o emblema, na
 * barra do cabeçalho (pedido do usuário em 2026-11-18); sem ele, emblema e nome, no tamanho
 * do menu de tela cheia. O nome da clínica continua no aria-label do link.
 * O emblema é recortado da logo oficial por scripts/generate-brand-assets.py.
 */
export function Brand({ onClick, compact = false }) {
  return (
    <Link
      className={compact ? 'brand brand--compact' : 'brand'}
      to={routes.home}
      aria-label={`${clinic.name}, página inicial`}
      onClick={onClick}
    >
      <img
        className="brand__emblem"
        src={emblemUrl}
        alt=""
        width="224"
        height="350"
        decoding="async"
      />
      {/* translate="no": tradutores automáticos não devem alterar o nome. */}
      {!compact && (
        <span className="brand__name" translate="no">
          <span className="brand__name-main">Brilhant</span>
          <span className="brand__name-sub">Clinic</span>
        </span>
      )}
    </Link>
  )
}
