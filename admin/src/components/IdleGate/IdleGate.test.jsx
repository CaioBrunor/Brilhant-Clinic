// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IdleGate } from './IdleGate.jsx'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const minutes = (count) => act(() => vi.advanceTimersByTime(count * 60_000))

function renderGate() {
  render(
    <IdleGate>
      <label>
        Resposta
        <input />
      </label>
    </IdleGate>,
  )
}

describe('IdleGate', () => {
  it('aos 8 minutos sem uso avisa, e "Continuar" reinicia a contagem', () => {
    renderGate()

    minutes(7)
    expect(screen.queryByText('A ficha será fechada em 2 minutos sem uso.')).toBeNull()
    minutes(1.5)
    expect(screen.getByText('A ficha será fechada em 2 minutos sem uso.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.queryByText('A ficha será fechada em 2 minutos sem uso.')).toBeNull()
    minutes(9)
    expect(screen.getByLabelText('Resposta')).toBeTruthy()
  })

  it('aos 10 minutos sem interação, a ficha sai da tela e o aviso explica', () => {
    renderGate()

    minutes(10.1)

    expect(screen.queryByLabelText('Resposta')).toBeNull()
    expect(screen.getByText(/fechada depois de 10 minutos sem uso/)).toBeTruthy()
  })

  it('fechada, a tela leva um título genérico na aba e o foco vai ao aviso (leitor de tela)', () => {
    renderGate()
    minutes(10.1)

    expect(document.title).toBe('Anamnese · Painel Brilhant Clinic')
    expect(document.activeElement).toBe(screen.getByText(/fechada depois de 10 minutos sem uso/).closest('[role="status"]'))
  })

  it('digitar reinicia a contagem', () => {
    renderGate()

    minutes(9)
    fireEvent.keyDown(screen.getByLabelText('Resposta'), { key: 'a' })
    minutes(9)

    expect(screen.getByLabelText('Resposta')).toBeTruthy()
  })

  it('voltar de 5 minutos em segundo plano fecha a ficha', () => {
    renderGate()
    const visibility = vi.spyOn(document, 'visibilityState', 'get')

    const changeVisibility = (state) =>
      act(() => {
        visibility.mockReturnValue(state)
        document.dispatchEvent(new Event('visibilitychange'))
      })

    changeVisibility('hidden')
    vi.setSystemTime(Date.now() + 5 * 60_000)
    changeVisibility('visible')

    expect(screen.queryByLabelText('Resposta')).toBeNull()
    visibility.mockRestore()
  })

  it('"Abrir de novo" monta a ficha do zero', () => {
    renderGate()
    fireEvent.change(screen.getByLabelText('Resposta'), { target: { value: 'segredo' } })
    minutes(10.1)

    fireEvent.click(screen.getByRole('button', { name: 'Abrir de novo' }))

    expect(screen.getByLabelText('Resposta').value).toBe('')
  })
})
