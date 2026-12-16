// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { IndicatorCard } from './IndicatorCard.jsx'

afterEach(cleanup)

const card = (overrides = {}) => ({
  id: 'attendances',
  title: 'Atendimentos realizados',
  value: '42',
  phrase: 'Consultas marcadas como realizadas no mês.',
  previous: 'Em outubro: 38',
  ...overrides,
})

const rows = (count) => Array.from({ length: count }, (_, index) => ({ label: `Profissional ${index + 1}`, value: `${index + 1}` }))

describe('IndicatorCard', () => {
  it('é um artigo nomeado pelo título, com número, frase e o mês anterior', () => {
    render(<IndicatorCard card={card()} />)

    const article = screen.getByRole('article', { name: 'Atendimentos realizados' })
    expect(within(article).getByText('42')).toBeTruthy()
    expect(within(article).getByText('Consultas marcadas como realizadas no mês.')).toBeTruthy()
    expect(within(article).getByText('Em outubro: 38')).toBeTruthy()
  })

  it('valor nulo: o traço é só visual, o leitor de tela ouve "Sem dado" e a frase diz o motivo (nunca um zero)', () => {
    render(<IndicatorCard card={card({ value: null, phrase: 'Nenhuma consulta com resultado no mês.' })} />)

    const article = screen.getByRole('article', { name: 'Atendimentos realizados' })
    expect(within(article).getByText('—').getAttribute('aria-hidden')).toBe('true')
    expect(within(article).getByText('Sem dado').className).toContain('visually-hidden')
    expect(within(article).getByText('Nenhuma consulta com resultado no mês.')).toBeTruthy()
    expect(within(article).queryByText('0')).toBeNull()
  })

  it('o zero de verdade é mostrado como zero (não vira traço)', () => {
    render(<IndicatorCard card={card({ value: '0' })} />)

    const article = screen.getByRole('article', { name: 'Atendimentos realizados' })
    expect(within(article).getByText('0')).toBeTruthy()
    expect(within(article).queryByText('Sem dado')).toBeNull()
  })

  it('o aviso vem com ícone decorativo e texto (não só cor)', () => {
    render(<IndicatorCard card={card({ note: '2 consultas ainda sem resultado não entram na conta.' })} />)

    const note = screen.getByText('2 consultas ainda sem resultado não entram na conta.')
    expect(note.closest('p').querySelector('svg').getAttribute('aria-hidden')).toBe('true')
  })

  it('até 3 linhas aparecem todas, sem botão', () => {
    render(<IndicatorCard card={card({ list: rows(3) })} />)

    expect(screen.getByText('Profissional 3')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('mais de 3 linhas: mostra 3 e o botão "Mostrar todos (N)" abre e fecha o resto, com aria-expanded', () => {
    render(<IndicatorCard card={card({ list: rows(5) })} />)

    expect(screen.queryByText('Profissional 4')).toBeNull()

    const toggle = screen.getByRole('button', { name: 'Mostrar todos (5)' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(toggle)

    expect(screen.getByText('Profissional 5')).toBeTruthy()
    const fewer = screen.getByRole('button', { name: 'Mostrar menos' })
    expect(fewer.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(fewer.getAttribute('aria-controls'))).toBeTruthy()

    fireEvent.click(fewer)

    expect(screen.queryByText('Profissional 4')).toBeNull()
  })

  it('"breakdown": duas linhas entre a frase e o resto, com marca cheia e marca hachurada e o nome por escrito', () => {
    render(
      <IndicatorCard
        card={card({
          title: 'Gastos',
          value: 'R$ 3.100,00',
          detail: 'Mês em andamento.',
          breakdown: [
            { id: 'fixed', label: 'Gastos fixos', value: 'R$ 1.200,00', marker: 'solid' },
            { id: 'variable', label: 'Gastos variáveis', value: 'R$ 1.900,00', marker: 'hatched' },
          ],
        })}
      />,
    )

    const article = screen.getByRole('article', { name: 'Gastos' })
    const terms = within(article).getAllByRole('term').map((term) => term.textContent)
    const rows = article.querySelectorAll('.indicator-card__breakdown-row')

    expect(terms).toEqual(['Gastos fixos', 'Gastos variáveis'])
    expect(within(article).getByText('R$ 1.200,00')).toBeTruthy()
    expect(rows[0].querySelector('[data-marker]').getAttribute('data-marker')).toBe('solid')
    expect(rows[1].querySelector('[data-marker]').getAttribute('data-marker')).toBe('hatched')
    expect(rows[0].querySelector('[data-marker]').getAttribute('aria-hidden')).toBe('true')
    // Fica entre a frase e o detalhe.
    const order = [...article.children].map((node) => node.className)
    expect(order.indexOf('indicator-card__breakdown')).toBeGreaterThan(order.indexOf('indicator-card__phrase'))
    expect(order.indexOf('indicator-card__breakdown')).toBeLessThan(order.indexOf('indicator-card__detail'))
  })

  it('sem "breakdown", nada muda', () => {
    const { container } = render(<IndicatorCard card={card()} />)

    expect(container.querySelector('.indicator-card__breakdown')).toBeNull()
  })
})
