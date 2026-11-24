// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Accordion } from './Accordion.jsx'

afterEach(cleanup)

const items = [
  { id: 'a', title: 'Primeiro', content: <p>Texto do primeiro</p> },
  { id: 'b', title: 'Segundo', content: <p>Texto do segundo</p> },
]

const toggle = (name) => screen.getByRole('button', { name })

describe('Accordion', () => {
  it('começa fechado, com cada botão ligado à sua região dentro de um título do nível pedido', () => {
    render(<Accordion items={items} headingLevel={2} />)

    for (const name of ['Primeiro', 'Segundo']) {
      const button = toggle(name)
      expect(button.getAttribute('aria-expanded')).toBe('false')
      expect(button.closest('h2')).toBeTruthy()
      const region = screen.getByRole('region', { name })
      expect(button.getAttribute('aria-controls')).toBe(region.id)
    }
  })

  it('abre um item por vez e fecha ao clicar de novo', () => {
    render(<Accordion items={items} />)

    fireEvent.click(toggle('Primeiro'))
    expect(toggle('Primeiro').getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('region', { name: 'Primeiro' }).textContent).toBe('Texto do primeiro')

    fireEvent.click(toggle('Segundo'))
    expect(toggle('Primeiro').getAttribute('aria-expanded')).toBe('false')
    expect(toggle('Segundo').getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(toggle('Segundo'))
    expect(toggle('Segundo').getAttribute('aria-expanded')).toBe('false')
  })

  it('pode começar com um item aberto', () => {
    render(<Accordion items={items} defaultOpenId="b" />)

    expect(toggle('Segundo').getAttribute('aria-expanded')).toBe('true')
    expect(toggle('Primeiro').getAttribute('aria-expanded')).toBe('false')
  })
})
