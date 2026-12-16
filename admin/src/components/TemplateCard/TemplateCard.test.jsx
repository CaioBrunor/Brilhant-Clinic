// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TemplateCard } from './TemplateCard.jsx'

afterEach(cleanup)

const template = (overrides = {}) => ({
  id: 't1',
  title: 'Odontologia',
  builtin: true,
  active: true,
  provisional: true,
  version: 1,
  questionCount: 20,
  updatedAt: '2026-12-07T15:00:00.000Z',
  ...overrides,
})

function renderCard(props = {}, data = template()) {
  const handlers = { onDuplicate: vi.fn(), onToggle: vi.fn(), onReview: vi.fn() }
  render(
    <MemoryRouter>
      <ul>
        <TemplateCard template={data} {...handlers} {...props} />
      </ul>
    </MemoryRouter>,
  )

  return handlers
}

describe('TemplateCard', () => {
  it('modelo pronto provisório: chips Provisório e Em uso, 20 perguntas e os botões do design', () => {
    renderCard()

    expect(screen.getByText('Provisório')).toBeTruthy()
    expect(screen.getByText('Em uso')).toBeTruthy()
    expect(screen.getByText('20 perguntas')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver perguntas do modelo Odontologia' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Duplicar o modelo Odontologia' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Imprimir em branco o modelo Odontologia' }).getAttribute('href')).toBe('/anamneses/modelos/t1/imprimir')
    expect(screen.getByRole('button', { name: 'Ocultar o modelo Odontologia' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Revisei o modelo Odontologia' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Excluir/ })).toBeNull()
  })

  it('revisado, o chip Provisório e o botão "Revisei" somem; oculto vira "Mostrar"', () => {
    renderCard({}, template({ provisional: false, active: false }))

    expect(screen.queryByText('Provisório')).toBeNull()
    expect(screen.getByText('Oculto')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Revisei/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Mostrar o modelo Odontologia' })).toBeTruthy()
  })

  it('modelo próprio: "Editar", atualizado em dd/mm e "Desativar"; desativado mostra "Ativar"', () => {
    renderCard({}, template({ builtin: false, provisional: false, title: 'Minha', questionCount: 5 }))

    expect(screen.getByText('5 perguntas · atualizado em 07/12')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Editar o modelo Minha' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Desativar o modelo Minha' })).toBeTruthy()

    cleanup()
    renderCard({}, template({ builtin: false, provisional: false, active: false, title: 'Minha' }))

    expect(screen.getByText('Desativado')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Ativar o modelo Minha' })).toBeTruthy()
  })

  it('os botões de gravar chamam os tratadores; sem conexão ficam desabilitados', () => {
    const handlers = renderCard()
    fireEvent.click(screen.getByRole('button', { name: 'Duplicar o modelo Odontologia' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar o modelo Odontologia' }))
    fireEvent.click(screen.getByRole('button', { name: 'Revisei o modelo Odontologia' }))

    expect(handlers.onDuplicate).toHaveBeenCalledOnce()
    expect(handlers.onToggle).toHaveBeenCalledOnce()
    expect(handlers.onReview).toHaveBeenCalledOnce()

    cleanup()
    renderCard({ offline: true })
    const card = screen.getByRole('listitem')

    expect(within(card).getByRole('button', { name: 'Duplicar o modelo Odontologia' }).disabled).toBe(true)
    expect(within(card).getByRole('link', { name: /Ver perguntas/ })).toBeTruthy()
  })
})
