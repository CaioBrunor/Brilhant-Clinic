// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { Hero } from './Hero.jsx'

afterEach(cleanup)

function renderHero() {
  render(
    <MemoryRouter>
      <Hero />
    </MemoryRouter>,
  )
  return screen.getByRole('region', { name: 'Brilhant Clinic' })
}

const normalize = (text) => text.replace(/\s+/g, ' ').trim()

// Textos do hero definidos pelo usuário em 2026-11-17 (CLAUDE.md, seção 2). Se um destes
// testes falhar, um texto ou dado obrigatório do hero foi alterado.
describe('Hero', () => {
  it('abre com o nome da clínica, a frase da jornada e o botão de agendamento', () => {
    const hero = renderHero()

    expect(within(hero).getByRole('heading', { level: 1, name: 'Brilhant Clinic' })).toBeTruthy()
    expect(
      within(hero).getByText(
        (_, element) =>
          element.tagName === 'P' &&
          normalize(element.textContent).includes('Sua jornada rumo ao sorriso perfeito começa aqui'),
      ),
    ).toBeTruthy()
    expect(within(hero).getByRole('link', { name: 'Agendar Consulta' }).getAttribute('href')).toBe(
      '/agendar',
    )
  })

  it('não traz o painel de informações nem o botão de pausa', () => {
    const hero = renderHero()

    expect(within(hero).queryByRole('button', { name: /pausar|retomar/i })).toBeNull()
    for (const label of ['Especialidades', 'Endereço', 'Horário']) {
      expect(within(hero).queryByText(label)).toBeNull()
    }
  })

  it('mostra a figura dourada final, sem etiqueta de imagem provisória', () => {
    const hero = renderHero()
    const figure = within(hero).getByRole('img', {
      name: 'Figura feminina dourada, de cabelo longo e liso, sorrindo de perfil sob feixes de luz',
    })

    // Desde 2026-11-19: a figura com a mão, 1456 x 1024 (a mulher continua no quadrado da esquerda).
    expect(figure.getAttribute('srcset')).toMatch(/figura-dourada-mao-910.*910w.*figura-dourada-mao-1456.*1456w/)
    expect(figure.getAttribute('width')).toBe('1456')
    expect(figure.getAttribute('height')).toBe('1024')
    expect(within(hero).queryByText('Imagem provisória')).toBeNull()
  })

  it('liga 01, 02 e 03 às seções, com nomes acessíveis completos', () => {
    const hero = renderHero()
    const index = within(hero).getByRole('navigation', { name: 'Seções da página' })

    // O nome acessível contém o texto visível (WCAG 2.5.3): "clicar 01" aciona o link.
    const expected = [
      ['01, Ir para Sobre a clínica', '/#sobre', '01'],
      ['02, Ir para Procedimentos', '/#procedimentos', '02'],
      ['03, Ir para Contato', '/#contato', '03'],
    ]
    for (const [name, href, number] of expected) {
      const link = within(index).getByRole('link', { name })
      expect(link.getAttribute('href')).toBe(href)
      expect(link.textContent).toBe(number)
      expect(link.getAttribute('aria-label')).toContain(link.textContent)
    }
  })

  // As duas das pontas são trechos do texto aprovado da seção Sobre; a do meio foi escolhida
  // pelo usuário em 2026-11-19, no lugar da miniatura.
  it('traz as três frases da coluna direita, na ordem', () => {
    const notes = [...renderHero().querySelectorAll('.hero__aside .hero__note')]

    expect(notes.map((note) => note.textContent)).toEqual([
      'Sofisticação, tecnologia e cuidado humano',
      'Sorriso e rosto pensados juntos',
      'A essência e a naturalidade de cada rosto',
    ])
  })

  it('traz o rótulo em duas linhas e o título com órbita e estrela decorativas', () => {
    const hero = renderHero()
    const title = within(hero).getByRole('heading', { level: 1 })

    expect(normalize(hero.querySelector('.hero__eyebrow').textContent)).toBe(
      'Odontologia e harmonização facial',
    )
    expect(title.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(2)
  })

  it('declara o id e aceita foco por código, para o item Início do menu', () => {
    const hero = renderHero()

    expect(hero.id).toBe('inicio')
    expect(hero.getAttribute('tabindex')).toBe('-1')
  })

  // A miniatura saiu em 2026-11-19, a pedido do usuário: a coluna direita só tem texto.
  it('não tem imagem na coluna direita', () => {
    expect(renderHero().querySelector('.hero__aside img')).toBeNull()
  })
})
