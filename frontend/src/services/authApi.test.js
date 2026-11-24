import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './apiClient.js'
import { fetchCurrentUser, loginRequest, registerRequest, updateProfileRequest } from './authApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(response) {
  vi.stubGlobal('fetch', vi.fn(async () => response))
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// Um index.html servido por engano no lugar da API responde 200 e não é JSON.
const htmlByMistake = () => new Response('<!doctype html><html></html>', { status: 200 })

async function captureError(promise) {
  try {
    await promise
  } catch (error) {
    return error
  }
  throw new Error('A chamada deveria ter falhado.')
}

describe('authApi: formato da resposta', () => {
  it('devolve o usuário de uma resposta válida', async () => {
    stubFetch(json({ data: { user: { id: 1, name: 'Maria' } } }))

    await expect(fetchCurrentUser()).resolves.toEqual({ id: 1, name: 'Maria' })
  })

  it.each([
    ['HTML no lugar do JSON', htmlByMistake],
    ['JSON sem data', () => json({})],
    ['data sem user', () => json({ data: {} })],
    ['user nulo', () => json({ data: { user: null } })],
  ])('me: %s vira UNEXPECTED_ERROR, nunca um usuário indefinido', async (_nome, makeResponse) => {
    stubFetch(makeResponse())

    const error = await captureError(fetchCurrentUser())

    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe('UNEXPECTED_ERROR')
  })

  it('login: resposta sem user vira UNEXPECTED_ERROR', async () => {
    stubFetch(json({ data: {} }))

    const error = await captureError(loginRequest({ email: 'a@b.com', password: 'x' }))

    expect(error.code).toBe('UNEXPECTED_ERROR')
  })

  it('cadastro: devolve a mensagem e recusa resposta sem mensagem', async () => {
    stubFetch(json({ data: { message: 'Cadastro recebido.' } }, 202))
    await expect(
      registerRequest({ name: 'M', email: 'a@b.com', phone: '1', password: 'x' }),
    ).resolves.toBe('Cadastro recebido.')

    stubFetch(htmlByMistake())
    const error = await captureError(
      registerRequest({ name: 'M', email: 'a@b.com', phone: '1', password: 'x' }),
    )
    expect(error.code).toBe('UNEXPECTED_ERROR')
  })
})

describe('authApi: atualizar perfil', () => {
  it('envia PATCH /api/auth/me só com o que mudou e devolve o usuário novo', async () => {
    const mock = vi.fn(async () => json({ data: { user: { id: 1, name: 'Maria Silva' } } }))
    vi.stubGlobal('fetch', mock)

    await expect(updateProfileRequest({ name: 'Maria Silva' })).resolves.toEqual({
      id: 1,
      name: 'Maria Silva',
    })

    const [path, options] = mock.mock.calls[0]
    expect(path).toBe('/api/auth/me')
    expect(options.method).toBe('PATCH')
    expect(JSON.parse(options.body)).toEqual({ name: 'Maria Silva' })
  })

  it('resposta sem user vira UNEXPECTED_ERROR', async () => {
    stubFetch(json({ data: {} }))

    const error = await captureError(updateProfileRequest({ name: 'Maria' }))

    expect(error.code).toBe('UNEXPECTED_ERROR')
  })
})
