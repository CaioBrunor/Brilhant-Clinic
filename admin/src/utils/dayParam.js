const DAY_FORMAT = /^\d{4}-\d{2}-\d{2}$/

export function isRealDay(text) {
  if (typeof text !== 'string' || !DAY_FORMAT.test(text)) {
    return false
  }

  const date = new Date(`${text}T12:00:00Z`)

  // "2026-02-30" vira 2 de março: só vale se a data volta igual.
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
}

/**
 * O dia da Agenda a partir do parâmetro `dia` da barra de endereço. Só vale um dia real
 * ("AAAA-MM-DD"); qualquer outro texto volta a hoje. Para a recepção, o dia é levado para dentro da
 * janela (a API recusa o que estiver fora), então um endereço antigo nunca vira um erro.
 */
export function resolveDay(text, today, window) {
  const day = isRealDay(text) ? text : today

  if (!window) {
    return day
  }

  if (day < window.min) {
    return window.min
  }

  return day > window.max ? window.max : day
}
