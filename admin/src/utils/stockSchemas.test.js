import { describe, expect, it } from 'vitest'
import {
  buildCreateBody,
  buildItemChanges,
  correctSchema,
  productSchema,
  restockSchema,
  validateUsage,
} from './stockSchemas.js'

const issues = (result) => result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message }))

const add = { name: ' Ácido hialurônico ', unit: 'frasco', quantity: '50', price: '120' }

describe('productSchema: adicionar', () => {
  const schema = productSchema({ adding: true, withMoney: true })

  it('aceita um produto e tira os espaços do nome', () => {
    const result = schema.safeParse(add)

    expect(result.success).toBe(true)
    expect(result.data.name).toBe('Ácido hialurônico')
  })

  it('o nome é obrigatório e vai até 80', () => {
    expect(issues(schema.safeParse({ ...add, name: '  ' }))).toEqual([{ path: 'name', message: 'Digite o nome do produto.' }])
    expect(schema.safeParse({ ...add, name: 'a'.repeat(80) }).success).toBe(true)
    expect(issues(schema.safeParse({ ...add, name: 'a'.repeat(81) }))[0].message).toBe('Use até 80 caracteres.')
  })

  it('a unidade é da lista fixa', () => {
    expect(schema.safeParse({ ...add, unit: 'metro' }).success).toBe(false)
    expect(schema.safeParse({ ...add, unit: 'par' }).success).toBe(true)
  })

  it('a quantidade é obrigatória, de 0 a 99.999 (0 vale)', () => {
    expect(issues(schema.safeParse({ ...add, quantity: '' }))).toEqual([{ path: 'quantity', message: 'Digite a quantidade.' }])
    expect(schema.safeParse({ ...add, quantity: '0' }).success).toBe(true)
    expect(schema.safeParse({ ...add, quantity: '99999' }).success).toBe(true)
    expect(issues(schema.safeParse({ ...add, quantity: '100000' }))[0].message).toBe('A quantidade passa de 99.999.')
  })

  it('o valor é opcional; se vier, é um valor claro e maior que zero', () => {
    expect(schema.safeParse({ ...add, price: '' }).success).toBe(true)
    expect(schema.safeParse({ ...add, price: '120,50' }).success).toBe(true)
    expect(issues(schema.safeParse({ ...add, price: '0' }))[0]).toMatchObject({ path: 'price' })
    expect(issues(schema.safeParse({ ...add, price: '10.000.000' }))[0].message).toBe('O valor passa do limite de R$ 1.000.000,00.')
  })

  it('sem dinheiro (recepção), o valor nem entra no esquema', () => {
    const noMoney = productSchema({ adding: true, withMoney: false })

    expect(noMoney.safeParse({ name: 'Luvas', unit: 'caixa', quantity: '3' }).success).toBe(true)
    expect(Object.keys(noMoney.safeParse({ name: 'Luvas', unit: 'caixa', quantity: '3', price: '5' }).data)).not.toContain('price')
  })
})

describe('productSchema: editar (sem quantidade)', () => {
  it('não pede nem aceita quantidade', () => {
    const schema = productSchema({ adding: false, withMoney: true })
    const result = schema.safeParse({ name: 'Luvas', unit: 'caixa', price: '' })

    expect(result.success).toBe(true)
    expect(result.data).not.toHaveProperty('quantity')
  })
})

describe('restockSchema', () => {
  const schema = restockSchema({ current: 49, withMoney: true })

  it('a quantidade que chegou é obrigatória e de 1 em diante', () => {
    expect(issues(schema.safeParse({ quantity: '', price: '' }))).toEqual([{ path: 'quantity', message: 'Digite a quantidade que chegou.' }])
    expect(issues(schema.safeParse({ quantity: '0', price: '' }))).toEqual([{ path: 'quantity', message: 'Digite 1 ou mais.' }])
    expect(schema.safeParse({ quantity: '50', price: '' }).success).toBe(true)
  })

  it('o total não passa de 99.999', () => {
    expect(schema.safeParse({ quantity: String(99999 - 49), price: '' }).success).toBe(true)
    expect(issues(schema.safeParse({ quantity: String(99999 - 49 + 1), price: '' }))[0].message).toBe('O total não pode passar de 99.999.')
  })

  it('o novo valor é opcional e claro', () => {
    expect(schema.safeParse({ quantity: '1', price: '130,50' }).success).toBe(true)
    expect(issues(schema.safeParse({ quantity: '1', price: '0' }))[0].path).toBe('price')
  })
})

describe('correctSchema', () => {
  const schema = correctSchema({ current: 49, inform: false })

  it('a quantidade certa é obrigatória; 0 vale', () => {
    expect(issues(schema.safeParse({ quantity: '', reason: 'COUNT' }))).toEqual([{ path: 'quantity', message: 'Digite a quantidade certa.' }])
    expect(schema.safeParse({ quantity: '0', reason: 'COUNT' }).success).toBe(true)
  })

  it('igual à atual não há o que corrigir', () => {
    expect(issues(schema.safeParse({ quantity: '49', reason: 'COUNT' }))).toEqual([
      { path: 'quantity', message: 'A quantidade é a mesma. Não há nada para corrigir.' },
    ])
  })

  it('o motivo é obrigatório e da lista', () => {
    expect(issues(schema.safeParse({ quantity: '47', reason: '' }))).toEqual([{ path: 'reason', message: 'Escolha o motivo.' }])
    expect(schema.safeParse({ quantity: '47', reason: 'OUTRO' }).success).toBe(false)
  })

  it('informar (produto a conferir): 0 vale mesmo com a quantidade "atual" 0, e não pede motivo', () => {
    const inform = correctSchema({ current: 0, inform: true })

    expect(inform.safeParse({ quantity: '0' }).success).toBe(true)
    expect(inform.safeParse({ quantity: '12' }).success).toBe(true)
    expect(issues(inform.safeParse({ quantity: '' }))[0].message).toBe('Digite a quantidade certa.')
  })
})

