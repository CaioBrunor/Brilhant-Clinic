import { schedulingContent } from '../../content/scheduling.js'
import './ProfessionalCard.css'

const content = schedulingContent.professional

/**
 * Apresentação da profissional: banner da clínica, foto, nome e registros profissionais
 * (`schedulingContent.professional.registrations`). O banner descreve a imagem no `alt`; a foto é
 * decorativa (`alt=""`), porque o nome da profissional está em texto ao lado. As duas imagens
 * têm largura e altura, e o contêiner reserva o espaço: a carga não faz o layout pular.
 */
export function ProfessionalCard({ name }) {
  const { banner, photo } = content

  return (
    <article className="professional-card glass-inset" aria-label={`${content.label}: ${name}`}>
      <div className="professional-card__banner">
        <img
          className="professional-card__banner-image"
          src={banner.src}
          srcSet={banner.srcSet}
          sizes={banner.sizes}
          width={banner.width}
          height={banner.height}
          alt={content.bannerAlt}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="professional-card__body">
        <img
          className="professional-card__photo"
          src={photo.src}
          srcSet={photo.srcSet}
          sizes={photo.sizes}
          width={photo.width}
          height={photo.height}
          alt=""
          decoding="async"
        />
        <div className="professional-card__text">
          <p className="professional-card__name">{name}</p>
          <ul className="professional-card__registrations">
            {content.registrations.map((registration) => (
              <li key={registration}>{registration}</li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  )
}
