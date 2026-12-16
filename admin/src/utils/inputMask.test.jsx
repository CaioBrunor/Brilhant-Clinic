// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  applyMask,
  dayOfMonthMask,
  maskInput,
  moneyMask,
  monthMask,
  perAppointmentMask,
  phoneMask,
  quantityMask,
  recoveryMask,
  totpMask,
  withMask,
} from './inputMask.js'

afterEach(cleanup)

/** Digita no fim do campo e devolve o que ficou. */
const typeAtEnd = (value, text) => maskInput(phoneMask, { value: value + text }).value

/** Backspace com o cursor no fim: o navegador tira o último caractere e a máscara refaz o resto. */
const backspaceAtEnd = (value) =>
  maskInput(phoneMask, { value: value.slice(0, -1), deleting: 'backward' }).value

describe('phoneMask: formato enquanto a pessoa digita', () => {
  it.each([
    ['8', '(8'],
    ['83', '(83'],
    ['839', '(83) 9'],
    ['839880', '(83) 9880'],
    ['8398808', '(83) 9880-8'],
    ['8333334444', '(83) 3333-4444'],
    ['83988081231', '(83) 98808-1231'],
  ])('%s vira %s', (digits, expected) => {
    expect(maskInput(phoneMask, { value: digits }).value).toBe(expected)
  })

  it('digitando número a número, o campo vai ficando formatado', () => {
    let value = ''
    const shown = []

    for (const digit of '83988081231') {
      value = typeAtEnd(value, digit)
      shown.push(value)
    }

    expect(shown).toEqual([
      '(8',
      '(83',
      '(83) 9',
      '(83) 98',
      '(83) 988',
      '(83) 9880',
      '(83) 9880-8',
      '(83) 9880-81',
      '(83) 9880-812',
      '(83) 9880-8123',
      '(83) 98808-1231',
    ])
  })

  it('ignora letras e símbolos', () => {
    expect(maskInput(phoneMask, { value: '(83) 9a8b8$0' }).value).toBe('(83) 9880')
  })

  it('ignora dígitos além do limite', () => {
    expect(typeAtEnd('(83) 98808-1231', '9')).toBe('(83) 98808-1231')
  })

  it('campo vazio continua vazio', () => {
    expect(maskInput(phoneMask, { value: '' })).toEqual({ value: '', caret: 0 })
  })
})

describe('phoneMask: valor colado ou preenchido pelo navegador', () => {
  it.each([
    '+55 83 98808-1231',
    '+5583988081231',
    '5583988081231',
    '55 (83) 98808-1231',
    '083988081231',
    '(83)98808-1231',
    '83 98808 1231',
    '83.98808.1231',
  ])('%s vira (83) 98808-1231', (pasted) => {
    expect(maskInput(phoneMask, { value: pasted }).value).toBe('(83) 98808-1231')
  })

  it('fixo colado com +55', () => {
    expect(maskInput(phoneMask, { value: '+55 83 3333-4444' }).value).toBe('(83) 3333-4444')
  })

  it('55 é DDD (RS): não é descartado enquanto a pessoa digita', () => {
    let value = ''

    for (const digit of '55988081231') {
      value = typeAtEnd(value, digit)
    }

    expect(value).toBe('(55) 98808-1231')
  })

  it('55 como DDD: um dígito a mais no fim é ignorado, não desloca o número', () => {
    expect(typeAtEnd('(55) 98808-1231', '2')).toBe('(55) 98808-1231')
  })

  it('zero de discagem sai', () => {
    expect(maskInput(phoneMask, { value: '0' }).value).toBe('')
    expect(maskInput(phoneMask, { value: '083' }).value).toBe('(83')
  })

  it('o cursor fica no fim do texto colado', () => {
    expect(maskInput(phoneMask, { value: '+55 83 98808-1231' }).caret).toBe('(83) 98808-1231'.length)
  })
})

describe('phoneMask: apagar com o cursor no fim', () => {
  it('Backspace sempre apaga exatamente um dígito, até esvaziar', () => {
    let value = '(83) 98808-1231'
    const steps = []

    while (value) {
      value = backspaceAtEnd(value)
      steps.push(value)
    }

    expect(steps).toEqual([
      '(83) 9880-8123',
      '(83) 9880-812',
      '(83) 9880-81',
      '(83) 9880-8',
      '(83) 9880',
      '(83) 988',
      '(83) 98',
      '(83) 9',
      '(83',
      '(8',
      '',
    ])
  })
})

