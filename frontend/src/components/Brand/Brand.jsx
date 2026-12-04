import { Link } from 'react-router'
import emblemUrl from '../../assets/brand/emblem.webp'
import { clinic } from '../../content/clinic.js'
import { routes } from '../../content/navigation.js'
import './Brand.css'

/**
 * Marca da clínica: só o emblema, na barra do cabeçalho (pedido do usuário em 2026-11-18) e no
 * topo do menu de tela cheia (2026-11-30). O nome da clínica fica no aria-label do link.
 * O emblema é recortado da logo oficial por scripts/generate-brand-assets.py.
 */
export function Brand({ onClick }) {
  return (
    <Link
      className="brand"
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
    </Link>
  )
}
