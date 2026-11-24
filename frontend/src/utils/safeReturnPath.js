export const DEFAULT_RETURN_PATH = '/minha-conta'

// Base fictícia só para o analisador de URL; se o resultado sair dela, o caminho não é interno.
const PLACEHOLDER_ORIGIN = 'http://interno.invalid'

// Caracteres de controle (inclusive tabulação e quebra de linha, que os navegadores removem
// da URL e transformariam "/[tab]/evil.com" em "//evil.com") e a barra invertida.
function hasUnsafeCharacter(value) {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return code <= 0x1f || code === 0x7f || character === '\\'
  })
}

/**
 * Devolve `value` somente se for um caminho interno do site; caso contrário, `fallback`.
 * Protege o parâmetro `retorno` do login contra redirecionamento aberto (open redirect).
 */
export function safeReturnPath(value, fallback = DEFAULT_RETURN_PATH) {
  if (typeof value !== 'string') {
    return fallback
  }

  if (!value.startsWith('/') || value.startsWith('//') || hasUnsafeCharacter(value)) {
    return fallback
  }

  try {
    return new URL(value, PLACEHOLDER_ORIGIN).origin === PLACEHOLDER_ORIGIN ? value : fallback
  } catch {
    return fallback
  }
}
