import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'
import { appContent } from '../../content/app.js'
import './Button.css'

/**
 * Botão do painel (docs/design-painel-administrativo.md, 0.10, B): o botão de ação da referência,
 * sem brilho nem animação em repouso.
 *
 * - `variant`: `primary` (a ação principal, uma por tela), `secondary` (padrão), `alert`
 *   (recusar, apagar, cancelar), `ghost` (ação terciária, parece um link) e `icon` (só ícone:
 *   exige `aria-label`).
 * - `busy`: desabilitado, com ícone girando e `busyLabel` (o gerúndio, "Salvando", mais reticências) no lugar do
 *   rótulo. A largura não muda: o rótulo original fica reservado.
 * - `to`: rota interna (renderiza <Link>). `href`: endereço externo (renderiza <a>): com `newTab`, abre
 *   em nova aba, sem dar ao destino acesso à janela do painel. Sem `to` nem `href`, renderiza <button>.
 * - `ref`: chega ao elemento renderizado.
 */
export function Button({
  to,
  href,
  newTab = false,
  variant = 'secondary',
  icon: Icon,
  busy = false,
  busyLabel,
  disabled,
  className,
  children,
  ref,
  ...rest
}) {
  const classes = ['button', `button--${variant}`, className].filter(Boolean).join(' ')
  const label = busy && busyLabel ? `${busyLabel}…` : children
  const ActiveIcon = busy ? LoaderCircle : Icon

  const content = (
    <>
      {ActiveIcon && (
        <ActiveIcon
          className={busy ? 'button__icon button__icon--spinning' : 'button__icon'}
          aria-hidden="true"
        />
      )}
      {children !== undefined && (
        <span className="button__label" data-reserve={busy ? children : undefined}>
          {label}
        </span>
      )}
    </>
  )

  if (to) {
    return (
      <Link ref={ref} className={classes} to={to} {...rest}>
        {content}
      </Link>
    )
  }

  if (href) {
    return (
      <a
        ref={ref}
        className={classes}
        href={href}
        {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        {...rest}
      >
        {content}
        {newTab && ' '}
        {newTab && <span className="visually-hidden">{appContent.newTab}</span>}
      </a>
    )
  }

  return (
    <button
      ref={ref}
      className={classes}
      type="button"
      disabled={busy || disabled}
      aria-busy={busy || undefined}
      {...rest}
    >
      {content}
    </button>
  )
}
