import { describe, expect, it } from 'vitest'
import { buildServiceChanges, serviceSchema } from './settingsSchemas.js'

const parse = (values) => serviceSchema.safeParse({ duration: '60', price: '450,00', active: true, ...values })
const issueFor = (result, field) => result.error.issues.find((issue) => issue.path[0] === field)?.message

describe('serviceSchema: duração', () => {
  it('aceita múltiplos de 15', () => {
    expect(parse({ duration: '15' }).success).toBe(true)
    expect(parse({ duration: '90' }).success).toBe(true)
    expect(parse({ duration: ' 60 ' }).success).toBe(true)
  })

  it('de 15 a 480 minutos (o limite da API): 480 vale, 495 não', () => {
    expect(parse({ duration: '480' }).success).toBe(true)
    expect(issueFor(parse({ duration: '495' }), 'duration')).toBe('A duração vai de 15 a 480 minutos (8 horas).')
    expect(issueFor(parse({ duration: '960' }), 'duration')).toBe('A duração vai de 15 a 480 minutos (8 horas).')
  })

  it('exige a duração', () => {
    expect(issueFor(parse({ duration: '' }), 'duration')).toBe('Informe a duração em minutos.')
  })

  it.each([['abc'], ['1,5'], ['-15'], ['0'], ['60.5']])('recusa %j como número de minutos', (duration) => {
    expect(issueFor(parse({ duration }), 'duration')).toBe('Use um número inteiro de minutos, de 15 em 15.')
  })

  it('recusa o que não é de 15 em 15', () => {
    expect(issueFor(parse({ duration: '50' }), 'duration')).toBe('A duração precisa ser de 15 em 15 minutos.')
  })
})

describe('serviceSchema: preço', () => {
  it('vazio vale: "a confirmar com a clínica"', () => {
    expect(parse({ price: '' }).success).toBe(true)
    expect(parse({ price: '   ' }).success).toBe(true)
  })

  it.each([['150'], ['1.234,56'], ['R$ 80,5']])('aceita %j', (price) => {
    expect(parse({ price }).success).toBe(true)
  })

  it.each([['abc'], ['-10'], ['10.5'], ['1,234']])('recusa %j', (price) => {
    expect(issueFor(parse({ price }), 'price')).toBe('Digite um valor, como 150 ou 1.234,56.')
  })

  it('o preço vai até R$ 1.000.000,00 (o limite da API)', () => {
    expect(parse({ price: '1.000.000,00' }).success).toBe(true)
    expect(issueFor(parse({ price: '1.000.000,01' }), 'price')).toBe('O preço máximo é R$ 1.000.000,00.')
    expect(issueFor(parse({ price: '5000000' }), 'price')).toBe('O preço máximo é R$ 1.000.000,00.')
  })

  it('recusa zero: preço não informado é campo vazio, não R$ 0,00 público', () => {
    expect(issueFor(parse({ price: '0' }), 'price')).toBe('Para ainda não informar o preço, deixe o campo vazio.')
    expect(issueFor(parse({ price: '0,00' }), 'price')).toBe('Para ainda não informar o preço, deixe o campo vazio.')
  })
})

describe('buildServiceChanges', () => {
  const service = { durationMinutes: 60, priceCents: 45000, active: true }
  const values = (overrides) => ({ duration: '60', price: '450,00', active: true, ...overrides })

  it('sem mudança, nada a enviar', () => {
    expect(buildServiceChanges(values(), service)).toEqual({})
  })

  it('manda só o que mudou, com a duração em número e o preço em centavos', () => {
    expect(buildServiceChanges(values({ duration: '90' }), service)).toEqual({ durationMinutes: 90 })
    expect(buildServiceChanges(values({ price: '500' }), service)).toEqual({ priceCents: 50000 })
    expect(buildServiceChanges(values({ active: false }), service)).toEqual({ active: false })
  })

  it('preço vazio vira nulo (a confirmar), e só se havia preço', () => {
    expect(buildServiceChanges(values({ price: '' }), service)).toEqual({ priceCents: null })
    expect(buildServiceChanges(values({ price: '' }), { ...service, priceCents: null })).toEqual({})
  })

  it('o mesmo valor escrito de outro jeito não conta como mudança', () => {
    expect(buildServiceChanges(values({ price: '450' }), service)).toEqual({})
  })
})

describe('por região do rosto', () => {
  const regions = (enabled, price = '') =>
    Object.fromEntries(
      ['testa', 'glabela', 'nariz'].map((key) => [key, { enabled: enabled.includes(key), price: key === 'nariz' ? price : '' }]),
    )
  const base = { duration: '60', price: 'lixo', active: true, perRegion: true }
  const on = (enabled, price) => serviceSchema.safeParse({ ...base, regions: regions(enabled, price) })

  it('ligado e sem nenhuma região ligada, o erro vai no interruptor', () => {
    const result = on([])

    expect(result.success).toBe(false)
    expect(result.error.issues[0].path).toEqual(['perRegion'])
    expect(result.error.issues[0].message).toBe('Ligue pelo menos uma região ou desligue o preço por região.')
  })

  it('o preço único é ignorado (nem validado) e o preço da região vazio vale', () => {
    expect(on(['testa']).success).toBe(true)
  })

  it('valida o preço só das regiões ligadas, com o erro na própria região', () => {
    const result = on(['nariz'], 'abc')

    expect(result.error.issues[0].path).toEqual(['regions', 'nariz', 'price'])
    expect(result.error.issues[0].message).toBe('Informe um valor, como 150,00.')
    expect(on(['testa'], 'abc').success).toBe(true)
    expect(on(['nariz'], '0').success).toBe(false)
  })

  const plainService = { ...{ durationMinutes: 60, priceCents: 45000, active: true }, faceRegions: [] }
  const regionValues = (enabled, price = '') => ({ duration: '60', price: '450,00', active: true, perRegion: true, regions: regions(enabled, price) })

  it('ligar o interruptor manda as regiões e priceCents nulo no mesmo PATCH', () => {
    expect(buildServiceChanges(regionValues(['testa', 'nariz'], '1.200,00'), plainService)).toEqual({
      faceRegions: [
        { key: 'testa', priceCents: null },
        { key: 'nariz', priceCents: 120000 },
      ],
      priceCents: null,
    })
  })

  it('sem mudança nas regiões, nada é enviado; só a duração muda', () => {
    const service = {
      durationMinutes: 60,
      priceCents: null,
      active: true,
      faceRegions: [
        { key: 'testa', enabled: true, priceCents: null },
        { key: 'nariz', enabled: true, priceCents: 120000 },
      ],
    }

    expect(buildServiceChanges(regionValues(['testa', 'nariz'], '1.200,00'), service)).toEqual({})
    expect(buildServiceChanges({ ...regionValues(['testa', 'nariz'], '1.200,00'), duration: '90' }, service)).toEqual({ durationMinutes: 90 })
  })

  it('desligar o interruptor manda faceRegions vazio e o preço único digitado', () => {
    const service = { ...plainService, priceCents: null, faceRegions: [{ key: 'testa', enabled: true, priceCents: null }] }

    expect(buildServiceChanges({ ...regionValues([]), perRegion: false, price: '300' }, service)).toEqual({
      faceRegions: [],
      priceCents: 30000,
    })
  })
})
