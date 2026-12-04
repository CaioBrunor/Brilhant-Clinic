/*
 * Dinheiro. Dentro do painel o valor é SEMPRE um inteiro em centavos (nunca um número com vírgula
 * flutuante); só na entrada e na saída vira texto. Só o Financeiro e o diálogo de valor usam isto.
 */
const MINUS = '−'

// Acima disto o valor estouraria o inteiro do banco; a API tem limites menores e decide de verdade.
const MAX_CENTS = 999_999_999_99

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const plainNumber = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// "1.234,56", "1234,56", "1234", "12,5": milhar com ponto (grupos de 3) ou sem, centavos com vírgula.
const AMOUNT = /^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/

/**
 * Lê o que a pessoa digitou ("1.234,56", "1234,56", "1234", "R$ 80") e devolve centavos. Qualquer
 * coisa que não seja um valor claro (vazio, negativo, texto, ponto no lugar da vírgula, mais de duas
 * casas) devolve null: o campo mostra o erro em vez de adivinhar.
 */
export function parseMoney(text) {
  if (typeof text !== 'string') {
    return null
  }

  const amount = text.trim().replace(/^R\$\s*/, '')

  if (!AMOUNT.test(amount)) {
    return null
  }

  const [whole, fraction = ''] = amount.replace(/\./g, '').split(',')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))

  return cents > MAX_CENTS ? null : cents
}

/** "R$ 1.234,56" (espaço sem quebra depois do R$); negativo com o sinal de menos de verdade: "−R$ 80,00". */
export function formatMoney(cents) {
  return cents < 0 ? `${MINUS}${brl.format(-cents / 100)}` : brl.format(cents / 100)
}

/** O valor para dentro do campo, sem o R$: "1.234,56". */
export function formatMoneyInput(cents) {
  return plainNumber.format(cents / 100)
}
