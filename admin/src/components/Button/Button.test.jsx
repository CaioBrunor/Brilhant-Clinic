// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { LogOut } from 'lucide-react'
import { createRef } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { Button } from './Button.jsx'

afterEach(cleanup)

describe('Button', () => {
  it('é um <button type="button"> com a variante pedida', () => {
    render(<Button variant="alert">Recusar</Button>)

    const button = screen.getByRole('button', { name: 'Recusar' })
    expect(button.getAttribute('type')).toBe('button')
    expect(button.classList.contains('button--alert')).toBe(true)
  })

  it('a variante padrão é a secundária', () => {
    render(<Button>Hoje</Button>)

    expect(screen.getByRole('button').classList.contains('button--secondary')).toBe(true)
  })

  it('o ícone é decorativo e o texto continua sendo o nome acessível', () => {
    render(<Button icon={LogOut}>Sair</Button>)

    expect(screen.getByRole('button', { name: 'Sair' }).querySelector('svg').getAttribute('aria-hidden')).toBe('true')
  })

  it('ocupado: desabilitado, aria-busy e o texto de espera no lugar do rótulo', () => {
    render(
      <Button variant="primary" busy busyLabel="Salvando">
        Salvar
      </Button>,
    )

    const button = screen.getByRole('button', { name: /Salvando/ })
    expect(button.hasAttribute('disabled')).toBe(true)
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(screen.queryByText('Salvar', { selector: '.button__label' })).toBeNull()
  })

  it('o botão só com ícone exige nome acessível', () => {
    render(
      <Button variant="icon" icon={LogOut} aria-label="Fechar" />,
    )

    expect(screen.getByRole('button', { name: 'Fechar' })).toBeTruthy()
  })

  it('com `to`, vira um link interno', () => {
    const router = createMemoryRouter([{ path: '/', element: <Button to="/agenda">Ir para a agenda</Button> }])
    render(<RouterProvider router={router} />)

    expect(screen.getByRole('link', { name: 'Ir para a agenda' }).getAttribute('href')).toBe('/agenda')
  })

  it('com href, vira um link externo; com newTab abre em nova aba sem expor a janela do painel', () => {
    render(
      <Button href="https://wa.me/5583988081231" newTab>
        WhatsApp
      </Button>,
    )

    const link = screen.getByRole('link', { name: 'WhatsApp (abre em nova aba)' })
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('com href sem newTab (tel:), não abre nova aba', () => {
    render(<Button href="tel:+5583988081231">Ligar</Button>)

    const link = screen.getByRole('link', { name: 'Ligar' })
    expect(link.getAttribute('href')).toBe('tel:+5583988081231')
    expect(link.getAttribute('target')).toBeNull()
  })

  it('repassa o ref ao elemento renderizado', () => {
    const ref = createRef()
    render(<Button ref={ref}>Enviar</Button>)

    expect(ref.current).toBe(screen.getByRole('button', { name: 'Enviar' }))
  })

  it('repassa o ref também no link interno (`to`) e no externo (`href`)', () => {
    const internal = createRef()
    const external = createRef()
    const router = createMemoryRouter([
      {
        path: '/',
        element: (
          <>
            <Button ref={internal} to="/agenda">
              Ir para a agenda
            </Button>
            <Button ref={external} href="tel:+5583988081231">
              Ligar
            </Button>
          </>
        ),
      },
    ])
    render(<RouterProvider router={router} />)

    expect(internal.current).toBe(screen.getByRole('link', { name: 'Ir para a agenda' }))
    expect(external.current).toBe(screen.getByRole('link', { name: 'Ligar' }))
  })
})
