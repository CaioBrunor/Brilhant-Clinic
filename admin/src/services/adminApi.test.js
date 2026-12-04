import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  changePassword,
  completeSetup,
  fetchSession,
  generateRecoveryCodes,
  loginRequest,
  logoutRequest,
  removeProfilePhoto,
  revokeOtherSessions,
  staffPhotoUrl,
  startSetup,
  uploadProfilePhoto,
} from './adminApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

const staff = { id: 's1', name: 'Brunna Emanuelly', email: 'b@clinica.test', role: 'OWNER' }

function stubFetch(data, status = 200) {
  const fetchMock = vi.fn(async () =>
    status === 204
      ? new Response(null, { status })
      : new Response(JSON.stringify({ data }), {
          status,
          headers: { 'Content-Type': 'application/json' },
        }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const lastCall = (mock) => {
  const [url, options] = mock.mock.calls.at(-1)
  return { url, method: options.method, body: options.body ? JSON.parse(options.body) : null }
}

describe('fetchSession', () => {
  it('lê a pessoa e as permissões do /me, sem tratar o 401 como sessão encerrada', async () => {
    const mock = stubFetch({ staff, permissions: ['agenda.view', 'account.self'] })

    const session = await fetchSession()

    expect(session).toEqual({ staff, permissions: ['agenda.view', 'account.self'] })
    expect(lastCall(mock).url).toBe('/api/admin/auth/me')
  })

  it('traz a versão da foto da pessoa, ou nada quando não há foto', async () => {
    stubFetch({ staff: { ...staff, photoVersion: '1764000000' }, permissions: [] })
    expect((await fetchSession()).staff.photoVersion).toBe('1764000000')

    stubFetch({ staff: { ...staff, photoVersion: null }, permissions: [] })
    expect((await fetchSession()).staff.photoVersion).toBeNull()
  })

  it('recusa uma versão de foto que não é texto', async () => {
    stubFetch({ staff: { ...staff, photoVersion: 12 }, permissions: [] })

    await expect(fetchSession()).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it.each([
    ['sem a pessoa', { permissions: [] }],
    ['com perfil desconhecido', { staff: { ...staff, role: 'ADMIN' }, permissions: [] }],
    ['sem a lista de permissões', { staff }],
    ['com permissão que não é texto', { staff, permissions: [1] }],
  ])('recusa uma resposta %s (por exemplo, o index.html no lugar da API)', async (_label, data) => {
    stubFetch(data)

    await expect(fetchSession()).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('loginRequest', () => {
  const summary = {
    staff,
    previousLoginAt: '2026-11-23T21:40:00.000Z',
    failedLoginsSinceLastLogin: 2,
    usedRecoveryCode: false,
  }

  it('envia e-mail, senha e código e devolve o resumo da entrada', async () => {
    const mock = stubFetch(summary)

    const result = await loginRequest({ email: 'b@clinica.test', password: 'segredo-longo', code: '123456' })

    expect(lastCall(mock)).toEqual({
      url: '/api/admin/auth/login',
      method: 'POST',
      body: { email: 'b@clinica.test', password: 'segredo-longo', code: '123456' },
    })
    expect(result).toEqual({
      previousLoginAt: '2026-11-23T21:40:00.000Z',
      failedLoginsSinceLastLogin: 2,
      usedRecoveryCode: false,
      recoveryCodesRemaining: null,
    })
  })

  it('aceita primeira entrada (sem acesso anterior) e traz os códigos de recuperação que restam', async () => {
    stubFetch({ ...summary, previousLoginAt: null, usedRecoveryCode: true, recoveryCodesRemaining: 3 })

    const result = await loginRequest({ email: 'b@clinica.test', password: 'x', code: 'ABCDE-FGHJK' })

    expect(result.previousLoginAt).toBeNull()
    expect(result.usedRecoveryCode).toBe(true)
    expect(result.recoveryCodesRemaining).toBe(3)
  })

  it('recusa uma resposta sem o contador de entradas recusadas', async () => {
    stubFetch({ staff, previousLoginAt: null, usedRecoveryCode: false })

    await expect(loginRequest({ email: 'a@b.co', password: 'x', code: '123456' })).rejects.toMatchObject({
      code: 'UNEXPECTED_ERROR',
    })
  })
})

describe('logoutRequest', () => {
  it('faz POST em /auth/logout', async () => {
    const mock = stubFetch(null, 204)

    await logoutRequest()

    expect(lastCall(mock)).toMatchObject({ url: '/api/admin/auth/logout', method: 'POST' })
  })
})

describe('primeiro acesso', () => {
  const totp = { secret: 'JBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://totp/Painel:b?secret=JBSWY3DPEHPK3PXP' }

  it('startSetup envia o convite e devolve nome, e-mail e dados do autenticador', async () => {
    const mock = stubFetch({ staff: { name: 'Maria', email: 'm@clinica.test' }, totp })

    const result = await startSetup('convite-abc')

    expect(lastCall(mock)).toEqual({
      url: '/api/admin/setup/start',
      method: 'POST',
      body: { token: 'convite-abc' },
    })
    expect(result).toEqual({ name: 'Maria', email: 'm@clinica.test', secret: totp.secret, otpauthUri: totp.otpauthUri })
  })

  it('startSetup recusa resposta sem a chave', async () => {
    stubFetch({ staff: { name: 'Maria', email: 'm@clinica.test' }, totp: {} })

    await expect(startSetup('convite-abc')).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('completeSetup envia convite, senha e código e devolve os 10 códigos de recuperação', async () => {
    const codes = Array.from({ length: 10 }, (_, index) => `ABCDE-0000${index}`)
    const mock = stubFetch({ recoveryCodes: codes })

    const result = await completeSetup({ token: 'convite-abc', password: 'senha-bem-longa', code: '123456' })

    expect(lastCall(mock).body).toEqual({ token: 'convite-abc', password: 'senha-bem-longa', code: '123456' })
    expect(result).toEqual(codes)
  })

  it('completeSetup recusa resposta sem a lista de códigos', async () => {
    stubFetch({ recoveryCodes: [] })

    await expect(
      completeSetup({ token: 't', password: 'senha-bem-longa', code: '123456' }),
    ).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('Minha conta', () => {
  it('changePassword envia a senha atual, a nova e o código do app', async () => {
    const mock = stubFetch(null, 204)

    await changePassword({ currentPassword: 'antiga-senha-1', newPassword: 'nova-senha-123', code: '654321' })

    expect(lastCall(mock)).toEqual({
      url: '/api/admin/auth/password',
      method: 'POST',
      body: { currentPassword: 'antiga-senha-1', newPassword: 'nova-senha-123', code: '654321' },
    })
  })

  it('generateRecoveryCodes envia só o código do app e devolve os códigos novos', async () => {
    const codes = Array.from({ length: 10 }, (_, index) => `ZZZZZ-1111${index}`)
    const mock = stubFetch({ recoveryCodes: codes })

    expect(await generateRecoveryCodes({ code: '654321' })).toEqual(codes)
    expect(lastCall(mock)).toMatchObject({ url: '/api/admin/auth/recovery-codes', body: { code: '654321' } })
  })

  it('revokeOtherSessions envia só o código do app', async () => {
    const mock = stubFetch(null, 204)

    await revokeOtherSessions({ code: '654321' })

    expect(lastCall(mock)).toMatchObject({ url: '/api/admin/auth/sessions/revoke-others', body: { code: '654321' } })
  })
})

describe('foto de perfil', () => {
  const jpeg = () => new Blob(['bytes'], { type: 'image/jpeg' })

  it('uploadProfilePhoto envia os bytes crus em PUT e devolve a versão nova', async () => {
    const mock = stubFetch({ photoVersion: 'v2' })
    const photo = jpeg()

    await expect(uploadProfilePhoto(photo)).resolves.toBe('v2')

    const [url, options] = mock.mock.calls.at(-1)
    expect(url).toBe('/api/admin/auth/photo')
    expect(options.method).toBe('PUT')
    expect(options.body).toBe(photo)
    expect(options.headers['Content-Type']).toBe('image/jpeg')
  })

  it.each([{}, { photoVersion: null }, { photoVersion: 7 }, null])(
    'uploadProfilePhoto recusa uma resposta sem a versão (%j)',
    async (data) => {
      stubFetch(data)

      await expect(uploadProfilePhoto(jpeg())).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
    },
  )

  it('removeProfilePhoto faz DELETE e devolve null (sem foto)', async () => {
    const mock = stubFetch({ photoVersion: null })

    await expect(removeProfilePhoto()).resolves.toBeNull()

    expect(lastCall(mock)).toMatchObject({ url: '/api/admin/auth/photo', method: 'DELETE' })
  })

  it('removeProfilePhoto recusa uma resposta que ainda traz uma foto', async () => {
    stubFetch({ photoVersion: 'v3' })

    await expect(removeProfilePhoto()).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('staffPhotoUrl monta o endereço da imagem com a versão, para o navegador guardar em cache', () => {
    expect(staffPhotoUrl('s1', 'v2')).toBe('/api/admin/staff-photos/s1?v=v2')
    expect(staffPhotoUrl('a/b', 'x y')).toBe('/api/admin/staff-photos/a%2Fb?v=x%20y')
  })

  it('staffPhotoUrl devolve null sem foto', () => {
    expect(staffPhotoUrl('s1', null)).toBeNull()
    expect(staffPhotoUrl('s1', undefined)).toBeNull()
  })
})
