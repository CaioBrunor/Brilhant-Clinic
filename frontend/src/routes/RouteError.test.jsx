// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pwaContent } from '../content/pwa.js'
import { RouteError } from './RouteError.jsx'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function renderError(online) {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(online)

  render(
    <MemoryRouter>
      <RouteError />
    </MemoryRouter>,
  )
}

describe('RouteError', () => {
  it('explica que o site funciona prioritariamente online quando está sem conexão', () => {
    renderError(false)

    expect(screen.getByText(pwaContent.pageUnavailable.offlineMessage)).toBeTruthy()
  })

  it('pede para verificar a conexão quando há internet', () => {
    renderError(true)

    expect(screen.getByText(/Verifique a conexão/)).toBeTruthy()
  })
})
