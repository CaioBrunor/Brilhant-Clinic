import { useState } from 'react'
import './Avatar.css'

const PIXELS = { sm: 32, md: 40, lg: 96 }

/**
 * Avatar da equipe (docs/design-painel-administrativo.md, 15.6): um disco com a inicial do nome e, quando
 * há foto, a imagem por cima. A inicial é o carregamento e o plano B: se a imagem falha, ela fica.
 * `size`: `sm` 32 px (barra de topo), `md` 40 px (Equipe) e `lg` 96 px (prévia). A imagem é decorativa
 * (`alt` vazio) e o disco fica fora da árvore de acessibilidade, a não ser que `alt` descreva a foto.
 */
export function Avatar({ name, photoUrl = null, size = 'sm', alt = '', className }) {
  // Carregou ou falhou, por endereço: uma foto nova (outro endereço) tenta de novo do começo.
  const [loadedUrl, setLoadedUrl] = useState(null)
  const [failedUrl, setFailedUrl] = useState(null)
  const showPhoto = Boolean(photoUrl) && failedUrl !== photoUrl
  const pixels = PIXELS[size]
  const classes = ['avatar', `avatar--${size}`, showPhoto && 'avatar--photo', className].filter(Boolean).join(' ')

  return (
    <span className={classes} aria-hidden={alt ? undefined : true}>
      <span className="avatar__initial" aria-hidden="true">
        {name.trim().charAt(0).toUpperCase()}
      </span>
      {showPhoto && (
        <img
          className={loadedUrl === photoUrl ? 'avatar__image avatar__image--loaded' : 'avatar__image'}
          src={photoUrl}
          alt={alt}
          width={pixels}
          height={pixels}
          decoding="async"
          onLoad={() => setLoadedUrl(photoUrl)}
          onError={() => setFailedUrl(photoUrl)}
        />
      )}
    </span>
  )
}
