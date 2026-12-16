import { describe, expect, it } from 'vitest'
import { orderedPermissions, samePermissions, togglePermission } from './permissionsRules.js'

describe('togglePermission', () => {
  it('liga e desliga sem mexer no conjunto de origem', () => {
    const start = new Set(['stock.manage'])

    const on = togglePermission(start, 'blocks.manage')
    const off = togglePermission(on.next, 'stock.manage')

    expect([...on.next].sort()).toEqual(['blocks.manage', 'stock.manage'])
    expect([...off.next]).toEqual(['blocks.manage'])
    expect([...start]).toEqual(['stock.manage'])
    expect(on.alsoTurnedOff).toBe(false)
  })

  it('desligar "Ver anamneses" desliga "Preencher" junto e avisa', () => {
    const result = togglePermission(new Set(['anamnesis.view', 'anamnesis.fill']), 'anamnesis.view')

    expect(result.next.size).toBe(0)
    expect(result.alsoTurnedOff).toBe(true)
  })

  it('desligar "Ver" com "Preencher" já desligado não avisa nada', () => {
    expect(togglePermission(new Set(['anamnesis.view']), 'anamnesis.view').alsoTurnedOff).toBe(false)
  })
})

describe('orderedPermissions e samePermissions', () => {
  it('a ordem do envio é a da lista, não a dos cliques', () => {
    expect(orderedPermissions(new Set(['anamnesis.view', 'requests.review', 'stock.manage']))).toEqual([
      'requests.review',
      'stock.manage',
      'anamnesis.view',
    ])
  })

  it('compara conjuntos sem olhar a ordem', () => {
    expect(samePermissions(new Set(['a', 'b']), new Set(['b', 'a']))).toBe(true)
    expect(samePermissions(new Set(['a']), new Set(['a', 'b']))).toBe(false)
  })
})
