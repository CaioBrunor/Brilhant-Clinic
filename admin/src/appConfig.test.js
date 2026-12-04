import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import config from '../vite.config.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const SRC = join(ROOT, 'src')
const read = (path) => readFileSync(join(ROOT, path), 'utf8')
// Os comentários explicam o que o código NÃO faz ("nada vai para localStorage"): só o código conta.
const codeOf = (file) =>
  readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')

function sourceFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)

    if (statSync(path).isDirectory()) {
      return sourceFiles(path)
    }

    return ['.js', '.jsx'].includes(extname(name)) && !/\.test\.jsx?$/.test(name) ? [path] : []
  })
}

describe('proxy de desenvolvimento', () => {
  const routed = (pathname) =>
    Object.keys(config.server.proxy).some((key) => new RegExp(key).test(pathname))

  it('usa a porta 5174 e não troca de porta sozinho', () => {
    expect(config.server.port).toBe(5174)
    expect(config.server.strictPort).toBe(true)
  })

  it.each(['/api/admin/auth/me', '/api/admin/appointments?from=2026-11-01', '/api/health'])(
    'encaminha %s para a API',
    (pathname) => {
      expect(routed(pathname)).toBe(true)
    },
  )

  it.each(['/api/auth/me', '/api/appointments', '/api/administrator', '/api/healthcheck', '/agenda'])(
    'não encaminha %s',
    (pathname) => {
      expect(routed(pathname)).toBe(false)
    },
  )

  it('não altera o Origin (sem changeOrigin): a API confere o Origin do painel', () => {
    for (const options of Object.values(config.server.proxy)) {
      expect(options.changeOrigin).toBeUndefined()
    }
  })

  it('o preview usa o mesmo proxy', () => {
    expect(config.preview.proxy).toBe(config.server.proxy)
  })
})

describe('instalação e indexação', () => {
  it('a página pede noindex', () => {
    expect(read('index.html')).toMatch(/<meta name="robots" content="noindex, nofollow"/)
  })

  it('o robots.txt fecha o painel inteiro', () => {
    expect(read('public/robots.txt')).toMatch(/User-agent: \*\s+Disallow: \/\s*$/)
  })

  it('o manifesto instala o painel e começa na agenda', () => {
    const manifest = JSON.parse(read('public/manifest.webmanifest'))

    expect(manifest.name).toBe('Painel Brilhant Clinic')
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('/agenda')

    for (const icon of manifest.icons) {
      expect(existsSync(join(ROOT, 'public', icon.src))).toBe(true)
    }
  })

  it('não há service worker: nada autenticado fica em cache no aparelho', () => {
    expect(JSON.parse(read('package.json')).devDependencies).not.toHaveProperty('vite-plugin-pwa')
    expect(config.plugins.flat().map((plugin) => plugin.name)).not.toContain('vite-plugin-pwa')

    for (const file of sourceFiles(SRC)) {
      expect(codeOf(file), file).not.toMatch(/serviceWorker|registerSW|workbox/)
    }
  })

  // Única exceção (2026-11-30, docs/design-painel-administrativo.md, 17.2): a preferência visual de
  // tema, que não é dado pessoal nem token. O arquivo do tema só mexe na chave dele e em mais nada.
  const THEME_FILE = join(SRC, 'utils', 'theme.js')

  it('nada é guardado em localStorage, sessionStorage ou IndexedDB, salvo a preferência de tema', () => {
    for (const file of sourceFiles(SRC).filter((path) => path !== THEME_FILE)) {
      expect(codeOf(file), file).not.toMatch(/localStorage|sessionStorage|indexedDB/)
    }
  })

  it('o arquivo do tema usa só localStorage, e só com a chave do tema', () => {
    const code = codeOf(THEME_FILE)

    expect(code).not.toMatch(/sessionStorage|indexedDB/)
    expect(code.match(/localStorage\.\w+\(([^)]*)\)/g)).toEqual([
      'localStorage.getItem(THEME_KEY)',
      'localStorage.setItem(THEME_KEY, theme)',
    ])
  })

  it('a abertura do app liga o acompanhamento do tema do aparelho', () => {
    expect(codeOf(join(SRC, 'main.jsx'))).toMatch(/^followSystem\(\)$/m)
  })

  it('nenhum código de produção escreve no console', () => {
    for (const file of sourceFiles(SRC)) {
      expect(codeOf(file), file).not.toMatch(/console\./)
    }
  })
})
