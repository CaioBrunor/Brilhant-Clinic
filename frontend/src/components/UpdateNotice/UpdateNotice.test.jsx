// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pwaContent } from '../../content/pwa.js'
import { UpdateNotice } from './UpdateNotice.jsx'

// Módulo virtual do vite-plugin-pwa: o registro real só existe no build.
const pwa = vi.hoisted(() => ({
  needRefresh: false,
  setNeedRefresh: vi.fn(),
  updateServiceWorker: vi.fn(),
}))

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [pwa.needRefresh, pwa.setNeedRefresh],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: pwa.updateServiceWorker,
  }),
}))

beforeEach(() => {
  pwa.needRefresh = false
  pwa.setNeedRefresh.mockReset()
  pwa.updateServiceWorker.mockReset()
})

afterEach(cleanup)

describe('UpdateNotice', () => {
  it('não mostra nada sem versão nova, mas mantém a região de status', () => {
    render(<UpdateNotice />)

    expect(screen.getByRole('status').textContent).toBe('')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('avisa da nova versão sem recarregar a página sozinho', () => {
    pwa.needRefresh = true
    render(<UpdateNotice />)

    expect(screen.getByRole('status').textContent).toContain(pwaContent.update.title)
    expect(pwa.updateServiceWorker).not.toHaveBeenCalled()
  })

  it('só atualiza quando a pessoa clica em "Atualizar"', () => {
    pwa.needRefresh = true
    render(<UpdateNotice />)

    fireEvent.click(screen.getByRole('button', { name: pwaContent.update.action }))

    expect(pwa.updateServiceWorker).toHaveBeenCalledWith(true)
  })

  it('dispensa o aviso sem atualizar', () => {
    pwa.needRefresh = true
    render(<UpdateNotice />)

    fireEvent.click(screen.getByRole('button', { name: pwaContent.update.dismiss }))

    expect(pwa.setNeedRefresh).toHaveBeenCalledWith(false)
    expect(pwa.updateServiceWorker).not.toHaveBeenCalled()
  })
})
