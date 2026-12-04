import { describe, expect, it } from 'vitest'
import { pwaOptions } from './pwa.config.js'

const { workbox } = pwaOptions

function strategyFor(pathname, destination = '') {
  const url = new URL(pathname, 'https://brilhant.example')

  return workbox.runtimeCaching.find(({ urlPattern }) =>
    urlPattern({ url, request: { destination } }),
  )
}

describe('configuração da PWA', () => {
  it('atualiza só quando a pessoa aceita (nunca recarrega sozinha)', () => {
    expect(pwaOptions.registerType).toBe('prompt')
    expect(workbox.skipWaiting).not.toBe(true)
  })

  it('reaproveita o manifesto de public/ em vez de gerar outro', () => {
    expect(pwaOptions.manifest).toBe(false)
  })

  it.each(['/api', '/api/', '/api/agendamentos', '/api/auth/me?x=1'])(
    '%s usa somente a rede, sem cache',
    (path) => {
      expect(strategyFor(path)?.handler).toBe('NetworkOnly')
    },
  )

  it('nenhuma outra regra de cache captura /api, nem imagem em /api', () => {
    const url = new URL('/api/foto.webp', 'https://brilhant.example')
    const matching = workbox.runtimeCaching.filter(({ urlPattern }) =>
      urlPattern({ url, request: { destination: 'image' } }),
    )

    expect(matching.map(({ handler }) => handler)).toEqual(['NetworkOnly'])
  })

  it('mantém /api fora do fallback de navegação', () => {
    const denied = (path) => workbox.navigateFallbackDenylist.some((rule) => rule.test(path))

    expect(denied('/api/auth/me')).toBe(true)
    expect(denied('/api')).toBe(true)
    expect(denied('/agendar')).toBe(false)
    expect(denied('/apiario')).toBe(false)
    expect(workbox.navigateFallback).toBe('/index.html')
  })

  it('guarda imagens públicas com expiração', () => {
    const rule = strategyFor('/images/procedimentos/botox.webp', 'image')

    expect(rule.handler).toBe('CacheFirst')
    expect(rule.options.expiration.maxEntries).toBeGreaterThan(0)
    expect(rule.options.expiration.maxAgeSeconds).toBeGreaterThan(0)
  })

  it('não pré-guarda as imagens públicas, que têm regra própria', () => {
    expect(workbox.globIgnores).toContain('images/**')
  })

  it.each([
    '/images/antes-e-depois/antes-1320.webp',
    '/images/antes-e-depois/depois-720.webp',
    '/images/resultados/facetas/1.webp',
    '/images/resultados/botox/antes-depois-720.webp',
    '/images/login/brunna-900.webp',
    '/images/agendamento/brunna-foto-160.webp',
    '/images/agendamento/brunna-banner-1320.webp',
  ])('não guarda a foto real %s em cache (pacientes e profissional)', (path) => {
    expect(strategyFor(path, 'image')).toBeUndefined()
  })
})
