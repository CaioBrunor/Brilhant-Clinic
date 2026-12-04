// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../../contexts/authContext.js'
import { Header } from './Header.jsx'

beforeAll(() => {
  window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

function renderHeader(path = '/', session = { status: 'anonymous', user: null }) {
  render(
    <AuthContext value={session}>
      <MemoryRouter initialEntries={[path]}>
        <Header />
      </MemoryRouter>
    </AuthContext>,
  )

  return screen.getByRole('banner')
}

describe('Header', () => {
  it('lista Início, Sobre, Procedimentos e Contato, sem o item Antes e depois', () => {
    const nav = within(renderHeader()).getByRole('navigation', { name: 'Principal' })
    const links = within(nav).getAllByRole('link')

    expect(links.map((link) => link.textContent)).toEqual([
      'Início',
      'Sobre',
      'Procedimentos',
      'Contato',
    ])
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/#inicio',
      '/#sobre',
      '/#procedimentos',
      '/#contato',
    ])
  })

  // O WhatsApp saiu do topo em 2026-11-18, a pedido do usuário: fica só em Contato.
  it('traz dois ícones: agendar consulta e menu, sem WhatsApp', () => {
    const header = renderHeader()

    expect(within(header).queryByRole('link', { name: /WhatsApp/ })).toBeNull()
    expect(within(header).getByRole('link', { name: 'Agendar Consulta' }).getAttribute('href')).toBe(
      '/agendar',
    )
    expect(within(header).getByRole('button', { name: 'Abrir menu' })).toBeTruthy()
  })

  it('mostra a logo na barra, como link para o início com nome acessível', () => {
    const header = renderHeader()
    const bar = header.querySelector('.site-header__bar')

    const logo = within(bar).getByRole('link', { name: 'Brilhant Clinic, página inicial' })
    expect(logo.getAttribute('href')).toBe('/')
    // Só o emblema: o nome da clínica saiu da barra em 2026-11-18 e fica no nome acessível.
    expect(logo.textContent.trim()).toBe('')
    expect(logo.querySelector('img')).toBeTruthy()
  })

  it('o hambúrguer abre o menu com os mesmos links', () => {
    const header = renderHeader()

    fireEvent.click(within(header).getByRole('button', { name: 'Abrir menu' }))

    const menu = within(header).getByRole('dialog', { name: 'Menu' })
    expect(within(menu).getByRole('link', { name: 'Início' })).toBeTruthy()
    expect(within(menu).queryByRole('link', { name: 'Antes e depois' })).toBeNull()
  })

  // 2026-11-30: o menu de tela cheia também mostra só o emblema, igual ao cabeçalho.
  it('no menu aberto, a marca é só o emblema, sem o nome ao lado', () => {
    const header = renderHeader()

    fireEvent.click(within(header).getByRole('button', { name: 'Abrir menu' }))

    const menu = within(header).getByRole('dialog', { name: 'Menu' })
    const logo = within(menu).getByRole('link', { name: 'Brilhant Clinic, página inicial' })
    expect(logo.textContent.trim()).toBe('')
    expect(logo.querySelector('img')).toBeTruthy()
    expect(menu.textContent).not.toMatch(/Brilhant/)
    expect(menu.querySelector('.brand__name')).toBeNull()
  })

  describe('item de conta no menu de tela cheia', () => {
    function openMenu(session) {
      const header = renderHeader('/', session)
      fireEvent.click(within(header).getByRole('button', { name: 'Abrir menu' }))
      return within(header).getByRole('dialog', { name: 'Menu' })
    }

    it('mostra "Entrar" para quem não está logado', () => {
      const menu = openMenu({ status: 'anonymous', user: null })

      expect(within(menu).getByRole('link', { name: 'Entrar' }).getAttribute('href')).toBe('/entrar')
      expect(within(menu).queryByRole('link', { name: 'Minha conta' })).toBeNull()
    })

    it('mostra "Minha conta" para quem está logado', () => {
      const menu = openMenu({ status: 'authenticated', user: { name: 'Maria', email: 'm@e.com' } })

      expect(within(menu).getByRole('link', { name: 'Minha conta' }).getAttribute('href')).toBe(
        '/minha-conta',
      )
      expect(within(menu).queryByRole('link', { name: 'Entrar' })).toBeNull()
    })

    it('não mostra nenhum dos dois enquanto a sessão carrega', () => {
      const menu = openMenu({ status: 'loading', user: null })

      expect(within(menu).queryByRole('link', { name: 'Entrar' })).toBeNull()
      expect(within(menu).queryByRole('link', { name: 'Minha conta' })).toBeNull()
    })

    it('fecha o menu ao escolher o item', () => {
      const menu = openMenu({ status: 'anonymous', user: null })

      fireEvent.click(within(menu).getByRole('link', { name: 'Entrar' }))

      expect(menu.hasAttribute('open')).toBe(false)
    })

    it('não acrescenta ícones à barra do cabeçalho', () => {
      const header = renderHeader('/', { status: 'authenticated', user: { name: 'M', email: 'm@e.com' } })

      expect(header.querySelectorAll('.site-header__actions > *')).toHaveLength(2)
    })
  })

  it('marca como atual o item da seção visível, e nenhum fora da página inicial', () => {
    document.body.innerHTML = '<section id="inicio"></section><section id="sobre"></section>'
    let notify
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback) {
          notify = callback
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )

    const header = renderHeader('/')
    act(() => notify([{ isIntersecting: true, target: document.getElementById('sobre') }]))

    expect(within(header).getByRole('link', { name: 'Sobre' }).getAttribute('aria-current')).toBe(
      'location',
    )
    expect(within(header).getByRole('link', { name: 'Início' }).getAttribute('aria-current')).toBeNull()

    cleanup()
    const other = renderHeader('/agendar')
    expect(other.querySelector('[aria-current]')).toBeNull()
  })
})