describe('maskInput: cursor em edições no meio', () => {
  it('digitar no meio deixa o cursor logo depois do dígito digitado', () => {
    // "(83) 98|808-1231" e a pessoa digita 7: o navegador devolve o texto com o 7 e o cursor depois dele.
    const result = maskInput(phoneMask, { value: '(83) 987808-1231', caret: 8 })

    expect(result).toEqual({ value: '(83) 98780-8123', caret: 8 })
  })

  it('digitar logo antes de um separador mantém o cursor depois do dígito', () => {
    // "(83|) 9880" e a pessoa digita 9 antes do ")".
    const result = maskInput(phoneMask, { value: '(839) 9880', caret: 4 })

    expect(result).toEqual({ value: '(83) 9988-0', caret: 6 })
  })

  it('apagar um dígito no meio deixa o cursor onde ele estava', () => {
    // "(83) 988|08-1231" e a pessoa dá Backspace no 8.
    const result = maskInput(phoneMask, { value: '(83) 9808-1231', caret: 7, deleting: 'backward' })

    expect(result).toEqual({ value: '(83) 9808-1231', caret: 7 })
  })

  it('Backspace sobre o espaço apaga o dígito anterior em vez de travar', () => {
    // "(83) |9880": o espaço some, a máscara o recolocaria e o Backspace não andaria.
    const result = maskInput(phoneMask, { value: '(83)9880', caret: 4, deleting: 'backward' })

    expect(result).toEqual({ value: '(89) 880', caret: 2 })
  })

  it('Backspace sobre o hífen apaga o dígito anterior', () => {
    // "(83) 9880-|8123": o hífen some.
    const result = maskInput(phoneMask, { value: '(83) 98808123', caret: 9, deleting: 'backward' })

    expect(result).toEqual({ value: '(83) 9888-123', caret: 8 })
  })

  it('Delete sobre o ")" apaga o dígito seguinte', () => {
    // "(83|) 9880": o ")" some, o cursor fica onde está.
    const result = maskInput(phoneMask, { value: '(83 9880', caret: 3, deleting: 'forward' })

    expect(result).toEqual({ value: '(83) 880', caret: 3 })
  })

  it('apagar uma seleção que atravessa o separador não apaga um dígito a mais', () => {
    // "(8|3) |98808-1231" com "3) " selecionado e Backspace: saíram 3 caracteres de uma vez.
    const result = maskInput(phoneMask, { value: '(898808-1231', caret: 2, deleting: 'backward', removed: 3 })

    expect(result).toEqual({ value: '(89) 8808-1231', caret: 2 })
  })

  it('Delete sobre uma seleção que atravessa o separador também não apaga um dígito a mais', () => {
    const result = maskInput(phoneMask, { value: '(898808-1231', caret: 2, deleting: 'forward', removed: 3 })

    expect(result).toEqual({ value: '(89) 8808-1231', caret: 2 })
  })

  it('sem exclusão informada, o separador apagado só é recolocado', () => {
    const result = maskInput(phoneMask, { value: '(83)9880', caret: 4 })

    expect(result).toEqual({ value: '(83) 9880', caret: 3 })
  })

  it('Backspace logo depois do "(" não apaga nada nem trava', () => {
    const result = maskInput(phoneMask, { value: '83', caret: 0, deleting: 'backward' })

    expect(result.value).toBe('(83')
  })
})

function PhoneInput() {
  return <input aria-label="Telefone" type="tel" onChange={(event) => applyMask(phoneMask, event)} />
}

/** Simula o que o navegador faz: troca o texto, põe o cursor e dispara o evento de entrada. */
function edit(input, value, caret, inputType) {
  fireEvent.input(input, { target: { value, selectionStart: caret, selectionEnd: caret }, inputType })
}

