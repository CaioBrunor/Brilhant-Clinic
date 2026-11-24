import { GlowCard } from '../GlowCard/GlowCard.jsx'
import './AuthShell.css'

/*
 * Fotos da profissional, em public/images/login/. Decorativas: não trazem informação de que a
 * página precise.
 * - cutout: sentada, recortada com a cadeira sobre o fundo da marca (enviada pelo usuário em
 *   2026-11-19, com a concordância dela). Entrar e recuperar a senha.
 * - full: a foto inteira, sem recorte, só reduzida (enviada pelo usuário em 2026-11-20).
 *   Criar conta. O painel tem a proporção da foto (2:3), então nada é cortado.
 */
const PHOTOS = {
  cutout: {
    src: '/images/login/brunna-900.webp',
    srcSet: '/images/login/brunna-560.webp 560w, /images/login/brunna-900.webp 900w',
    sizes: '(min-width: 64rem) 32rem, 0px',
    width: 900,
    height: 1360,
  },
  full: {
    src: '/images/login/brunna-register-1200.webp',
    srcSet:
      '/images/login/brunna-register-720.webp 720w, /images/login/brunna-register-1200.webp 1200w',
    // O painel tem a altura livre da tela e 2/3 dela de largura.
    sizes: '(min-width: 64rem) calc((100vh - 5rem) * 2 / 3), 0px',
    width: 1200,
    height: 1800,
  },
}

/**
 * Estrutura das páginas de entrar, criar conta e recuperar a senha: à esquerda, um card de vidro
 * (GlowCard com a variante `auth-card`) com título, texto de apoio e o conteúdo; à direita, a
 * partir de `lg`, um painel com a foto da profissional que entra deslizando e brilha como os
 * outros cards (também é um GlowCard). No celular só o card aparece.
 *
 * `photo`: 'cutout' (padrão) ou 'full'.
 *
 * O fundo da página é estático de propósito: o vidro desfoca o que há atrás dele, e isso só
 * é barato quando o fundo não se mexe. Os filhos diretos do card (e os do formulário
 * `auth-shell__form`) entram em cascata; ver AuthShell.css.
 */
export function AuthShell({ title, intro, photo = 'cutout', children }) {
  const image = PHOTOS[photo]

  return (
    <section className="auth-shell" data-surface="dark" aria-labelledby="auth-shell-title">
      <div className="auth-shell__inner">
        <div className="auth-shell__main">
          <GlowCard className="auth-card">
            <h1 id="auth-shell-title" className="auth-shell__title">
              {title}
            </h1>
            {intro && <p className="auth-shell__text">{intro}</p>}
            {children}
          </GlowCard>
        </div>

        <GlowCard className={`auth-shell__art auth-shell__art--${photo}`} aria-hidden="true">
          <div className="auth-shell__art-frame">
            <img
              className="auth-shell__art-image"
              src={image.src}
              srcSet={image.srcSet}
              sizes={image.sizes}
              width={image.width}
              height={image.height}
              alt=""
              loading="lazy"
              decoding="async"
            />
          </div>
        </GlowCard>
      </div>
    </section>
  )
}
