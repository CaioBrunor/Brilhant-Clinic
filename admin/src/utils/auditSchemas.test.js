import { describe, expect, it } from 'vitest'
import { auditPeriodSchema } from './auditSchemas.js'

const parse = (values) => auditPeriodSchema.safeParse({ from: '2026-11-18', to: '2026-11-24', ...values })
const issueFor = (result, field) => result.error.issues.find((issue) => issue.path[0] === field)?.message

describe('auditPeriodSchema', () => {
  it('aceita um período e também um dia só', () => {
    expect(parse({}).success).toBe(true)
    expect(parse({ from: '2026-11-24', to: '2026-11-24' }).success).toBe(true)
  })

  it('aceita até 366 dias (os dois dias contados) e recusa mais que isso, com o erro na data final', () => {
    expect(parse({ from: '2026-01-01', to: '2026-12-31' }).success).toBe(true)
    expect(parse({ from: '2025-11-24', to: '2026-11-24' }).success).toBe(true)
    expect(issueFor(parse({ from: '2025-11-23', to: '2026-11-24' }), 'to')).toBe('Escolha um período de até 366 dias.')
  })

  it('exige as duas datas', () => {
    expect(issueFor(parse({ from: '' }), 'from')).toBe('Informe a data inicial.')
    expect(issueFor(parse({ to: '' }), 'to')).toBe('Informe a data final.')
  })

  it('recusa um dia que não existe', () => {
    expect(issueFor(parse({ from: '2026-02-31' }), 'from')).toBe('Informe a data inicial.')
    expect(issueFor(parse({ to: '2026-13-01' }), 'to')).toBe('Informe a data final.')
  })

  it('recusa a data inicial depois da final, com o erro na inicial', () => {
    expect(issueFor(parse({ from: '2026-11-25', to: '2026-11-24' }), 'from')).toBe('A data inicial não pode ser depois da final.')
  })
})