describe('applyMask no campo', () => {
  function renderField() {
    render(<PhoneInput />)
    const input = screen.getByLabelText('Telefone')
    input.focus()
    return input
  }

  it('formata o que a pessoa digita e põe o cursor no fim', () => {
    const input = renderField()

    fireEvent.input(input, { target: { value: '83988081231' } })

    expect(input.value).toBe('(83) 98808-1231')
    expect(input.selectionStart).toBe(15)
  })

  it('formata o texto colado', () => {
    const input = renderField()

    fireEvent.input(input, { target: { value: '+55 83 98808-1231' }, inputType: 'insertFromPaste' })

    expect(input.value).toBe('(83) 98808-1231')
  })

  it('digitar no meio não leva o cursor para o fim', () => {
    const input = renderField()
    fireEvent.input(input, { target: { value: '83988081231' } })

    edit(input, '(83) 987808-1231', 8, 'insertText')

    expect(input.value).toBe('(83) 98780-8123')
    expect(input.selectionStart).toBe(8)
  })

  it('Backspace no fim apaga um dígito, sem travar no separador', () => {
    const input = renderField()
    fireEvent.input(input, { target: { value: '8398' } })
    expect(input.value).toBe('(83) 98')

    // Backspace: o navegador tira o "8" final; depois o "9"; depois o espaço some junto com ")".
    for (const expected of ['(83) 9', '(83', '(8']) {
      const next = input.value.slice(0, -1)
      fireEvent.input(input, { target: { value: next }, inputType: 'deleteContentBackward' })
      expect(input.value).toBe(expected)
    }
  })

  it('Backspace sobre o espaço apaga o dígito anterior no campo', () => {
    const input = renderField()
    fireEvent.input(input, { target: { value: '839880' } })
    expect(input.value).toBe('(83) 9880')

    edit(input, '(83)9880', 4, 'deleteContentBackward')

    expect(input.value).toBe('(89) 880')
    expect(input.selectionStart).toBe(2)
  })

  it('apagar uma seleção que atravessa o separador não apaga um dígito a mais no campo', () => {
    const input = renderField()
    fireEvent.input(input, { target: { value: '83988081231' } })
    expect(input.value).toBe('(83) 98808-1231')

    // Seleciona "3) " e Backspace: o navegador devolve o texto sem os 3 caracteres.
    edit(input, '(898808-1231', 2, 'deleteContentBackward')

    expect(input.value).toBe('(89) 8808-1231')
    expect(input.selectionStart).toBe(2)
  })

  it('o primeiro Backspace sobre um valor que não passou pela máscara (valor inicial) funciona', () => {
    render(<input aria-label="Telefone" type="tel" defaultValue="(83) 9880" onChange={(event) => applyMask(phoneMask, event)} />)
    const input = screen.getByLabelText('Telefone')
    input.focus()

    edit(input, '(83)9880', 4, 'deleteContentBackward')

    expect(input.value).toBe('(89) 880')
  })

  it.each([
    ['mais longo e de outro número', '83988081231'],
    ['mais curto', '8'],
  ])('valor trocado por fora da máscara (reset): o valor guardado %s não conta, e o Backspace no espaço apaga o dígito', (_case, typed) => {
    const input = renderField()
    fireEvent.input(input, { target: { value: typed } })
    input.value = '(11) 2345'

    edit(input, '(11)2345', 4, 'deleteContentBackward')

    expect(input.value).toBe('(12) 345')
    expect(input.selectionStart).toBe(2)
  })

  it('Delete sobre o ")" apaga o dígito seguinte no campo', () => {
    const input = renderField()
    fireEvent.input(input, { target: { value: '839880' } })

    edit(input, '(83 9880', 3, 'deleteContentForward')

    expect(input.value).toBe('(83) 880')
    expect(input.selectionStart).toBe(3)
  })

  it('sem inputType, o separador apagado é só recolocado e nenhum dígito some', () => {
    const input = renderField()
    fireEvent.input(input, { target: { value: '839880' } })

    edit(input, '(83)9880', 4, undefined)

    expect(input.value).toBe('(83) 9880')
  })

  it('não rouba o foco de outro campo', () => {
    render(
      <>
        <PhoneInput />
        <button type="button">Outro</button>
      </>,
    )
    const input = screen.getByLabelText('Telefone')
    const other = screen.getByRole('button', { name: 'Outro' })
    other.focus()

    fireEvent.input(input, { target: { value: '839' } })

    expect(document.activeElement).toBe(other)
    expect(input.value).toBe('(83) 9')
  })
})

describe('withMask', () => {
  it('formata antes de repassar o evento ao onChange do formulário', () => {
    const registration = { name: 'phone', onBlur: vi.fn(), onChange: vi.fn((event) => event.target.value) }
    render(<input aria-label="Telefone" {...withMask(phoneMask, registration)} />)
    const input = screen.getByLabelText('Telefone')

    fireEvent.input(input, { target: { value: '83988081231' } })

    expect(registration.onChange).toHaveBeenCalledTimes(1)
    expect(registration.onChange.mock.results[0].value).toBe('(83) 98808-1231')
    expect(input.getAttribute('name')).toBe('phone')
  })
})

