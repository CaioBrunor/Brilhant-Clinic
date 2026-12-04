import { describe, expect, it } from 'vitest'
import { buildEntryBody, buildEntryChanges, entrySchema } from './financeSchemas.js'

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
