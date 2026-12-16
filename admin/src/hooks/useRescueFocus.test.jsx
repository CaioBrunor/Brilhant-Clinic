// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useRescueFocus } from './useRescueFocus.js'

afterEach(cleanup)

// Uma tela mínima: o título da página (como o PageHeading) e um botão que o teste pode focar.
function Screen({ settled = true, onReady }) {
  const rescue = useRescueFocus(settled)
  onReady(rescue)

  return (
    <>
      <h1 id="titulo" tabIndex={-1}>
        Pedidos
      </h1>
      <button type="button">Reposto</button>
      <button type="button" disabled>
        Acabou
      </button>
    </>
  )
}

function setup(props = {}) {
  const handle = {}
  const onReady = (rescue) => {
    handle.rescue = rescue
  }
  const view = render(<Screen {...props} onReady={onReady} />)

  return { handle, rerender: (next) => view.rerender(<Screen {...next} onReady={onReady} />) }
}

describe('useRescueFocus', () => {
  it('sem ação da pessoa, não mexe no foco (recargas sozinhas não roubam o foco)', () => {
    setup()

    expect(document.activeElement).toBe(document.body)
  })

  it('depois da ação, com o foco perdido no <body>, leva o foco ao título da página', () => {
    const { handle } = setup()

    act(() => handle.rescue())

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pedidos' }))
  })

  it('o botão de preferência, se continua na tela e habilitado, recebe o foco', () => {
    const { handle } = setup()

    act(() => handle.rescue(screen.getByRole('button', { name: 'Reposto' })))

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reposto' }))
  })

  it('o botão de preferência desabilitado não serve: o foco vai ao título', () => {
    const { handle } = setup()

    act(() => handle.rescue(screen.getByRole('button', { name: 'Acabou' })))

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pedidos' }))
  })

  it('o botão de preferência que saiu do documento não serve: o foco vai ao título', () => {
    const { handle } = setup()
    const gone = document.createElement('button')

    act(() => handle.rescue(gone))

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pedidos' }))
  })

  it('a pessoa agiu sem o foco num controle (preferência é o <body>): não há foco a resgatar', () => {
    const { handle } = setup()

    act(() => handle.rescue(document.body))

    expect(document.activeElement).toBe(document.body)
  })

  it('o foco que já está num controle utilizável fica onde está', () => {
    const { handle } = setup()
    screen.getByRole('button', { name: 'Reposto' }).focus()

    act(() => handle.rescue())

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reposto' }))
  })

  it('foco num botão que ficou desabilitado conta como perdido', () => {
    const { handle } = setup()
    const disabled = screen.getByRole('button', { name: 'Acabou' })
    // O jsdom deixa focar um botão desabilitado ao trocar o atributo depois; imita o Chrome logo após desabilitar.
    disabled.disabled = false
    disabled.focus()
    disabled.disabled = true

    act(() => handle.rescue())

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pedidos' }))
  })

  it('espera a lista terminar de recarregar (settled) para decidir o foco', () => {
    const { handle, rerender } = setup({ settled: false })

    act(() => handle.rescue())
    expect(document.activeElement).toBe(document.body)

    rerender({ settled: true })

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Pedidos' }))
  })

  it('cada ação é tratada uma vez: o foco que a pessoa mover depois não é tomado de volta', () => {
    const { handle, rerender } = setup()
    act(() => handle.rescue())
    screen.getByRole('button', { name: 'Reposto' }).focus()

    rerender({ settled: false })
    rerender({ settled: true })

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reposto' }))
  })
})
