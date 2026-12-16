import {
  FACE_MAP_IMAGE,
  FACE_MAP_PAINT_ORDER,
  FACE_MAP_REGIONS,
  FACE_MAP_SIZE,
  FACE_MAP_VIEW_BOX,
} from './faceMapArt.js'
import './FaceMap.css'

// As seis imagens do rosto (AVIF e WebP em três larguras), com a URL já resolvida pelo Vite.
const imageUrls = import.meta.glob('../../assets/rosto/*.{avif,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
})

const { prefix, widths, sizes, width, height } = FACE_MAP_IMAGE

const srcSetOf = (extension) =>
  widths
    .map((size) => `${imageUrls[`../../assets/rosto/${prefix}-${size}.${extension}`]} ${size}w`)
    .join(', ')

const AVIF_SRCSET = srcSetOf('avif')
const WEBP_SRCSET = srcSetOf('webp')
const FALLBACK_SRC = imageUrls[`../../assets/rosto/${prefix}-560.webp`]

function stateOf(key, availableKeys, selectedKeys) {
  if (!availableKeys.includes(key)) {
    return 'off'
  }

  return selectedKeys.includes(key) ? 'selected' : 'available'
}

/**
 * Rosto com as regiões clicáveis, só um atalho de mouse e toque: o controle de verdade é a lista
 * de caixas de seleção ao lado (`FaceRegionPicker`), por isso a imagem e o SVG ficam fora da
 * árvore de acessibilidade e do Tab. A imagem (decorativa) fica por baixo e o SVG, com as regiões,
 * por cima. A região escolhida fica só colorida (preenchimento e contorno): o check mora na lista.
 * Tocar numa região do procedimento alterna a escolha; numa neutra, só avisa que ela não
 * está disponível. As regiões são desenhadas das grandes para as pequenas (`faceMapArt.js`).
 */
export function FaceMap({ availableKeys, selectedKeys, activeKey, onToggle, onBlocked, onActivate }) {
  return (
    <div className="face-map__frame">
      <picture>
        <source type="image/avif" srcSet={AVIF_SRCSET} sizes={sizes} />
        <source type="image/webp" srcSet={WEBP_SRCSET} sizes={sizes} />
        <img
          className="face-map__image"
          src={FALLBACK_SRC}
          width={width}
          height={height}
          alt=""
          loading="lazy"
          decoding="async"
        />
      </picture>

      <svg
        className="face-map__svg"
        viewBox={FACE_MAP_VIEW_BOX}
        width={FACE_MAP_SIZE.width}
        height={FACE_MAP_SIZE.height}
        aria-hidden="true"
        focusable="false"
      >
        {FACE_MAP_PAINT_ORDER.map((key) => {
          const { paths, hitStroke } = FACE_MAP_REGIONS[key]
          const state = stateOf(key, availableKeys, selectedKeys)
          const usable = state !== 'off'

          return (
            // O rosto é um atalho de mouse e toque: o teclado e o leitor de tela usam a lista, que
            // faz tudo o que o desenho faz. Por isso a região não é focável nem tem papel próprio.
            // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
            <g
              key={key}
              className="face-map__region"
              data-region={key}
              data-state={state}
              data-active={(usable && activeKey === key) || undefined}
              onClick={() => {
                if (usable) {
                  onToggle(key)
                  onActivate(key)
                } else {
                  onBlocked(key)
                }
              }}
              onMouseEnter={usable ? () => onActivate(key) : undefined}
              onMouseLeave={usable ? () => onActivate(null) : undefined}
            >
              {paths.map((d) => (
                <path key={d} className="face-map__shape" d={d} />
              ))}
              {usable &&
                hitStroke > 0 &&
                paths.map((d) => (
                  <path key={`hit-${d}`} className="face-map__hit" data-hit={hitStroke} d={d} />
                ))}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
