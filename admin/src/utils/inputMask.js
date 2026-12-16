/*
 * Máscara de digitação, sem biblioteca. A pessoa digita só os caracteres úteis (dígitos) e o campo
 * põe sozinho parênteses, espaço e hífen.
 *
 * Uma máscara é `{ max, isKept(char), strip(texto), format(caracteres) }`:
 *  - `isKept`: quais caracteres do texto são "úteis" (o resto é enfeite que a máscara recoloca);
 *  - `strip`: do texto bruto (digitado, colado ou preenchido pelo navegador) tira os úteis; recebe
 *    também `{ deleting }` (a mudança foi uma exclusão), que só a máscara de valor usa;
 *  - `format`: mostra os caracteres úteis (já limitados a `max`) com o enfeite.
 *
 * O cursor é refeito contando os caracteres úteis que ficaram antes dele, não pela posição no texto.
 * É isso que o mantém logo depois do que foi digitado, mesmo quando a máscara insere ou tira enfeite.
 */

const DIGIT = /\d/
const NATIONAL_PHONE_MAX = 11

/** Telefone brasileiro: "(83) 98808-1231" (celular) ou "(83) 3333-4444" (fixo). */
export const phoneMask = {
  max: NATIONAL_PHONE_MAX,
  isKept: (char) => DIGIT.test(char),
  strip(raw) {
    const text = raw.trimStart()
    let digits = raw.replace(/\D/g, '')
    // O 55 do país só sai com "+" ou com 12 a 13 dígitos num texto que não é o nosso formato (colado
    // ou preenchido pelo navegador). 55 também é DDD (RS): quem digita "(55) ..." não pode perdê-lo,
    // nem ter o número deslocado por um dígito a mais no fim.
    const withCountryCode =
      text.startsWith('+') || ((digits.length === 12 || digits.length === 13) && !text.startsWith('('))

    if (withCountryCode && digits.startsWith('55')) {
      digits = digits.slice(2)
    }

    // Zero de discagem interurbana antes do DDD.
    return digits.startsWith('0') ? digits.slice(1) : digits
  },
  format(digits) {
    if (digits.length === 0) {
      return ''
    }

    if (digits.length <= 2) {
      return `(${digits}`
    }

    const area = digits.slice(0, 2)
    const local = digits.slice(2)

    if (digits.length <= 6) {
      return `(${area}) ${local}`
    }

    // Celular (11 dígitos) separa 5 + 4; fixo e números incompletos, 4 + o resto.
    const split = digits.length === NATIONAL_PHONE_MAX ? 5 : 4

    return `(${area}) ${local.slice(0, split)}-${local.slice(split)}`
  },
}

const CODE_SEPARATOR_AFTER = 3
const RECOVERY_SEPARATOR_AFTER = 5

/** Código de 6 dígitos do app autenticador, como o Google Authenticator o mostra: "123 456". */
export const totpMask = {
  max: 6,
  isKept: (char) => DIGIT.test(char),
  strip: (raw) => raw.replace(/\D/g, ''),
  format: (digits) =>
    digits.length > CODE_SEPARATOR_AFTER
      ? `${digits.slice(0, CODE_SEPARATOR_AFTER)} ${digits.slice(CODE_SEPARATOR_AFTER)}`
      : digits,
}

/** Código de recuperação: 10 letras ou números em maiúsculas, "ABCDE-FGHJK". */
export const recoveryMask = {
  max: 10,
  isKept: (char) => /[A-Za-z0-9]/.test(char),
  strip: (raw) => raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase(),
  format: (chars) =>
    chars.length > RECOVERY_SEPARATOR_AFTER
      ? `${chars.slice(0, RECOVERY_SEPARATOR_AFTER)}-${chars.slice(RECOVERY_SEPARATOR_AFTER)}`
      : chars,
}