describe('totpMask: código do app, "123 456"', () => {
  it.each([
    ['1', '1'],
    ['123', '123'],
    ['1234', '123 4'],
    ['123456', '123 456'],
  ])('%s vira %s', (typed, expected) => {
    expect(maskInput(totpMask, { value: typed }).value).toBe(expected)
  })

  it.each(['123456', '123 456', '123-456', ' 123456 ', '123.456'])('colar "%s" funciona', (pasted) => {
    expect(maskInput(totpMask, { value: pasted }).value).toBe('123 456')
  })

  it('só aceita números e no máximo 6', () => {
    expect(maskInput(totpMask, { value: '12a3b4c5d6' }).value).toBe('123 456')
    expect(maskInput(totpMask, { value: '123 4567' }).value).toBe('123 456')
  })

  it('Backspace no fim apaga um dígito por vez, também depois do espaço', () => {
    let value = '123 456'
    const steps = []

    while (value) {
      value = maskInput(totpMask, { value: value.slice(0, -1), deleting: 'backward' }).value
      steps.push(value)
    }

    expect(steps).toEqual(['123 45', '123 4', '123', '12', '1', ''])
  })

  it('Backspace sobre o espaço apaga o dígito anterior', () => {
    // "123 |456": o espaço some.
    const result = maskInput(totpMask, { value: '123456', caret: 3, deleting: 'backward' })

    expect(result).toEqual({ value: '124 56', caret: 2 })
  })

  it('apagar uma seleção que atravessa o espaço não apaga um dígito a mais', () => {
    // "12|3 |456" com "3 " selecionado e Backspace.
    const result = maskInput(totpMask, { value: '12456', caret: 2, deleting: 'backward', removed: 2 })

    expect(result).toEqual({ value: '124 56', caret: 2 })
  })

  it('apagar uma seleção que atravessa o espaço, no campo, mantém os outros dígitos', () => {
    render(<input aria-label="Código" onChange={(event) => applyMask(totpMask, event)} />)
    const input = screen.getByLabelText('Código')
    input.focus()
    fireEvent.input(input, { target: { value: '123456' } })

    fireEvent.input(input, {
      target: { value: '12456', selectionStart: 2, selectionEnd: 2 },
      inputType: 'deleteContentBackward',
    })

    expect(input.value).toBe('124 56')
  })

  it('digitar no meio mantém o cursor depois do dígito', () => {
    // "12|3 456" e a pessoa digita 9: passa de 6 dígitos e o último é descartado.
    const result = maskInput(totpMask, { value: '1293 456', caret: 3 })

    expect(result).toEqual({ value: '129 345', caret: 3 })
  })
})

describe('recoveryMask: código de recuperação, "ABCDE-FGHJK"', () => {
  it.each([
    ['a', 'A'],
    ['abcde', 'ABCDE'],
    ['abcdef', 'ABCDE-F'],
    ['abcdefghjk', 'ABCDE-FGHJK'],
  ])('%s vira %s', (typed, expected) => {
    expect(maskInput(recoveryMask, { value: typed }).value).toBe(expected)
  })

  it.each(['abcdefghjk', 'ABCDE-FGHJK', 'abcde fghjk', ' abcde-fghjk ', 'abcde - fghjk'])(
    'colar "%s" funciona',
    (pasted) => {
      expect(maskInput(recoveryMask, { value: pasted }).value).toBe('ABCDE-FGHJK')
    },
  )

  it('aceita letras e números, ignora símbolos e passa de 10 caracteres não', () => {
    expect(maskInput(recoveryMask, { value: 'a1!b2@c3#d4$e5%f6' }).value).toBe('A1B2C-3D4E5')
  })

  it('Backspace no fim apaga um caractere por vez, também depois do hífen', () => {
    let value = 'ABCDE-FG'
    const steps = []

    while (value) {
      value = maskInput(recoveryMask, { value: value.slice(0, -1), deleting: 'backward' }).value
      steps.push(value)
    }

    expect(steps).toEqual(['ABCDE-F', 'ABCDE', 'ABCD', 'ABC', 'AB', 'A', ''])
  })

  it('apagar uma seleção que atravessa o hífen não apaga um caractere a mais', () => {
    // "ABCD|E-|FGHJK" com "E-" selecionado e Backspace.
    const result = maskInput(recoveryMask, { value: 'ABCDFGHJK', caret: 4, deleting: 'backward', removed: 2 })

    expect(result).toEqual({ value: 'ABCDF-GHJK', caret: 4 })
  })

  it('Backspace sobre o hífen apaga o caractere anterior', () => {
    // "ABCDE-|FG": o hífen some.
    const result = maskInput(recoveryMask, { value: 'ABCDEFG', caret: 5, deleting: 'backward' })

    expect(result).toEqual({ value: 'ABCDF-G', caret: 4 })
  })
})

