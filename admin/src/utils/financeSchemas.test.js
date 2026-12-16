import { describe, expect, it } from 'vitest'
import {
  buildEntryBody,
  buildEntryChanges,
  buildFixedExpenseBody,
  buildFixedExpenseChanges,
  entrySchema,
  fixedExpenseSchema,
  monthFromInput,
  monthToInput,
} from './financeSchemas.js'

const issues = (result) => result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message }))

const valid = {
  kind: 'EXPENSE',
  amount: '80,00',
  date: '2026-11-20',
  category: ' Material ',
  description: ' Luvas ',
  marketing: false,
}

describe('entrySchema', () => {
  it('aceita um gasto válido e limpa os textos', () => {
    const result = entrySchema.safeParse(valid)

    expect(result.success).toBe(true)
    expect(result.data.category).toBe('Material')
    expect(result.data.description).toBe('Luvas')
  })

  it('o valor precisa ser claro e maior que zero (o 0 só vale no ganho de consulta, não aqui)', () => {
    expect(issues(entrySchema.safeParse({ ...valid, amount: '' }))).toEqual([{ path: 'amount', message: 'Informe o valor.' }])
    expect(issues(entrySchema.safeParse({ ...valid, amount: 'abc' }))[0].message).toBe('Informe um valor, como 150,00.')
    expect(issues(entrySchema.safeParse({ ...valid, amount: '0' }))[0].message).toBe('O valor do lançamento precisa ser maior que zero.')
    expect(issues(entrySchema.safeParse({ ...valid, amount: '-5' }))[0].path).toBe('amount')
  })

  it('o limite é R$ 1.000.000,00', () => {
    expect(entrySchema.safeParse({ ...valid, amount: '1.000.000,00' }).success).toBe(true)
    expect(issues(entrySchema.safeParse({ ...valid, amount: '1.000.000,01' }))[0].message).toBe('O valor passa do limite de R$ 1.000.000,00.')
  })

  it('a data precisa existir', () => {
    expect(issues(entrySchema.safeParse({ ...valid, date: '' }))[0].path).toBe('date')
    expect(issues(entrySchema.safeParse({ ...valid, date: '2026-02-30' }))[0].path).toBe('date')
  })

  it('categoria obrigatória de 1 a 40 caracteres; descrição de até 140', () => {
    expect(issues(entrySchema.safeParse({ ...valid, category: '   ' }))[0].path).toBe('category')
    expect(issues(entrySchema.safeParse({ ...valid, category: 'a'.repeat(41) }))[0].path).toBe('category')
    expect(issues(entrySchema.safeParse({ ...valid, description: 'a'.repeat(141) }))[0].path).toBe('description')
    expect(entrySchema.safeParse({ ...valid, description: '' }).success).toBe(true)
  })
})

describe('buildEntryBody', () => {
  it('gasto com divulgação: marketing viaja', () => {
    const body = buildEntryBody({ ...valid, marketing: true })

    expect(body).toEqual({
      kind: 'EXPENSE',
      amountCents: 8000,
      occurredOn: '2026-11-20',
      category: 'Material',
      description: 'Luvas',
      marketing: true,
    })
  })

  it('"divulgação" só existe no gasto: num ganho marcado por engano, não viaja', () => {
    const body = buildEntryBody({ ...valid, kind: 'INCOME', marketing: true })

    expect(body).not.toHaveProperty('marketing')
  })

  it('sem descrição, o campo não viaja', () => {
    expect(buildEntryBody({ ...valid, description: '' })).not.toHaveProperty('description')
  })

  it('o valor viaja em centavos inteiros, nunca com vírgula', () => {
    expect(buildEntryBody({ ...valid, amount: '1.234,56' }).amountCents).toBe(123456)
  })
})

describe('buildEntryChanges', () => {
  const entry = {
    id: 'e1',
    kind: 'EXPENSE',
    amountCents: 8000,
    occurredOn: '2026-11-20',
    category: 'Material',
    description: 'Luvas',
    marketing: false,
    appointment: null,
  }
  const same = { kind: 'EXPENSE', amount: '80,00', date: '2026-11-20', category: 'Material', description: 'Luvas', marketing: false }

  it('sem mudança, devolve vazio (a tela avisa "Nada foi alterado." e não chama a API)', () => {
    expect(buildEntryChanges(entry, same)).toEqual({})
  })

  it('manda só o que mudou', () => {
    expect(buildEntryChanges(entry, { ...same, amount: '90,00', category: 'Aluguel' })).toEqual({ amountCents: 9000, category: 'Aluguel' })
  })

  it('apagar a descrição manda null', () => {
    expect(buildEntryChanges(entry, { ...same, description: '' })).toEqual({ description: null })
  })

  it('trocar o gasto de divulgação para ganho zera a divulgação junto', () => {
    expect(buildEntryChanges({ ...entry, marketing: true }, { ...same, kind: 'INCOME', marketing: true })).toEqual({ kind: 'INCOME', marketing: false })
  })
})

