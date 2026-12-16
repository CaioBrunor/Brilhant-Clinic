import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import config from '../vite.config.js'

const SRC = fileURLToPath(new URL('.', import.meta.url))

function sourceFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)

    if (statSync(path).isDirectory()) {
      return sourceFiles(path)
    }

    return ['.js', '.jsx'].includes(extname(name)) && !/\.test\.jsx?$/.test(name) ? [path] : []
  })
}

describe('isolamento do painel administrativo', () => {
  it('nenhum código ou texto do site aponta para o painel', () => {
    const offenders = sourceFiles(SRC).filter((file) =>
      /\/api\/admin|localhost:5174|painel administrativo|painel\.brilhant/i.test(
        readFileSync(file, 'utf8'),
      ),
    )

    expect(offenders).toEqual([])
  })

  describe('arquivos fora de src que o navegador recebe', () => {
    const read = (relative) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8')

    it.each(['../index.html', '../public/manifest.webmanifest', '../pwa.config.js'])(
      '%s não menciona o painel',
      (file) => {
        expect(read(file)).not.toMatch(
          /\/api\/admin|localhost:5174|painel administrativo|painel\.brilhant|\/admin\b|\/painel\b/i,
        )
      },
    )

    it('o manifesto só tem o escopo e o início do próprio site', () => {
      const manifest = JSON.parse(read('../public/manifest.webmanifest'))

      expect([manifest.scope, manifest.start_url]).toEqual(['/', '/'])
    })
  })

  describe('proxy do site', () => {
    const routed = (pathname) =>
      Object.keys(config.server.proxy).some((key) => new RegExp(key).test(pathname))

    it.each(['/api/health', '/api/auth/me', '/api/appointments?scope=upcoming', '/api/services'])(
      'encaminha %s para a API',
      (pathname) => {
        expect(routed(pathname)).toBe(true)
      },
    )

    it.each(['/api/admin', '/api/admin/', '/api/admin/auth/me', '/api/admin?x=1'])(
      'não encaminha %s',
      (pathname) => {
        expect(routed(pathname)).toBe(false)
      },
    )

    it('o preview usa o mesmo proxy', () => {
      expect(config.preview.proxy).toBe(config.server.proxy)
    })

    it('não altera o Origin (sem changeOrigin)', () => {
      for (const options of Object.values(config.server.proxy)) {
        expect(options.changeOrigin).toBeUndefined()
      }
    })
  })
})
