// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthenticatorSetup } from './AuthenticatorSetup.jsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const SECRET = 'JBSWY3DPEHPK3PXP'
const URI = `otpauth://totp/Painel:maria%40clinica.test?secret=${SECRET}&issuer=Painel`

// O jsdom não tem matchMedia: este imita a largura da janela (md = 48rem).
function setViewport(wide) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: query === '(min-width: 48rem)' ? wide : false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

describe('AuthenticatorSetup', () => {
  it('a partir de md mostra o QR como imagem data: com texto alternativo, sem o segredo no alt', () => {
    setViewport(true)
    render(<AuthenticatorSetup secret={SECRET} otpauthUri={URI} />)

    const image = screen.getByRole('img', { name: 'QR code para configurar o app autenticador' })
    expect(image.getAttribute('src')).toMatch(/^data:image\/svg\+xml,/)
    expect(image.getAttribute('alt')).not.toContain(SECRET)
  })

  it('abaixo de md o QR NÃO aparece (não se escaneia a própria tela)', () => {
    setViewport(false)
    render(<AuthenticatorSetup secret={SECRET} otpauthUri={URI} />)

    expect(screen.queryByRole('img')).toBeNull()
    expect(document.querySelector('img')).toBeNull()
  })

  it('mostra a chave em grupos de 4 e o link para abrir no app autenticador', () => {
    setViewport(false)
    render(<AuthenticatorSetup secret={SECRET} otpauthUri={URI} />)

    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Abrir no app autenticador' }).getAttribute('href')).toBe(URI)
  })

  it('"Copiar chave" copia a chave sem os espaços de leitura', async () => {
    setViewport(false)
    const writeText = vi.fn().mockResolvedValue()
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    render(<AuthenticatorSetup secret={SECRET} otpauthUri={URI} />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copiar chave' }))
    })

    expect(writeText).toHaveBeenCalledWith(SECRET)
    expect(screen.getByText('Chave copiada.')).toBeTruthy()
  })

  it.each([
    ['https://exemplo.test/x'],
    ['javascript:alert(1)'],
    ['otpauth://hotp/x?secret=ABC'],
  ])('endereço %s: nem QR nem link, só a chave para digitar', (uri) => {
    setViewport(true)
    render(<AuthenticatorSetup secret={SECRET} otpauthUri={uri} />)

    expect(document.querySelector('img')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeTruthy()
  })
})
