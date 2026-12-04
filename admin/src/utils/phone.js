/*
 * Telefones. A API devolve o número normalizado (E.164, "+5583988081231"); na tela vai no formato
 * nacional. Os links `tel:` e `wa.me` saem SÓ desse número normalizado, nunca de um texto digitado,
 * e sem mensagem pronta: abrir a conversa é ação da pessoa, o sistema não envia nada.
 */
const E164 = /^\+[1-9]\d{9,14}$/

/** "+5583988081231" vira "(83) 98808-1231". Fora do padrão brasileiro, devolve o texto como veio. */
export function formatPhone(phone) {
  const match = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(phone ?? '')

  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : (phone ?? '')
}

/** `{ tel, whatsapp }` para um número E.164; para qualquer outra coisa, null (nenhum link). */
export function phoneLinks(phone) {
  if (typeof phone !== 'string' || !E164.test(phone)) {
    return null
  }

  return { tel: `tel:${phone}`, whatsapp: `https://wa.me/${phone.slice(1)}` }
}

// DDD (2 dígitos, sem zero) + celular (9 e mais 8 dígitos) ou fixo (2 a 5 e mais 7 dígitos).
const NATIONAL_PHONE = /^[1-9][1-9](?:9\d{8}|[2-5]\d{7})$/

/** Validação de usabilidade do telefone digitado (a do servidor é a que vale). */
export function isBrazilianPhone(value) {
  const text = value.trim()

  if (!/^\+?[\d\s().-]+$/.test(text)) {
    return false
  }

  let digits = text.replace(/\D/g, '')

  if (text.startsWith('+')) {
    if (!digits.startsWith('55')) {
      return false
    }
    digits = digits.slice(2)
  } else if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    digits = digits.slice(2)
  }

  // Zero de discagem interurbana antes do DDD.
  if (digits.startsWith('0')) {
    digits = digits.slice(1)
  }

  return NATIONAL_PHONE.test(digits)
}
