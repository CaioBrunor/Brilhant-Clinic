// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { Footer } from './Footer.jsx'

afterEach(cleanup)

describe('Footer', () => {
  it('traz os links das seções e a linha legal, sem a logo', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    )

    const footer = screen.getByRole('contentinfo')
    const nav = within(footer).getByRole('navigation', { name: 'Rodapé' })

    expect(within(nav).getAllByRole('link').length).toBeGreaterThan(0)
    expect(within(footer).queryByRole('link', { name: /página inicial/ })).toBeNull()
    expect(footer.querySelector('.brand')).toBeNull()
    expect(footer.textContent).toContain('©')
  })
})
