import { Copy } from 'lucide-react'
import { useMemo } from 'react'
import { setupContent } from '../../content/auth.js'
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard.js'
import { useMediaQuery } from '../../hooks/useMediaQuery.js'
import { formatSecret, isTotpUri, qrDataUrl } from '../../utils/otpauth.js'
import { Button } from '../Button/Button.jsx'
import './AuthenticatorSetup.css'

const content = setupContent.authenticator

/**
 * Configuração do app autenticador (docs/design-painel-administrativo.md, 7.2, passo 3): QR
 * code (só a partir de `md`: no celular não dá para escanear a própria tela), a chave para
 * copiar ou digitar e o link `otpauth://`, que nem todo app atende (a chave continua ali).
 * O endereço é conferido antes de virar QR ou link: só `otpauth://totp/` passa.
 */
export function AuthenticatorSetup({ secret, otpauthUri }) {
  const showQr = useMediaQuery('(min-width: 48rem)')
  const { status, copy } = useCopyToClipboard()
  const valid = isTotpUri(otpauthUri)
  const qr = useMemo(() => (valid && showQr ? qrDataUrl(otpauthUri) : null), [valid, showQr, otpauthUri])

  return (
    <div className="authenticator-setup">
      <p>{content.intro}</p>

      <div className="authenticator-setup__methods">
        {qr && (
          <figure className="authenticator-setup__qr">
            <img src={qr} alt={content.qrAlt} width="192" height="192" />
            <figcaption>{content.qrHint}</figcaption>
          </figure>
        )}

        <div className="authenticator-setup__key">
          <p className="authenticator-setup__key-label">{content.keyLabel}</p>
          <p className="authenticator-setup__secret">{formatSecret(secret)}</p>
          <p className="authenticator-setup__hint">{content.keyHint}</p>
          <Button icon={Copy} onClick={() => copy(secret)}>
            {content.copyKey}
          </Button>
          <output className="authenticator-setup__feedback">
            {status === 'copied' && content.keyCopied}
            {status === 'failed' && content.copyFailed}
          </output>
          {valid && (
            <>
              <a className="authenticator-setup__link" href={otpauthUri}>
                {content.openApp}
              </a>
              <p className="authenticator-setup__hint">{content.openAppHint}</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
