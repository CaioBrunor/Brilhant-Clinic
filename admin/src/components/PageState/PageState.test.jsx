// @vitest-environment jsdom
import { Ban } from 'lucide-react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PageState } from './PageState.jsx'

afterEach(cleanup)

describe('PageState', () => {
  it('tem um h1 que recebe o foco, o texto e o ícone decorativo', () => {
    render(
      <PageState icon={Ban} title="Página não encontrada" text="O endereço não existe.">
        <a href="/agenda">Ir para a agenda</a>
      </PageState>,
    )

    const heading = screen.getByRole('heading', { level: 1, name: 'Página não encontrada' })
    expect(document.activeElement).toBe(heading)
    expect(screen.getByText('O endereço não existe.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir para a agenda' })).toBeTruthy()
    expect(document.querySelector('.page-state__icon').getAttribute('aria-hidden')).toBe('true')
  })
})
