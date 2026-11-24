// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ProfessionalCard } from './ProfessionalCard.jsx'

afterEach(cleanup)

describe('ProfessionalCard', () => {
  it('mostra o nome da profissional', () => {
    render(<ProfessionalCard name="Brunna Emanuelly" />)

    expect(screen.getByText('Brunna Emanuelly')).toBeTruthy()
  })

  it('lista os registros profissionais em uma lista com um item por registro', () => {
    render(<ProfessionalCard name="Brunna Emanuelly" />)

    const list = screen.getByRole('list')
    const items = within(list).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['CRO-PB 11782', 'PB-EPAO-1329'])
  })

  it('mostra o banner da clínica com texto alternativo e a foto da profissional como decoração', () => {
    const { container } = render(<ProfessionalCard name="Brunna Emanuelly" />)

    const banner = screen.getByRole('img', { name: 'Recepção da Brilhant Clinic, com o consultório ao fundo.' })
    expect(banner.getAttribute('src')).toBe('/images/agendamento/brunna-banner-720.webp')
    expect(banner.getAttribute('srcset')).toContain('/images/agendamento/brunna-banner-1320.webp 1320w')
    expect(banner.getAttribute('width')).toBe('1320')
    expect(banner.getAttribute('height')).toBe('767')
    expect(banner.getAttribute('loading')).toBe('lazy')

    // A foto é decorativa (alt vazio): o nome da profissional já está em texto ao lado.
    const photo = container.querySelector('.professional-card__photo')
    expect(photo.getAttribute('alt')).toBe('')
    expect(photo.getAttribute('src')).toBe('/images/agendamento/brunna-foto-160.webp')
    expect(photo.getAttribute('srcset')).toContain('/images/agendamento/brunna-foto-320.webp 320w')
  })

  it('não traz mais as etiquetas de imagem provisória', () => {
    render(<ProfessionalCard name="Brunna Emanuelly" />)

    expect(screen.queryByText(/provisório|provisória/i)).toBeNull()
  })
})
