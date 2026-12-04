import { renderSVG } from 'uqr'

/*
 * Endereço de configuração do autenticador (otpauth://totp/...). O QR é gerado aqui, no
 * navegador, por uma biblioteca local: o segredo nunca vai para um serviço externo.
 */
const TOTP_PREFIX = 'otpauth://totp/'
const MAX_LENGTH = 512

// Cores do QR. Dentro de um data: URL não há como ler os tokens CSS: são --color-espresso-900
// e --color-ivory (styles/tokens.css), com contraste de sobra para a câmera ler.
const DARK = '#1a120b'
const LIGHT = '#fff7e8'
// Margem de silêncio mínima do QR, em módulos (a especificação pede 4).
const QUIET_ZONE = 4

/**
 * Só o endereço `otpauth://totp/` vira QR ou link. Vem do servidor, mas o painel confere:
 * nenhum outro esquema (`javascript:`, `https:`) pode chegar a um `href` ou a uma imagem.
 */
export function isTotpUri(value) {
  return (
    typeof value === 'string' &&
    value.length <= MAX_LENGTH &&
    value.startsWith(TOTP_PREFIX) &&
    // Sem espaço nem caractere de controle (códigos 0 a 32 e 127).
    ![...value].some((char) => char.charCodeAt(0) <= 0x20 || char.charCodeAt(0) === 0x7f)
  )
}

/** Chave em grupos de 4 caracteres ("JBSW Y3DP ..."), para ler e digitar com menos erro. */
export function formatSecret(secret) {
  return secret.match(/.{1,4}/g)?.join(' ') ?? ''
}

/** QR do endereço, como imagem SVG num data: URL (para um <img>; nunca HTML injetado). */
export function qrDataUrl(uri) {
  if (!isTotpUri(uri)) {
    throw new Error('Endereço de autenticador inválido.')
  }

  const svg = renderSVG(uri, {
    ecc: 'M',
    border: QUIET_ZONE,
    blackColor: DARK,
    whiteColor: LIGHT,
  })

  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