const MONTH_SEPARATOR_AFTER = 2
const QUANTITY_MAX = 5
const PER_APPOINTMENT_MAX = 3
const MONEY_INTEGER_MAX = 7
const MONEY_CENTS_MAX = 2
const THOUSANDS = /\B(?=(\d{3})+(?!\d))/g

const digitsOnly = (raw) => raw.replace(/\D/g, '')

/** Quantidade inteira de um produto (0 a 99.999): só dígitos, sem separador. */
export const quantityMask = {
  max: QUANTITY_MAX,
  isKept: (char) => DIGIT.test(char),
  strip: digitsOnly,
  format: (digits) => digits,
}

/** Quantidade usada por atendimento (1 a 999): só dígitos, até três. */
export const perAppointmentMask = { ...quantityMask, max: PER_APPOINTMENT_MAX }

// Onde começam os centavos: a primeira vírgula; sem vírgula, o último ponto só se vier com 1 ou 2 dígitos
// depois dele (texto colado, "120.50": o ponto de milhar sempre tem 3). Numa exclusão, o ponto é sempre de
// milhar: apagar o "0" de "1.200" dá "1.20", que é 120, não R$ 1,20.
function splitMoney(text, deleting) {
  const comma = text.indexOf(',')

  if (comma >= 0) {
    return [text.slice(0, comma), text.slice(comma + 1)]
  }

  const dot = text.lastIndexOf('.')
  const after = text.slice(dot + 1)

  if (!deleting && dot >= 0 && after.length >= 1 && after.length <= MONEY_CENTS_MAX) {
    return [text.slice(0, dot), after]
  }

  return [text, null]
}

/**
 * Valor em reais (docs/design-painel-administrativo.md, 7.9.3): "120" fica "120" e vale R$ 120,00; "1200"
 * vira "1.200" na hora; os centavos só entram com a vírgula ("120,5"), então quem digita 120 nunca recebe 1,20.
 * Até 7 dígitos antes da vírgula e 2 depois; zeros à esquerda saem. Quem lê os centavos é `parseMoney`.
 */
export const moneyMask = {
  max: MONEY_INTEGER_MAX + 1 + MONEY_CENTS_MAX,
  isKept: (char) => DIGIT.test(char) || char === ',',
  strip(raw, { deleting = false } = {}) {
    const [whole, cents] = splitMoney(raw.replace(/R\$/gi, '').replace(/[^\d,.]/g, ''), deleting)
    const integer = digitsOnly(whole).replace(/^0+(?=\d)/, '').slice(0, MONEY_INTEGER_MAX)

    if (cents === null) {
      return integer
    }

    return `${integer || '0'},${digitsOnly(cents).slice(0, MONEY_CENTS_MAX)}`
  },
  format(chars) {
    const [integer, cents] = chars.split(',')
    const grouped = integer.replace(THOUSANDS, '.')

    return cents === undefined ? grouped : `${grouped},${cents}`
  },
}

/** Dia do mês de um gasto fixo: só dígitos, até dois. Se vale de 1 a 31, quem confere é a validação. */
export const dayOfMonthMask = {
  max: 2,
  isKept: (char) => DIGIT.test(char),
  strip: (raw) => raw.replace(/\D/g, ''),
  format: (digits) => digits,
}

/** Mês e ano, "03/2027": a pessoa digita `032027` (ou cola com barra, espaço ou hífen) e o campo põe a barra. */
export const monthMask = {
  max: 6,
  isKept: (char) => DIGIT.test(char),
  strip: (raw) => raw.replace(/\D/g, ''),
  format: (digits) =>
    digits.length > MONTH_SEPARATOR_AFTER
      ? `${digits.slice(0, MONTH_SEPARATOR_AFTER)}/${digits.slice(MONTH_SEPARATOR_AFTER)}`
      : digits,
}

function countKept(mask, text) {
  return Array.from(text).filter(mask.isKept).length
}