describe('validateUsage', () => {
  it('só confere as linhas ligadas: de 1 a 999', () => {
    expect(
      validateUsage({
        s1: { on: true, per: '2' },
        s2: { on: true, per: '' },
        s3: { on: true, per: '0' },
        s4: { on: true, per: '1000' },
        s5: { on: false, per: '' },
      }),
    ).toEqual({
      s2: 'Digite quanto se usa por atendimento.',
      s3: 'Use de 1 a 999.',
      s4: 'Use de 1 a 999.',
    })
  })
})

describe('buildCreateBody', () => {
  it('monta o corpo: nome, unidade, quantidade, valor em centavos e usos', () => {
    expect(
      buildCreateBody(
        { name: 'Ácido', unit: 'frasco', quantity: '50', price: '120,50' },
        { s1: { on: true, per: '2' }, s2: { on: false, per: '1' } },
        { withMoney: true },
      ),
    ).toEqual({ name: 'Ácido', unit: 'frasco', quantity: 50, unitPriceCents: 12050, usage: [{ serviceId: 's1', perAppointment: 2 }] })
  })

  it('sem valor, a chave não vai; sem usos, a lista vai vazia', () => {
    expect(buildCreateBody({ name: 'Luvas', unit: 'caixa', quantity: '0', price: '' }, {}, { withMoney: true })).toEqual({
      name: 'Luvas',
      unit: 'caixa',
      quantity: 0,
      usage: [],
    })
  })

  it('a recepção nunca manda valor, mesmo que o campo tenha vindo', () => {
    expect(
      buildCreateBody({ name: 'Luvas', unit: 'caixa', quantity: '3', price: '99' }, {}, { withMoney: false }),
    ).not.toHaveProperty('unitPriceCents')
  })
})

describe('buildItemChanges', () => {
  const item = {
    name: 'Ácido',
    unit: 'frasco',
    unitPriceCents: 12000,
    usage: [{ serviceId: 's1', serviceName: 'Preenchimento', perAppointment: 1 }],
  }
  const same = { name: 'Ácido', unit: 'frasco', price: '120,00' }
  const sameUsage = { s1: { on: true, per: '1' } }

  it('sem mudança, nada a enviar', () => {
    expect(buildItemChanges(same, sameUsage, item, { withMoney: true })).toEqual({})
  })

  it('manda só o que mudou', () => {
    expect(buildItemChanges({ ...same, name: 'Ácido 2', unit: 'ampola' }, sameUsage, item, { withMoney: true })).toEqual({
      name: 'Ácido 2',
      unit: 'ampola',
    })
  })

  it('o valor novo vai em centavos; esvaziar o campo limpa (null)', () => {
    expect(buildItemChanges({ ...same, price: '130' }, sameUsage, item, { withMoney: true })).toEqual({ unitPriceCents: 13000 })
    expect(buildItemChanges({ ...same, price: '' }, sameUsage, item, { withMoney: true })).toEqual({ unitPriceCents: null })
  })

  it('a recepção nunca manda valor', () => {
    expect(buildItemChanges({ ...same, price: '999' }, sameUsage, item, { withMoney: false })).toEqual({})
  })

  it('editar só o nome de um produto com uso de procedimento INATIVO não manda os usos (e não apaga o inativo)', () => {
    const withInactive = {
      ...item,
      usage: [...item.usage, { serviceId: 'sInativo', serviceName: 'Procedimento antigo', perAppointment: 2 }],
    }

    // As linhas da tela só têm os procedimentos ativos (s1); o inativo (sInativo) não aparece.
    expect(buildItemChanges({ ...same, name: 'Novo' }, sameUsage, withInactive, { withMoney: true })).toEqual({ name: 'Novo' })
    expect(buildItemChanges(same, sameUsage, withInactive, { withMoney: true })).toEqual({})
  })

  it('mudando os usos de um produto que tem uso inativo, vai só o conjunto dos ativos', () => {
    const withInactive = {
      ...item,
      usage: [...item.usage, { serviceId: 'sInativo', serviceName: 'Procedimento antigo', perAppointment: 2 }],
    }

    expect(buildItemChanges(same, { s1: { on: true, per: '3' } }, withInactive, { withMoney: true })).toEqual({
      usage: [{ serviceId: 's1', perAppointment: 3 }],
    })
  })

  it('sem a lista de procedimentos (null), os usos não são tocados', () => {
    expect(buildItemChanges({ ...same, name: 'Novo' }, null, item, { withMoney: true })).toEqual({ name: 'Novo' })
  })

  it('os usos vão como o conjunto inteiro, só se mudaram', () => {
    expect(buildItemChanges(same, { s1: { on: true, per: '3' } }, item, { withMoney: true })).toEqual({
      usage: [{ serviceId: 's1', perAppointment: 3 }],
    })
    expect(buildItemChanges(same, { s1: { on: false, per: '1' } }, item, { withMoney: true })).toEqual({ usage: [] })
    expect(buildItemChanges(same, { ...sameUsage, s2: { on: true, per: '1' } }, item, { withMoney: true })).toEqual({
      usage: [
        { serviceId: 's1', perAppointment: 1 },
        { serviceId: 's2', perAppointment: 1 },
      ],
    })
  })
})
