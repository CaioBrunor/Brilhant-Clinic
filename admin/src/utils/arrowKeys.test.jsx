// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { useArrowNavigation } from '../hooks/useArrowNavigation.js'

afterEach(cleanup)

function Bar({ orientation }) {
  const ref = useRef(null)
  useArrowNavigation(ref, orientation)

  return (
    <ul ref={ref}>
      <li>
        <a href="/a">A</a>
      </li>
      <li>
        <a href="/b">B</a>
      </li>
      <li>
        <button type="button">C</button>
      </li>
    </ul>
  )
}

const renderBar = (orientation) => render(<Bar orientation={orientation} />)

const press = (name, key, options) => fireEvent.keyDown(screen.getByRole(name.role, { name: name.label }), { key, ...options })
const A = { role: 'link', label: 'A' }
const B = { role: 'link', label: 'B' }
const C = { role: 'button', label: 'C' }

describe('navegação por setas (moveFocusWithArrows + useArrowNavigation)', () => {
  it('na horizontal, a seta para a direita vai ao próximo e a da esquerda ao anterior', () => {
    renderBar('horizontal')
    screen.getByRole('link', { name: 'A' }).focus()

    press(A, 'ArrowRight')
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'B' }))

    press(B, 'ArrowLeft')
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'A' }))
  })

  it('na vertical, as setas para baixo e para cima fazem o mesmo, e as horizontais não fazem nada', () => {
    renderBar('vertical')
    screen.getByRole('link', { name: 'A' }).focus()

    press(A, 'ArrowRight')
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'A' }))

    press(A, 'ArrowDown')
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'B' }))

    press(B, 'ArrowUp')
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'A' }))
  })

  it('volta ao outro extremo nas pontas (módulo), incluindo o botão', () => {
    renderBar('horizontal')
    screen.getByRole('button', { name: 'C' }).focus()

    press(C, 'ArrowRight')
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'A' }))

    press(A, 'ArrowLeft')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'C' }))
  })

  it('Home vai ao primeiro e End ao último', () => {
    renderBar('horizontal')
    screen.getByRole('link', { name: 'B' }).focus()

    press(B, 'End')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'C' }))

    press(C, 'Home')
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'A' }))
  })

  it('trata a seta como foco, não como ativação: cancela o gesto padrão (a rolagem da página)', () => {
    renderBar('horizontal')
    screen.getByRole('link', { name: 'A' }).focus()

    const notPrevented = press(A, 'ArrowRight')

    expect(notPrevented).toBe(false)
  })

  it('ignora a seta com Ctrl, Alt ou Meta (atalhos do navegador)', () => {
    renderBar('horizontal')
    screen.getByRole('link', { name: 'A' }).focus()

    press(A, 'ArrowRight', { altKey: true })

    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'A' }))
  })
})