describe('dayOfMonthMask: dia do mês, só números', () => {
  it.each([
    ['5', '5'],
    ['05', '05'],
    ['31', '31'],
    ['311', '31'],
    ['a1b2', '12'],
    [' 7 ', '7'],
    ['1/2', '12'],
  ])('%s vira %s', (typed, expected) => {
    expect(maskInput(dayOfMonthMask, { value: typed }).value).toBe(expected)
  })

  it('Backspace apaga um dígito por vez até esvaziar', () => {
    let value = '28'
    const steps = []

    while (value) {
      value = maskInput(dayOfMonthMask, { value: value.slice(0, -1), deleting: 'backward' }).value
      steps.push(value)
    }

    expect(steps).toEqual(['2', ''])
  })
})

describe('monthMask: mês e ano, "MM/AAAA"', () => {
  it.each([
    ['1', '1'],
    ['12', '12'],
    ['122', '12/2'],
    ['1220', '12/20'],
    ['122026', '12/2026'],
    ['1220267', '12/2026'],
  ])('digitar %s mostra %s', (typed, expected) => {
    expect(maskInput(monthMask, { value: typed }).value).toBe(expected)
  })

  it.each(['12/2026', '12 2026', '12-2026', '12.2026', ' 122026 ', '12/20/26'])('colar "%s" funciona', (pasted) => {
    expect(maskInput(monthMask, { value: pasted }).value).toBe('12/2026')
  })

  it('só aceita números', () => {
    expect(maskInput(monthMask, { value: '1a2b2c0d2e6' }).value).toBe('12/2026')
  })

  it('Backspace no fim apaga um dígito por vez, sem travar na barra', () => {
    let value = '12/2026'
    const steps = []

    while (value) {
      value = maskInput(monthMask, { value: value.slice(0, -1), deleting: 'backward' }).value
      steps.push(value)
    }

    expect(steps).toEqual(['12/202', '12/20', '12/2', '12', '1', ''])
  })

  it('Backspace sobre a barra apaga o dígito anterior em vez de travar', () => {
    // "12/|2026": a barra some, a máscara a recolocaria.
    const result = maskInput(monthMask, { value: '122026', caret: 2, deleting: 'backward' })

    expect(result).toEqual({ value: '12/026', caret: 1 })
  })

  it('apagar uma seleção que atravessa a barra não apaga um dígito a mais', () => {
    // "1|2/|2026" com "2/" selecionado e Backspace.
    const result = maskInput(monthMask, { value: '12026', caret: 1, deleting: 'backward', removed: 2 })

    expect(result).toEqual({ value: '12/026', caret: 1 })
  })

  it('digitar no meio mantém o cursor logo depois do dígito', () => {
    // "1|2/2026" e a pessoa digita 0: passa de 6 dígitos e o último é descartado.
    const result = maskInput(monthMask, { value: '102/2026', caret: 2 })

    expect(result).toEqual({ value: '10/2202', caret: 2 })
  })

  it('no campo, digitar 122026 mostra 12/2026 com o cursor no fim', () => {
    render(<input aria-label="Mês" onChange={(event) => applyMask(monthMask, event)} />)
    const input = screen.getByLabelText('Mês')
    input.focus()

    fireEvent.input(input, { target: { value: '122026' } })

    expect(input.value).toBe('12/2026')
    expect(input.selectionStart).toBe(7)
  })
})

