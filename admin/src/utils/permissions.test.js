import { describe, expect, it } from 'vitest'
import { destinations } from '../content/navigation.js'
import { allowedDestinations, hasPermission } from './permissions.js'

const reception = ['account.self', 'agenda.view', 'requests.review', 'offsite.create', 'blocks.manage', 'indicators.view', 'stock.manage']
const owner = [...reception, 'finance.view', 'staff.manage', 'settings.manage', 'audit.view', 'anamnesis.templates']

describe('hasPermission', () => {
  it('confere a permissão na lista que veio do /me', () => {
    expect(hasPermission(reception, 'agenda.view')).toBe(true)
    expect(hasPermission(reception, 'finance.view')).toBe(false)
  })

  it('sem lista, nega', () => {
    expect(hasPermission(null, 'agenda.view')).toBe(false)
  })
})

describe('allowedDestinations', () => {
  it('a recepção não vê Financeiro, Equipe, Configurações nem Auditoria', () => {
    const ids = allowedDestinations(destinations, reception).map(({ id }) => id)

    expect(ids).toEqual(['agenda', 'requests', 'newAppointment', 'blocks', 'indicators', 'stock'])
  })

  it('a recepção com anamnesis.view (ou fill) continua sem o item Anamneses: só quem edita modelos o vê', () => {
    const released = [...reception, 'anamnesis.view', 'anamnesis.fill']

    expect(allowedDestinations(destinations, released).map(({ id }) => id)).not.toContain('anamnesis')
  })

  it('a proprietária vê tudo', () => {
    expect(allowedDestinations(destinations, owner)).toHaveLength(destinations.length)
  })
})
