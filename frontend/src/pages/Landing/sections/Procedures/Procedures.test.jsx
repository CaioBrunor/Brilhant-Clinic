// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Procedures } from './Procedures.jsx'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
})

afterEach(() => {
  cleanup()
  delete Element.prototype.scrollIntoView
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Entrada do mouse num item, na posição (x, y) da tela.
const hover = (tab, x = 10, y = 10) =>
  fireEvent.pointerEnter(tab, { pointerType: 'mouse', clientX: x, clientY: y })

const allTabs = () => screen.getAllByRole('tab')
const selectedTab = () => allTabs().find((tab) => tab.getAttribute('aria-selected') === 'true')

// Passa o tempo em quadros de 50 ms, como o navegador faria.
function elapse(seconds) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000)
  })
}

describe('Procedures: abas', () => {
  it('separa as duas categorias em listas de abas com nome', () => {
    render(<Procedures />)

    const dentistry = screen.getByRole('tablist', { name: 'Odontologia' })
    const harmonization = screen.getByRole('tablist', { name: 'Harmonização facial' })

    // Periodontia saiu em 2026-11-18: a profissional não realiza.
    expect(within(dentistry).getAllByRole('tab')).toHaveLength(4)
    expect(within(harmonization).getAllByRole('tab')).toHaveLength(4)
  })

  it('começa com o primeiro procedimento selecionado e no painel', () => {
    render(<Procedures />)

    const tab = selectedTab()
    const panel = screen.getByRole('tabpanel')

    expect(tab.textContent).toContain('Design de sorriso')
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id)
    expect(within(panel).getByRole('heading', { name: 'Design de sorriso' })).toBeTruthy()
  })

  it('só o item selecionado entra na ordem de tabulação', () => {
    render(<Procedures />)

    const focusable = allTabs().filter((tab) => tab.tabIndex === 0)

    expect(focusable).toEqual([selectedTab()])
  })

  it('clicar num item o seleciona e mostra o painel dele', () => {
    render(<Procedures />)

    fireEvent.click(screen.getByRole('tab', { name: 'Rinomodelação' }))

    expect(selectedTab().textContent).toContain('Rinomodelação')
    const panel = screen.getByRole('tabpanel')
    expect(within(panel).getByRole('heading', { name: 'Rinomodelação' })).toBeTruthy()
    expect(within(panel).getByText('Harmonização facial')).toBeTruthy()
  })

  it('mostra o complemento do nome no painel e no nome da aba', () => {
    render(<Procedures />)

    fireEvent.click(screen.getByRole('tab', { name: 'Botox (toxina botulínica)' }))

    expect(within(screen.getByRole('tabpanel')).getByText('(toxina botulínica)')).toBeTruthy()
  })

  it('passar o mouse num item o seleciona', () => {
    render(<Procedures />)

    hover(screen.getByRole('tab', { name: 'Clareamento dental' }))

    expect(selectedTab().textContent).toContain('Clareamento dental')
  })

  it('depois de a página rolar sob o mouse parado, mexer o mouse no item o seleciona', () => {
    render(<Procedures />)
    const bigode = screen.getByRole('tab', { name: 'Tratamento do bigode chinês' })

    hover(screen.getByRole('tab', { name: 'Facetas' }), 100, 200)
    // A rolagem traz outro item para baixo do ponteiro parado: a entrada é ignorada.
    hover(bigode, 100, 200)
    expect(selectedTab().textContent).toContain('Facetas')

    // A pessoa mexe o mouse sem sair do item.
    fireEvent.pointerMove(bigode, { pointerType: 'mouse', clientX: 104, clientY: 201 })

    expect(selectedTab().textContent).toContain('bigode chinês')
  })

  it('a entrada do mouse com movimento real continua selecionando', () => {
    render(<Procedures />)

    hover(screen.getByRole('tab', { name: 'Facetas' }), 100, 200)
    hover(screen.getByRole('tab', { name: 'Clareamento dental' }), 100, 260)

    expect(selectedTab().textContent).toContain('Clareamento dental')
  })

  it('lado a lado, o clique não rola a página', () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    vi.stubGlobal('matchMedia', (query) => ({
      matches: query === '(min-width: 64rem)',
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    render(<Procedures />)

    fireEvent.click(screen.getByRole('tab', { name: 'Botox (toxina botulínica)' }))

    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('as setas movem o foco e a seleção, e Home e End vão aos extremos', () => {
    render(<Procedures />)
    const first = selectedTab()
    first.focus()

    fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(selectedTab().textContent).toContain('Facetas')
    expect(document.activeElement).toBe(selectedTab())

    fireEvent.keyDown(document.activeElement, { key: 'End' })
    expect(selectedTab().textContent).toContain('Tratamento do bigode chinês')

    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' })
    expect(selectedTab().textContent).toContain('Design de sorriso')

    fireEvent.keyDown(document.activeElement, { key: 'ArrowUp' })
    expect(selectedTab().textContent).toContain('Tratamento do bigode chinês')

    fireEvent.keyDown(document.activeElement, { key: 'Home' })
    expect(selectedTab().textContent).toContain('Design de sorriso')
  })

  it('não oferece agendamento dentro da seção', () => {
    render(<Procedures />)

    expect(screen.queryByRole('link', { name: /Agendar Consulta/ })).toBeNull()
  })

  it('mantém visível o aviso de avaliação individual', () => {
    render(<Procedures />)

    expect(screen.getByText(/definida em avaliação individual com o profissional/)).toBeTruthy()
  })

  it('não anuncia a troca automática em região dinâmica', () => {
    const { container } = render(<Procedures />)

    expect(container.querySelector('[aria-live]')).toBeNull()
  })
})

/** Tela estreita: coluna única (celular e tablet em pé). */
function stubSingleColumn() {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

const itemButton = (name) => screen.getByRole('button', { name })
// A seção também é uma região (aria-labelledby): o card é achado pelo id.
const openPanel = () => document.getElementById('procedimento-painel')

describe('Procedures: celular (acordeão)', () => {
  it('troca as abas por itens que abrem o card logo abaixo, entre os nomes', () => {
    stubSingleColumn()
    render(<Procedures />)

    expect(screen.queryByRole('tablist')).toBeNull()
    const first = itemButton('Design de sorriso')
    expect(first.getAttribute('aria-expanded')).toBe('true')
    expect(first.closest('h3')).toBeTruthy()

    // O card fica no mesmo item da lista, logo depois do título, e é nomeado por ele.
    const panel = openPanel()
    expect(first.closest('li').contains(panel)).toBe(true)
    expect(panel.getAttribute('aria-labelledby')).toBe(first.id)
    expect(within(panel).getByText('Odontologia')).toBeTruthy()
  })

  it('tocar em outro item abre o card embaixo dele e fecha o anterior', () => {
    stubSingleColumn()
    render(<Procedures />)

    fireEvent.click(itemButton('Rinomodelação'))

    const rino = itemButton('Rinomodelação')
    expect(rino.getAttribute('aria-expanded')).toBe('true')
    expect(itemButton('Design de sorriso').getAttribute('aria-expanded')).toBe('false')
    expect(document.querySelectorAll('#procedimento-painel')).toHaveLength(1)
    expect(openPanel().tagName).toBe('SECTION')
    expect(rino.closest('li').contains(openPanel())).toBe(true)
    expect(within(openPanel()).getByText('Harmonização facial')).toBeTruthy()
  })

  it('o item aberto não fecha', () => {
    stubSingleColumn()
    render(<Procedures />)
    const first = itemButton('Design de sorriso')

    expect(first.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(first)

    expect(first.getAttribute('aria-expanded')).toBe('true')
    expect(openPanel()).toBeTruthy()
  })

  it('ao abrir um item, traz o card à vista', () => {
    stubSingleColumn()
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    render(<Procedures />)

    fireEvent.click(itemButton('Botox (toxina botulínica)'))

    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(scrollIntoView.mock.instances[0]).toBe(
      itemButton('Botox (toxina botulínica)').closest('li'),
    )
  })

  it('não troca sozinho: o card pularia de lugar sob o dedo', () => {
    stubSingleColumn()
    render(<Procedures />)

    elapse(30)

    expect(itemButton('Design de sorriso').getAttribute('aria-expanded')).toBe('true')
  })

  it('o nome no card não repete o título do item', () => {
    stubSingleColumn()
    render(<Procedures />)

    expect(within(openPanel()).queryByRole('heading')).toBeNull()
  })
})

describe('Procedures: troca automática', () => {
  it('passa ao próximo procedimento no fim do ciclo, durante a pausa', () => {
    render(<Procedures />)

    expect(selectedTab().textContent).toContain('Design de sorriso')

    // A pausa começa em 5,3 s.
    elapse(6)

    expect(selectedTab().textContent).toContain('Facetas')
  })

  it('segue trocando enquanto o usuário não interage', () => {
    render(<Procedures />)

    elapse(13)

    expect(selectedTab().textContent).toContain('Facetas em resina')
  })

  it('para de trocar depois que o usuário escolhe um item', () => {
    render(<Procedures />)

    hover(screen.getByRole('tab', { name: 'Clareamento dental' }))
    elapse(30)

    expect(selectedTab().textContent).toContain('Clareamento dental')
  })

  it('escolher o item que já está na tela também encerra a troca automática', () => {
    render(<Procedures />)

    hover(selectedTab())
    elapse(30)

    expect(selectedTab().textContent).toContain('Design de sorriso')
  })

  it('o laço completo continua na troca automática: a imagem some na pausa', () => {
    const { container } = render(<Procedures />)

    elapse(5.6)

    for (const rect of container.querySelectorAll('clipPath rect')) {
      expect(rect.getAttribute('transform')).toContain('scale(0)')
    }
  })

  it('depois da escolha do usuário, a imagem fica inteira e parada', () => {
    const { container } = render(<Procedures />)

    hover(screen.getByRole('tab', { name: 'Clareamento dental' }))
    elapse(12)

    const rects = [...container.querySelectorAll('clipPath rect')]
    expect(rects.length).toBeGreaterThan(0)
    for (const rect of rects) {
      expect(rect.getAttribute('transform')).toContain('scale(1)')
    }
    expect(vi.getTimerCount()).toBe(0)
  })

  it('não troca com movimento reduzido', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    render(<Procedures />)

    elapse(30)

    expect(selectedTab().textContent).toContain('Design de sorriso')
  })
})
