// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { BeforeAfter } from './BeforeAfter.jsx'

beforeAll(() => {
  // O jsdom não implementa a captura de ponteiro usada durante o arraste.
  Element.prototype.setPointerCapture = vi.fn()
})

afterEach(cleanup)

function renderComparison() {
  const { container } = render(
    <BeforeAfter before={<img src="antes.png" alt="" />} after={<img src="depois.png" alt="" />} />,
  )
  const frame = container.querySelector('.before-after')

  // O jsdom não calcula layout: a moldura ocupa de x = 100 a x = 300.
  frame.getBoundingClientRect = () => ({ left: 100, width: 200 })

  return { frame, slider: screen.getByRole('slider', { name: 'Divisor entre antes e depois' }) }
}

const mousePointer = { pointerId: 1, pointerType: 'mouse', button: 0 }

describe('BeforeAfter', () => {
  it('começa com o divisor no centro da imagem', () => {
    const { frame, slider } = renderComparison()

    expect(slider.value).toBe('50')
    expect(frame.style.getPropertyValue('--before-after-position')).toBe('50%')
  })

  it('identifica cada lado da comparação', () => {
    renderComparison()

    expect(screen.getByText('Antes')).toBeTruthy()
    expect(screen.getByText('Depois')).toBeTruthy()
  })

  it('move o divisor com as setas do teclado', () => {
    const { slider } = renderComparison()

    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(slider.value).toBe('52')

    fireEvent.keyDown(slider, { key: 'ArrowLeft', shiftKey: true })
    expect(slider.value).toBe('42')
  })

  it('vai aos extremos com Home e End', () => {
    const { slider } = renderComparison()

    fireEvent.keyDown(slider, { key: 'Home' })
    expect(slider.value).toBe('0')

    fireEvent.keyDown(slider, { key: 'End' })
    expect(slider.value).toBe('100')
  })

  it('descreve a posição para leitores de tela', () => {
    const { slider } = renderComparison()

    fireEvent.keyDown(slider, { key: 'End' })

    expect(slider.getAttribute('aria-valuetext')).toBe('100% da imagem mostra o antes')
  })

  it('aceita o ajuste feito pelo slider nativo', () => {
    const { frame, slider } = renderComparison()

    fireEvent.change(slider, { target: { value: '70' } })

    expect(slider.value).toBe('70')
    expect(frame.style.getPropertyValue('--before-after-position')).toBe('70%')
  })

  it('acompanha o ponteiro durante o arraste e para ao soltar', () => {
    const { frame, slider } = renderComparison()

    fireEvent.pointerDown(frame, { ...mousePointer, clientX: 150 })
    expect(slider.value).toBe('25')

    fireEvent.pointerMove(frame, { ...mousePointer, clientX: 260 })
    expect(slider.value).toBe('80')

    fireEvent.pointerUp(frame, mousePointer)
    fireEvent.pointerMove(frame, { ...mousePointer, clientX: 120 })
    expect(slider.value).toBe('80')
  })

  it('leva o foco para o slider ao arrastar', () => {
    const { frame, slider } = renderComparison()

    fireEvent.pointerDown(frame, { ...mousePointer, clientX: 150 })

    expect(document.activeElement).toBe(slider)
  })

  it('ignora o botão secundário do mouse', () => {
    const { frame, slider } = renderComparison()

    fireEvent.pointerDown(frame, { ...mousePointer, button: 2, clientX: 150 })

    expect(slider.value).toBe('50')
  })
})