// Posição logo depois do `kept`-ésimo caractere útil; com 0, depois do enfeite do início ("(").
function caretAfterKept(mask, formatted, kept) {
  let seen = 0

  for (let index = 0; index < formatted.length; index += 1) {
    if (mask.isKept(formatted[index])) {
      if (seen === kept) {
        return index
      }

      seen += 1

      if (seen === kept) {
        return index + 1
      }
    }
  }

  return formatted.length
}

/**
 * Aplica a máscara ao texto que o campo acabou de receber.
 *
 * `caret`: onde ficou o cursor (padrão: no fim). `deleting`: 'backward' (Backspace) ou 'forward'
 * (Delete) quando a mudança foi uma exclusão. `removed`: quantos caracteres a exclusão tirou de uma
 * vez (padrão: 1). Devolve o texto formatado e o cursor.
 *
 * Se um Backspace ou Delete tirou só enfeite (a pessoa apagou o ")" ou o espaço), a máscara o
 * recolocaria e a tecla pareceria travada; então a exclusão vale para o caractere útil ao lado dele.
 * Uma seleção apagada (mais de um caractere) já levou os úteis que a pessoa escolheu: nada mais sai.
 */
export function maskInput(mask, { value, caret = value.length, deleting = null, removed = 1 }) {
  const stripped = mask.strip(value, { deleting: deleting !== null })
  const dropped = countKept(mask, value) - stripped.length
  let chars = stripped.slice(0, mask.max)
  let kept = Math.min(Math.max(0, countKept(mask, value.slice(0, caret)) - dropped), chars.length)

  if (deleting && removed === 1 && mask.format(chars).length > value.length) {
    if (deleting === 'backward' && kept > 0) {
      chars = chars.slice(0, kept - 1) + chars.slice(kept)
      kept -= 1
    } else if (deleting === 'forward') {
      chars = chars.slice(0, kept) + chars.slice(kept + 1)
    }
  }

  const formatted = mask.format(chars)

  return { value: formatted, caret: caretAfterKept(mask, formatted, kept) }
}

// Último valor que a máscara deixou em cada campo, para saber quantos caracteres uma exclusão tirou.
const lastMaskedValues = new WeakMap()

// Toda exclusão tira um trecho que começa no cursor: o texto de antes é o de agora com algo inserido
// ali. Se o valor guardado não fecha com isso (não há, ou o formulário trocou o valor por fora da
// máscara, como num reset), vale a exclusão de 1 caractere.
function countRemoved(previous = '', value, caret) {
  const removed = previous.length - value.length
  const fits = removed > 0 && previous.startsWith(value.slice(0, caret)) && previous.endsWith(value.slice(caret))

  return fits ? removed : 1
}

/**
 * Ligada ao `onChange` de um <input>: formata o valor e repõe o cursor. Chame antes do `onChange` do
 * React Hook Form, que passa a ler o valor já formatado. O cursor só é mexido com o campo em foco.
 */
export function applyMask(mask, event) {
  const input = event.target
  const inputType = event.nativeEvent?.inputType
  const caretAfterChange = input.selectionStart ?? input.value.length
  let deleting = null

  if (inputType === 'deleteContentBackward') {
    deleting = 'backward'
  } else if (inputType === 'deleteContentForward') {
    deleting = 'forward'
  }

  const { value, caret } = maskInput(mask, {
    value: input.value,
    caret: caretAfterChange,
    deleting,
    removed: deleting ? countRemoved(lastMaskedValues.get(input), input.value, caretAfterChange) : 1,
  })

  if (input.value !== value) {
    input.value = value
  }

  lastMaskedValues.set(input, value)

  if (document.activeElement === input) {
    input.setSelectionRange(caret, caret)
  }
}

/**
 * Para campos do React Hook Form: `{...withMask(phoneMask, register('phone'))}`. Devolve o registro com
 * o `onChange` embrulhado, de modo que a máscara roda antes de o formulário ler o valor.
 */
export function withMask(mask, registration) {
  return {
    ...registration,
    onChange(event) {
      applyMask(mask, event)
      return registration.onChange(event)
    },
  }
}
