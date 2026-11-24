import { Link } from 'react-router'
import { useShineRef } from './shine.js'
import './Button.css'

/**
 * Botão em pílula, no formato da referência visual do projeto (exemplo1).
 *
 * - `to`: rota interna (renderiza <Link>).
 * - `href`: link externo, sempre aberto em nova aba (renderiza <a>).
 * - sem `to` nem `href`: renderiza <button>.
 * - `ref`: chega ao elemento renderizado.
 */
export function Button({
  to,
  href,
  variant = 'outline',
  icon: Icon,
  className,
  children,
  ref,
  ...rest
}) {
  const shineRef = useShineRef(ref)
  const classes = ['button', `button--${variant}`, className]
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      <span className="button__label">{children}</span>
      {Icon && <Icon className="button__icon" aria-hidden="true" strokeWidth={1.25} />}
    </>
  )

  if (to) {
    return (
      <Link ref={shineRef} className={classes} to={to} {...rest}>
        {content}
      </Link>
    )
  }

  if (href) {
    return (
      <a
        ref={shineRef}
        className={classes}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        {...rest}
      >
        {content}
        <span className="visually-hidden"> (abre em nova aba)</span>
      </a>
    )
  }

  return (
    <button ref={shineRef} className={classes} type="button" {...rest}>
      {content}
    </button>
  )
}
