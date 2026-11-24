const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** Valor em reais a partir de centavos inteiros: 120000 → "R$ 1.200,00". */
export function formatPrice(cents) {
  return currency.format(cents / 100)
}
