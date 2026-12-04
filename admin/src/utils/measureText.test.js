import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// O módulo guarda o contexto do canvas: cada teste o carrega de novo.
async function loadMeasureText() {
  vi.resetModules()

  return import('./measureText.js')
}

beforeEach(() => {
  vi.stubGlobal('document', { createElement: vi.fn() })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('measureText', () => {
  it('sem canvas (jsdom, testes) estima pelo número de caracteres, sem criar canvas', async () => {
    const { measureText } = await loadMeasureText()

    expect(measureText('R$ 10 mil')).toBe(9 * 9)
    expect(measureText('0')).toBe(9)
    expect(document.createElement).not.toHaveBeenCalled()
  })

  it('canvas que não devolve contexto: lembra da falha e não recria o canvas a cada medida', async () => {
    vi.stubGlobal('CanvasRenderingContext2D', class {})
    const getContext = vi.fn(() => null)
    document.createElement.mockReturnValue({ getContext })
    const { measureText } = await loadMeasureText()

    expect(measureText('abc')).toBe(27)
    expect(measureText('abcd')).toBe(36)
    expect(measureText('a')).toBe(9)
    expect(document.createElement).toHaveBeenCalledTimes(1)
    expect(getContext).toHaveBeenCalledTimes(1)
  })

  it('com canvas mede na fonte do eixo (a do sistema, 11 px) com a folga dos algarismos tabulares', async () => {
    vi.stubGlobal('CanvasRenderingContext2D', class {})
    const context = { font: '', measureText: vi.fn(() => ({ width: 100 })) }
    document.createElement.mockReturnValue({ getContext: () => context })
    const { AXIS_FONT, measureText } = await loadMeasureText()

    expect(measureText('R$ 10 mil')).toBeCloseTo(112)
    expect(AXIS_FONT).toContain('11px')
    expect(AXIS_FONT).not.toMatch(/Montserrat|Bodoni/)
    expect(context.font).toBe(AXIS_FONT)
    expect(document.createElement).toHaveBeenCalledTimes(1)
  })
})
