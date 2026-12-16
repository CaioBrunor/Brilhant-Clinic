import { afterEach, describe, expect, it, vi } from 'vitest'
import { disableStaff, fetchPermissions, fetchStaff, inviteStaff, resetAccess, savePermissions } from './teamApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(data, status = 200) {
  const mock = vi.fn(
    async () => new Response(JSON.stringify({ data }), { status, headers: { 'Content-Type': 'application/json' } }),
  )
  vi.stubGlobal('fetch', mock)
  return mock
}

const TOKEN = 'a'.repeat(43)
const LINK = `https://painel.clinica.test/primeiro-acesso#convite=${TOKEN}`

const staff = (overrides = {}) => ({
  id: 's2',
  name: 'Maria Souza',
  email: 'maria@clinica.test',
  role: 'RECEPTION',
  status: 'ACTIVE',
  firstAccessCompletedAt: '2026-11-20T15:00:00.000Z',
  lastLoginAt: '2026-11-24T12:30:00.000Z',
  failedLoginsSinceLastLogin: 0,
  codeLocked: false,
  createdAt: '2026-11-19T12:00:00.000Z',
  ...overrides,
})

describe('fetchStaff', () => {
  it('devolve as pessoas, só com os campos conhecidos', async () => {
    const mock = stubFetch({ staff: [{ ...staff(), passwordHash: 'x', totpSecret: 'y', priceCents: 987654 }] })

    const [first] = await fetchStaff()

    expect(mock.mock.calls[0][0]).toBe('/api/admin/staff')
    expect(Object.keys(first).sort()).toEqual([
      'codeLocked',
      'email',
      'failedLoginsSinceLastLogin',
      'firstAccessCompletedAt',
      'id',
      'lastLoginAt',
      'name',
      'permissions',
      'photoVersion',
      'role',
      'status',
    ])
    expect(JSON.stringify(first)).not.toMatch(/passwordHash|totpSecret|987654/)
  })

  it('traz a versão da foto de cada pessoa, ou null sem foto', async () => {
    stubFetch({ staff: [staff({ photoVersion: 'v9' }), staff({ id: 's3' })] })

    const [withPhoto, without] = await fetchStaff()

    expect(withPhoto.photoVersion).toBe('v9')
    expect(without.photoVersion).toBeNull()
  })

  it('aceita quem ainda não entrou (datas nulas) e a conta aguardando o primeiro acesso', async () => {
    stubFetch({ staff: [staff({ status: 'PENDING_SETUP', firstAccessCompletedAt: null, lastLoginAt: null })] })

    const [first] = await fetchStaff()

    expect(first.firstAccessCompletedAt).toBeNull()
    expect(first.lastLoginAt).toBeNull()
  })

  it.each([
    ['sem a lista', {}],
    ['com estado desconhecido', { staff: [staff({ status: 'LOCKED' })] }],
    ['com perfil desconhecido', { staff: [staff({ role: 'ADMIN' })] }],
    ['com recusas que não são número', { staff: [staff({ failedLoginsSinceLastLogin: '2' })] }],
    ['com bloqueio que não é verdadeiro ou falso', { staff: [staff({ codeLocked: 'sim' })] }],
  ])('recusa uma resposta %s', async (_label, data) => {
    stubFetch(data)

    await expect(fetchStaff()).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('inviteStaff', () => {
  it('envia nome, e-mail e o código, e devolve a pessoa, o link e a validade', async () => {
    const mock = stubFetch({ staff: staff({ status: 'PENDING_SETUP' }), setupUrl: LINK, expiresAt: '2026-11-25T03:00:00.000Z' }, 201)

    const result = await inviteStaff({ name: 'Maria Souza', email: 'maria@clinica.test', reauthCode: '123456' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/staff')
    expect(mock.mock.calls[0][1].method).toBe('POST')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ name: 'Maria Souza', email: 'maria@clinica.test', reauthCode: '123456' })
    expect(result.setupUrl).toBe(LINK)
    expect(result.expiresAt).toBe('2026-11-25T03:00:00.000Z')
    expect(result.staff.status).toBe('PENDING_SETUP')
  })

  it.each([
    ['sem o link', { staff: staff(), expiresAt: '2026-11-25T03:00:00.000Z' }],
    ['com um link que não é o de primeiro acesso', { staff: staff(), setupUrl: 'https://painel.clinica.test/agenda', expiresAt: '2026-11-25T03:00:00.000Z' }],
    ['com um link sem o convite no fragmento', { staff: staff(), setupUrl: 'https://painel.clinica.test/primeiro-acesso', expiresAt: '2026-11-25T03:00:00.000Z' }],
    ['com o convite na busca da URL (iria ao servidor)', { staff: staff(), setupUrl: `https://painel.clinica.test/primeiro-acesso?convite=${TOKEN}`, expiresAt: '2026-11-25T03:00:00.000Z' }],
    ['com um link de outro esquema', { staff: staff(), setupUrl: `javascript:alert(1)//primeiro-acesso#convite=${TOKEN}`, expiresAt: '2026-11-25T03:00:00.000Z' }],
    ['com um link que não é endereço', { staff: staff(), setupUrl: 'primeiro-acesso', expiresAt: '2026-11-25T03:00:00.000Z' }],
    ['sem a validade', { staff: staff(), setupUrl: LINK }],
  ])('recusa uma resposta %s', async (_label, data) => {
    stubFetch(data, 201)

    await expect(inviteStaff({ name: 'M', email: 'm@x.test', reauthCode: '123456' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('aceita http no endereço local de desenvolvimento', async () => {
    stubFetch({ staff: staff(), setupUrl: `http://localhost:5174/primeiro-acesso#convite=${TOKEN}`, expiresAt: '2026-11-25T03:00:00.000Z' }, 201)

    expect((await inviteStaff({ name: 'M', email: 'm@x.test', reauthCode: '123456' })).setupUrl).toContain('localhost:5174')
  })
})

describe('resetAccess e disableStaff', () => {
  it('resetAccess pede o código e devolve a pessoa e o link novo', async () => {
    const mock = stubFetch({ staff: staff({ status: 'PENDING_SETUP' }), setupUrl: LINK, expiresAt: '2026-11-25T03:00:00.000Z' })

    const result = await resetAccess('s2', { reauthCode: '123456' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/staff/s2/reset-access')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ reauthCode: '123456' })
    expect(result.setupUrl).toBe(LINK)
  })

  it('disableStaff pede o código e devolve a pessoa como ficou', async () => {
    const mock = stubFetch({ staff: staff({ status: 'DISABLED' }) })

    const result = await disableStaff('s2', { reauthCode: '123456' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/staff/s2/disable')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ reauthCode: '123456' })
    expect(result.staff.status).toBe('DISABLED')
  })

  it('o id vai codificado na rota', async () => {
    const mock = stubFetch({ staff: staff() })

    await disableStaff('a/b', { reauthCode: '123456' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/staff/a%2Fb/disable')
  })
})

describe('permissões por pessoa', () => {
  it('cada pessoa traz a lista de liberações: null na proprietária, a lista na recepção', async () => {
    stubFetch({
      staff: [
        staff({ id: 's1', role: 'OWNER', permissions: null }),
        staff({ permissions: ['blocks.manage', 'stock.manage'] }),
        staff({ id: 's3' }),
      ],
    })

    const [owner, reception, legacy] = await fetchStaff()

    expect(owner.permissions).toBeNull()
    expect(reception.permissions).toEqual(['blocks.manage', 'stock.manage'])
    expect(legacy.permissions).toBeNull()
  })

  it('uma lista que não é de textos é resposta inesperada', async () => {
    stubFetch({ staff: [staff({ permissions: [1, 2] })] })

    await expect(fetchStaff()).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('fetchPermissions lê o estado de agora da pessoa', async () => {
    const mock = stubFetch({ staffId: 's2', permissions: ['stock.manage'] })

    const result = await fetchPermissions('s2')

    expect(mock.mock.calls[0][0]).toBe('/api/admin/staff/s2/permissions')
    expect(result).toEqual(['stock.manage'])
  })

  it('fetchPermissions: resposta sem a lista é inesperada', async () => {
    stubFetch({ staffId: 's2' })

    await expect(fetchPermissions('s2')).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('savePermissions envia o conjunto inteiro e o código, por PUT, e devolve a pessoa', async () => {
    const mock = stubFetch({ staff: staff({ permissions: ['anamnesis.view'] }) })

    const result = await savePermissions('s2', { permissions: ['anamnesis.view'], reauthCode: '123456' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/staff/s2/permissions')
    expect(mock.mock.calls[0][1].method).toBe('PUT')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ permissions: ['anamnesis.view'], reauthCode: '123456' })
    expect(result.staff.permissions).toEqual(['anamnesis.view'])
  })
})
