// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PendingCountContext } from '../contexts/pendingCountContext.js'
import { useDocumentTitle } from './useDocumentTitle.js'

afterEach(cleanup)

describe('useDocumentTitle', () => {
  it('põe o nome da tela antes do nome do painel', () => {
    renderHook(() => useDocumentTitle('Agenda'))

    expect(document.title).toBe('Agenda · Painel Brilhant Clinic')
  })

  it('sem tela, usa só o nome do painel', () => {
    renderHook(() => useDocumentTitle())

    expect(document.title).toBe('Painel Brilhant Clinic')
  })

  it('acompanha a troca de tela', () => {
    const { rerender } = renderHook(({ title }) => useDocumentTitle(title), {
      initialProps: { title: 'Agenda' },
    })

    rerender({ title: 'Minha conta' })

    expect(document.title).toBe('Minha conta · Painel Brilhant Clinic')
  })

  it('com pendências, leva o número na frente', () => {
    const wrapper = ({ children }) => (
      <PendingCountContext value={{ count: 3, announcement: '', refresh: async () => {} }}>
        {children}
      </PendingCountContext>
    )
    renderHook(() => useDocumentTitle('Agenda'), { wrapper })

    expect(document.title).toBe('(3) Agenda · Painel Brilhant Clinic')
  })
})