describe('quantityMask: quantidade inteira, só números', () => {
  it.each([
    ['5', '5'],
    ['49', '49'],
    ['99999', '99999'],
    ['999999', '99999'],
    ['1a2b3', '123'],
    ['1.234', '1234'],
    ['-5', '5'],
    ['', ''],
  ])('%s vira %s', (typed, expected) => {
    expect(maskInput(quantityMask, { value: typed }).value).toBe(expected)
  })

  it('o "por atendimento" vai até 3 dígitos', () => {
    expect(maskInput(perAppointmentMask, { value: '9999' }).value).toBe('999')
    expect(maskInput(perAppointmentMask, { value: '12' }).value).toBe('12')
  })

  it('Backspace apaga um dígito por vez', () => {
    expect(maskInput(quantityMask, { value: '4', deleting: 'backward' }).value).toBe('4')
    expect(maskInput(quantityMask, { value: '12', deleting: 'backward' }).value).toBe('12')
  })
})

describe('moneyMask: valor em reais, só números e a vírgula dos centavos', () => {
  it.each([
    ['120', '120'],
    ['1200', '1.200'],
    ['1234567', '1.234.567'],
    ['12345678', '1.234.567'],
    ['120,5', '120,5'],
    ['120,50', '120,50'],
    ['120,567', '120,56'],
    ['120,', '120,'],
    ['1200,5', '1.200,5'],
    ['R$ 1.234,56', '1.234,56'],
    ['R$ 80', '80'],
    [',5', '0,5'],
    [',', '0,'],
    ['abc', ''],
    ['', ''],
    ['007', '7'],
    ['0', '0'],
    ['00', '0'],
    ['0,5', '0,5'],
    ['12,3,4', '12,34'],
  ])('%j vira %j', (typed, expected) => {
    expect(maskInput(moneyMask, { value: typed }).value).toBe(expected)
  })

  it.each([
    ['120.50', '120,50'],
    ['120.5', '120,5'],
    ['1.234', '1.234'],
    ['1.234.567', '1.234.567'],
    ['1234.56', '1.234,56'],
  ])('colado "%s" vira "%s" (o ponto de centavos vale como vírgula; o de milhar continua milhar)', (pasted, expected) => {
    expect(maskInput(moneyMask, { value: pasted }).value).toBe(expected)
  })

  it('digitando número a número, o ponto de milhar aparece sozinho e o cursor fica no fim', () => {
    let value = ''
    const shown = []

    for (const digit of '12345') {
      value = maskInput(moneyMask, { value: value + digit }).value
      shown.push(value)
    }

    expect(shown).toEqual(['1', '12', '123', '1.234', '12.345'])
    expect(maskInput(moneyMask, { value: '1234' }).caret).toBe('1.234'.length)
  })

  it('Backspace no fim de "1.200" não vira centavos: apaga um dígito e mantém o milhar', () => {
    // O navegador tira o último caractere: "1.20". Numa exclusão, o ponto é sempre de milhar.
    expect(maskInput(moneyMask, { value: '1.20', deleting: 'backward' }).value).toBe('120')
    expect(maskInput(moneyMask, { value: '12.34', deleting: 'backward' }).value).toBe('1.234')
  })

  it('Backspace sobre o ponto apaga o dígito ao lado, em vez de travar', () => {
    // "1.|234": o ponto some, a máscara o recolocaria.
    const result = maskInput(moneyMask, { value: '1234', caret: 1, deleting: 'backward' })

    expect(result).toEqual({ value: '234', caret: 0 })
  })

  it('digitar no meio mantém o cursor depois do dígito (o ponto novo não o desloca)', () => {
    // "1.2|34" e a pessoa digita 5: "1.2534", com o cursor depois do 5.
    const result = maskInput(moneyMask, { value: '1.2534', caret: 4 })

    expect(result).toEqual({ value: '12.534', caret: 4 })
  })

  it('no campo, digitar "1200" mostra "1.200" com o cursor no fim', () => {
    render(<input aria-label="Valor" onChange={(event) => applyMask(moneyMask, event)} />)
    const input = screen.getByLabelText('Valor')
    input.focus()

    fireEvent.input(input, { target: { value: '1200' } })

    expect(input.value).toBe('1.200')
    expect(input.selectionStart).toBe(5)
  })

  it('no campo, apagar o último dígito de "1.200" mostra "120", não "1,20"', () => {
    render(<input aria-label="Valor" onChange={(event) => applyMask(moneyMask, event)} />)
    const input = screen.getByLabelText('Valor')
    input.focus()
    fireEvent.input(input, { target: { value: '1200' } })

    fireEvent.input(input, { target: { value: '1.20', selectionStart: 4, selectionEnd: 4 }, inputType: 'deleteContentBackward' })

    expect(input.value).toBe('120')
  })
})