describe('mês digitado e mês da API', () => {
  it('03/2027 vira 2027-03 e volta', () => {
    expect(monthFromInput('03/2027')).toBe('2027-03')
    expect(monthToInput('2027-03')).toBe('03/2027')
  })

  it.each(['', '3/2027', '13/2027', '00/2027', '03/27', '03-2027', 'abc', '03/1999', '03/2101'])('"%s" não é um mês válido', (text) => {
    expect(monthFromInput(text)).toBeNull()
  })
})

const fixedValid = {
  category: ' Aluguel ',
  description: ' Sala da clínica ',
  amount: '2.500,00',
  day: '5',
  start: '03/2026',
  end: '',
  marketing: false,
}

describe('fixedExpenseSchema', () => {
  it('aceita um gasto fixo válido e limpa os textos', () => {
    const result = fixedExpenseSchema.safeParse(fixedValid)

    expect(result.success).toBe(true)
    expect(result.data.category).toBe('Aluguel')
    expect(result.data.description).toBe('Sala da clínica')
  })

  it('o valor tem as mesmas regras do lançamento: claro, maior que zero, até R$ 1.000.000,00', () => {
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, amount: '' }))).toEqual([{ path: 'amount', message: 'Informe o valor.' }])
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, amount: '0' }))[0].message).toBe('O valor do lançamento precisa ser maior que zero.')
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, amount: '1.000.000,01' }))[0].message).toBe('O valor passa do limite de R$ 1.000.000,00.')
  })

  it.each(['', '0', '32', '99'])('o dia "%s" é recusado', (day) => {
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, day }))).toEqual([{ path: 'day', message: 'Use um dia de 1 a 31.' }])
  })

  it.each(['1', '05', '31'])('o dia "%s" vale', (day) => {
    expect(fixedExpenseSchema.safeParse({ ...fixedValid, day }).success).toBe(true)
  })

  it('o mês de início precisa ser um mês e um ano', () => {
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, start: '' }))).toEqual([
      { path: 'start', message: 'Escreva o mês e o ano, como 03/2027.' },
    ])
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, start: '13/2026' }))[0].path).toBe('start')
  })

  it('o mês de fim é opcional, mas se vier precisa ser válido e não antes do início', () => {
    expect(fixedExpenseSchema.safeParse({ ...fixedValid, end: '03/2026' }).success).toBe(true)
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, end: '13/2026' }))).toEqual([
      { path: 'end', message: 'Escreva o mês e o ano, como 03/2027.' },
    ])
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, end: '02/2026' }))).toEqual([
      { path: 'end', message: 'O mês de fim não pode ser antes do início.' },
    ])
  })

  it('a categoria é obrigatória e tem até 40; a descrição até 140', () => {
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, category: ' ' }))[0].path).toBe('category')
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, category: 'a'.repeat(41) }))[0].path).toBe('category')
    expect(issues(fixedExpenseSchema.safeParse({ ...fixedValid, description: 'a'.repeat(141) }))[0].path).toBe('description')
  })
})

describe('buildFixedExpenseBody', () => {
  it('monta o corpo do cadastro em centavos e meses AAAA-MM, sem os campos vazios', () => {
    expect(buildFixedExpenseBody({ ...fixedValid, end: '' })).toEqual({
      category: 'Aluguel',
      description: 'Sala da clínica',
      amountCents: 250000,
      dayOfMonth: 5,
      startMonth: '2026-03',
      marketing: false,
    })
  })

  it('com mês de fim, ele vai; sem descrição, a descrição não viaja', () => {
    expect(buildFixedExpenseBody({ ...fixedValid, description: ' ', end: '12/2026' })).toEqual({
      category: 'Aluguel',
      amountCents: 250000,
      dayOfMonth: 5,
      startMonth: '2026-03',
      endMonth: '2026-12',
      marketing: false,
    })
  })
})

describe('buildFixedExpenseChanges', () => {
  const fixed = {
    category: 'Aluguel',
    description: 'Sala da clínica',
    amountCents: 250000,
    dayOfMonth: 5,
    startMonth: '2026-03',
    endMonth: null,
    marketing: false,
  }
  const same = { category: 'Aluguel', description: 'Sala da clínica', amount: '2.500,00', day: '5', start: '03/2026', end: '', marketing: false }

  it('sem mudança: objeto vazio (e o mês de início nunca vai)', () => {
    expect(buildFixedExpenseChanges(fixed, same)).toEqual({})
    expect(buildFixedExpenseChanges(fixed, { ...same, start: '01/2026' })).toEqual({})
  })

  it('manda só o que mudou, em centavos', () => {
    expect(buildFixedExpenseChanges(fixed, { ...same, amount: '2.700,00', day: '10' })).toEqual({ amountCents: 270000, dayOfMonth: 10 })
  })

  it('apagar a descrição e o mês de fim manda null', () => {
    expect(buildFixedExpenseChanges({ ...fixed, endMonth: '2026-12' }, { ...same, description: '', end: '' })).toEqual({
      description: null,
      endMonth: null,
    })
  })

  it('colocar um mês de fim manda o mês', () => {
    expect(buildFixedExpenseChanges(fixed, { ...same, end: '12/2026' })).toEqual({ endMonth: '2026-12' })
  })
})

