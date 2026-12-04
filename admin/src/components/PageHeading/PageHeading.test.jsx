// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StaffAuthContext } from '../../contexts/staffAuthContext.js'
import { OWNER, RECEPTION } from '../../test/api.js'
import { PageHeading } from './PageHeading.jsx'

afterEach(cleanup)

const withSession = (staff, children) => <StaffAuthContext value={{ staff }}>{children}</StaffAuthContext>

describe('PageHeading', () => {
  it('é o h1 da tela e recebe o foco ao abrir (para o leitor de tela anunciar a tela)', () => {
    render(<PageHeading>Minha conta</PageHeading>)

    const heading = screen.getByRole('heading', { level: 1, name: 'Minha conta' })
    expect(document.activeElement).toBe(heading)
    expect(heading.getAttribute('tabindex')).toBe('-1')
  })

  it('põe o nome da tela no título da aba', () => {
    render(<PageHeading>Minha conta</PageHeading>)

    expect(document.title).toBe('Minha conta · Painel Brilhant Clinic')
  })

  it('`title` troca o texto do título da aba sem mudar o h1', () => {
    render(<PageHeading title="Conta">Minha conta da equipe</PageHeading>)

    expect(document.title).toBe('Conta · Painel Brilhant Clinic')
  })

  it('com sessão, a linha pequena acima do título diz o nome e o perfil da pessoa', () => {
    render(withSession(RECEPTION, <PageHeading>Agenda</PageHeading>))

    expect(screen.getByText('Maria Souza · Recepção')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Agenda' }).textContent).toBe('Agenda')
  })

  it('a proprietária aparece como "Proprietária"', () => {
    render(withSession(OWNER, <PageHeading>Agenda</PageHeading>))

    expect(screen.getByText('Brunna Emanuelly · Proprietária')).toBeTruthy()
  })

  it('sem sessão (erro de rota, tela pública), a linha não aparece', () => {
    render(<PageHeading>Algo deu errado</PageHeading>)

    expect(document.querySelector('.page-heading__greeting')).toBeNull()
  })
})
