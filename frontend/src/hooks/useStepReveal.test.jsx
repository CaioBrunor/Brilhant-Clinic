// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useStepReveal } from './useStepReveal.js'

const HEADER_PX = 48

// Dois "passos" de mentira: o painel (.step) com o título dentro, como no StepPanel.
function makeStep(top) {
  const panel = document.createElement('section')
  panel.className = 'step'
  const title = document.createElement('h2')
  title.tabIndex = -1
  panel.append(title)
  document.body.append(panel)
  panel.getBoundingClientRect = () => ({ top })
  panel.scrollIntoView = vi.fn()
  title.focus = vi.fn()
  return { panel, title, ref: { current: title } }
}

function setup({ reduced = false, innerHeight = 800 } = {}) {
  window.matchMedia = vi.fn(() => ({ matches: reduced }))
  window.innerHeight = innerHeight
  document.documentElement.style.setProperty('--header-height', `${HEADER_PX}px`)
}

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  document.documentElement.style.removeProperty('--header-height')
})

beforeEach(() => setup())

describe('useStepReveal', () => {
  it('não faz nada ao montar', () => {
    const step = makeStep(900)
    renderHook(() => useStepReveal(2, { titleRefs: [step.ref], lastKeyRef: { current: null } }))

    expect(step.title.focus).not.toHaveBeenCalled()
    expect(step.panel.scrollIntoView).not.toHaveBeenCalled()
  })

  it('quando um passo é revelado: foco no título sem rolar e rolagem suave até o painel', () => {
    const step = makeStep(900)
    const refs = [step.ref]
    const lastKeyRef = { current: 'Enter' }
    const { rerender } = renderHook(({ count }) => useStepReveal(count, { titleRefs: refs, lastKeyRef }), {
      initialProps: { count: 1 },
    })

    rerender({ count: 2 })

    expect(step.title.focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(step.panel.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' })
  })

  it('com movimento reduzido, a rolagem é um salto', () => {
    setup({ reduced: true })
    const step = makeStep(900)
    const refs = [step.ref]
    const { rerender } = renderHook(
      ({ count }) => useStepReveal(count, { titleRefs: refs, lastKeyRef: { current: null } }),
      { initialProps: { count: 1 } },
    )

    rerender({ count: 2 })

    expect(step.panel.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' })
  })

  it('escolha com seta num grupo de rádios: o foco não sai do grupo, mas a rolagem acontece', () => {
    const step = makeStep(900)
    const refs = [step.ref]
    const lastKeyRef = { current: 'ArrowDown' }
    const { rerender } = renderHook(({ count }) => useStepReveal(count, { titleRefs: refs, lastKeyRef }), {
      initialProps: { count: 1 },
    })

    rerender({ count: 2 })

    expect(step.title.focus).not.toHaveBeenCalled()
    expect(step.panel.scrollIntoView).toHaveBeenCalled()
  })

  it('não rola se o painel já está na metade de cima da janela, abaixo do cabeçalho', () => {
    const step = makeStep(200)
    const refs = [step.ref]
    const { rerender } = renderHook(
      ({ count }) => useStepReveal(count, { titleRefs: refs, lastKeyRef: { current: null } }),
      { initialProps: { count: 1 } },
    )

    rerender({ count: 2 })

    expect(step.title.focus).toHaveBeenCalled()
    expect(step.panel.scrollIntoView).not.toHaveBeenCalled()
  })

  it('rola se o painel está sob o cabeçalho fixo', () => {
    const step = makeStep(HEADER_PX)
    const refs = [step.ref]
    const { rerender } = renderHook(
      ({ count }) => useStepReveal(count, { titleRefs: refs, lastKeyRef: { current: null } }),
      { initialProps: { count: 1 } },
    )

    rerender({ count: 2 })

    expect(step.panel.scrollIntoView).toHaveBeenCalled()
  })

  it('só reage quando o número de passos revelados sobe (descer ou ficar igual não faz nada)', () => {
    const second = makeStep(900)
    const third = makeStep(900)
    const refs = [second.ref, third.ref]
    const { rerender } = renderHook(
      ({ count }) => useStepReveal(count, { titleRefs: refs, lastKeyRef: { current: null } }),
      { initialProps: { count: 3 } },
    )

    rerender({ count: 3 })
    rerender({ count: 2 })

    for (const step of [second, third]) {
      expect(step.title.focus).not.toHaveBeenCalled()
      expect(step.panel.scrollIntoView).not.toHaveBeenCalled()
    }
  })

  it('o terceiro passo revelado leva o foco ao título do terceiro, não do segundo', () => {
    const second = makeStep(900)
    const third = makeStep(900)
    const refs = [second.ref, third.ref]
    const { rerender } = renderHook(
      ({ count }) => useStepReveal(count, { titleRefs: refs, lastKeyRef: { current: null } }),
      { initialProps: { count: 2 } },
    )

    rerender({ count: 3 })

    expect(third.title.focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(second.title.focus).not.toHaveBeenCalled()
  })
})
