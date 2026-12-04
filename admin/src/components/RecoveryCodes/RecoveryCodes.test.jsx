// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RecoveryCodes } from './RecoveryCodes.jsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const CODES = Array.from({ length: 10 }, (_, index) => `ABCDE-0000${index}`)

describe('RecoveryCodes', () => {
  it('mostra os 10 códigos numa lista nomeada, com o aviso de que aparecem só agora', () => {
    render(<RecoveryCodes codes={CODES} warning="Estes 10 códigos aparecem só agora." />)

    const list = screen.getByRole('list', { name: 'Códigos de recuperação' })
    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual(CODES)
    expect(screen.getByText('Estes 10 códigos aparecem só agora.')).toBeTruthy()
  })

  it('"Copiar códigos" copia um por linha e avisa em texto', async () => {
    const writeText = vi.fn().mockResolvedValue()
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    render(<RecoveryCodes codes={CODES} warning="Aviso" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copiar códigos' }))
    })

    expect(writeText).toHaveBeenCalledWith(CODES.join('\n'))
    expect(screen.getByText('Códigos copiados.')).toBeTruthy()
  })

  it('se a cópia falhar, manda copiar à mão', async () => {
    vi.stubGlobal('navigator', {})
    render(<RecoveryCodes codes={CODES} warning="Aviso" />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copiar códigos' }))
    })

    expect(screen.getByText('Não foi possível copiar. Selecione os códigos e copie à mão.')).toBeTruthy()
  })
})
