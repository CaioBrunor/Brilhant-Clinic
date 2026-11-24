const BRAZIL_COUNTRY_CODE = '55'

// DDD (2 dígitos) + telefone fixo (8) ou celular (9).
const NATIONAL_LENGTHS = [10, 11]

function toInternationalDigits(phone) {
  const digits = phone.replace(/\D/g, '')

  if (NATIONAL_LENGTHS.includes(digits.length)) {
    return BRAZIL_COUNTRY_CODE + digits
  }

  const nationalPart = digits.slice(BRAZIL_COUNTRY_CODE.length)
  if (digits.startsWith(BRAZIL_COUNTRY_CODE) && NATIONAL_LENGTHS.includes(nationalPart.length)) {
    return digits
  }

  throw new Error(`Telefone inválido: informe DDD e número (recebido "${phone}").`)
}

/**
 * Link para abrir uma conversa no WhatsApp com um telefone brasileiro.
 * A mensagem é opcional e chega preenchida para o paciente enviar.
 */
export function buildWhatsAppUrl(phone, message = '') {
  const url = `https://wa.me/${toInternationalDigits(phone)}`
  const text = message.trim()

  return text ? `${url}?text=${encodeURIComponent(text)}` : url
}

export function formatAddressLine({ street, district, city, state, postalCode }) {
  return `${street}, ${district}, ${city} - ${state}, ${postalCode}`
}

/** Link do Google Maps que abre a rota até o endereço informado. */
export function buildDirectionsUrl(addressLine) {
  const destination = addressLine.trim()

  if (!destination) {
    throw new Error('Informe o endereço de destino para montar a rota.')
  }

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
}
