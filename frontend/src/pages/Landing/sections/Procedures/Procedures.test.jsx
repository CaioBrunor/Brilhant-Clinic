// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { proceduresCopy } from '../../../../content/landing.js'
import { Procedures } from './Procedures.jsx'
import { rememberProcedure } from './procedureMemory.js'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
})

afterEach(() => {
  cleanup()
  delete Element.prototype.scrollIntoView
  vi.useRealTimers()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

// A seção usa o roteador (link do card, segundo clique e histórico): a página do procedimento é só
// um marcador. `entry` é a primeira entrada do histórico (com `state`, como a do link de voltar).
function renderProcedures(entry = '/') {
  const router = createMemoryRouter(
    [
      { path: '/', element: <Procedures /> },
      { path: '/procedimentos/:slug', element: <p>Página do procedimento</p> },
    ],
    { initialEntries: [entry] },
  )

  return { router, ...render(<RouterProvider router={router} />) }
}

// Voltar para a entrada anterior do histórico, como o botão voltar do navegador.
const goBack = (router) => act(() => router.navigate(-1))

const goesTo = (router, pathname) => waitFor(() => expect(router.state.location.pathname).toBe(pathname))

// Só a entrada do mouse num item, na posição (x, y) da tela.
const enter = (tab, x = 10, y = 10) =>
  fireEvent.pointerEnter(tab, { pointerType: 'mouse', clientX: x, clientY: y })

// O mouse chega ao item e se mexe um pouco sobre ele: a entrada, mais um movimento de verdade.
const hover = (tab, x = 10, y = 10) => {
  enter(tab, x, y)
  fireEvent.pointerMove(tab, { pointerType: 'mouse', clientX: x + 1, clientY: y })
}

const allTabs = () => screen.getAllByRole('tab')
const descriptionOf = (element) =>
  document.getElementById(element.getAttribute('aria-describedby')).textContent
const selectedTab = () => allTabs().find((tab) => tab.getAttribute('aria-selected') === 'true')

// Passa o tempo em quadros de 50 ms, como o navegador faria.
function elapse(seconds) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000)
  })
}

describe('Procedures: abas', () => {
  it('separa as duas categorias em listas de abas com nome', () => {
    renderProcedures()

    const dentistry = screen.getByRole('tablist', { name: 'Odontologia' })
    const harmonization = screen.getByRole('tablist', { name: 'Harmonização facial' })

    // Periodontia saiu em 2026-11-18: a profissional não realiza.
    expect(within(dentistry).getAllByRole('tab')).toHaveLength(4)
    expect(within(harmonization).getAllByRole('tab')).toHaveLength(4)
  })

  it('começa com o primeiro procedimento selecionado e no painel', () => {
    renderProcedures()

    const tab = selectedTab()
    const panel = screen.getByRole('tabpanel')

    expect(tab.textContent).toContain('Design de sorriso')
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id)
    expect(within(panel).getByRole('heading', { name: 'Design de sorriso' })).toBeTruthy()
  })

  it('só o item selecionado entra na ordem de tabulação', () => {
    renderProcedures()

    const focusable = allTabs().filter((tab) => tab.tabIndex === 0)

    expect(focusable).toEqual([selectedTab()])
  })

  it('clicar num item o seleciona e mostra o painel dele', () => {
    renderProcedures()

    fireEvent.click(screen.getByRole('tab', { name: 'Rinomodelação' }))

    expect(selectedTab().textContent).toContain('Rinomodelação')
    const panel = screen.getByRole('tabpanel')
    expect(within(panel).getByRole('heading', { name: 'Rinomodelação' })).toBeTruthy()
    expect(within(panel).getByText('Harmonização facial')).toBeTruthy()
  })

  it('mostra o complemento do nome no painel e no nome da aba', () => {
    renderProcedures()

    fireEvent.click(screen.getByRole('tab', { name: 'Botox (toxina botulínica)' }))

    expect(within(screen.getByRole('tabpanel')).getByText('(toxina botulínica)')).toBeTruthy()
  })

  it('passar o mouse num item o seleciona', () => {
    renderProcedures()

    hover(screen.getByRole('tab', { name: 'Clareamento dental' }))

    expect(selectedTab().textContent).toContain('Clareamento dental')
  })

  it('depois de a página rolar sob o mouse parado, mexer o mouse no item o seleciona', () => {
    renderProcedures()
    const bigode = screen.getByRole('tab', { name: 'Tratamento do bigode chinês' })

    // O ponteiro termina em (101, 200).
    hover(screen.getByRole('tab', { name: 'Facetas' }), 100, 200)
    // A rolagem traz outro item para baixo do ponteiro parado: a entrada é ignorada.
    enter(bigode, 101, 200)
    expect(selectedTab().textContent).toContain('Facetas')

    // A pessoa mexe o mouse sem sair do item.
    fireEvent.pointerMove(bigode, { pointerType: 'mouse', clientX: 104, clientY: 201 })

    expect(selectedTab().textContent).toContain('bigode chinês')
  })

  it('a entrada sem posição anterior conhecida não troca o item: o mouse pode estar parado', () => {
    renderProcedures()

    enter(screen.getByRole('tab', { name: 'Clareamento dental' }), 100, 200)

    expect(selectedTab().textContent).toContain('Design de sorriso')
  })

  it('o primeiro movimento sobre o item, depois da entrada, o seleciona', () => {
    renderProcedures()
    const tab = screen.getByRole('tab', { name: 'Clareamento dental' })

    enter(tab, 100, 200)
    // Um evento de movimento na mesma posição da entrada não é movimento.
    fireEvent.pointerMove(tab, { pointerType: 'mouse', clientX: 100, clientY: 200 })
    expect(selectedTab().textContent).toContain('Design de sorriso')

    fireEvent.pointerMove(tab, { pointerType: 'mouse', clientX: 103, clientY: 200 })

    expect(selectedTab().textContent).toContain('Clareamento dental')
  })

  it('a entrada do mouse com movimento real continua selecionando', () => {
    renderProcedures()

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
    renderProcedures()

    fireEvent.click(screen.getByRole('tab', { name: 'Botox (toxina botulínica)' }))

    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('as setas movem o foco e a seleção, e Home e End vão aos extremos', () => {
    renderProcedures()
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
    renderProcedures()

    expect(screen.queryByRole('link', { name: /Agendar Consulta/ })).toBeNull()
  })

  it('mantém visível o aviso de avaliação individual', () => {
    renderProcedures()

    expect(screen.getByText(/definida em avaliação individual com o profissional/)).toBeTruthy()
  })

  it('não anuncia a troca automática em região dinâmica', () => {
    const { container } = renderProcedures()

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
    renderProcedures()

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
    renderProcedures()

    fireEvent.click(itemButton('Rinomodelação'))

    const rino = itemButton('Rinomodelação')
    expect(rino.getAttribute('aria-expanded')).toBe('true')
    expect(itemButton('Design de sorriso').getAttribute('aria-expanded')).toBe('false')
    expect(document.querySelectorAll('#procedimento-painel')).toHaveLength(1)
    expect(openPanel().tagName).toBe('SECTION')
    expect(rino.closest('li').contains(openPanel())).toBe(true)
    expect(within(openPanel()).getByText('Harmonização facial')).toBeTruthy()
  })

  it('o item aberto continua aberto e já não se declara desabilitado: tocar nele faz algo', () => {
    stubSingleColumn()
    renderProcedures()
    const first = itemButton('Design de sorriso')

    expect(first.getAttribute('aria-disabled')).toBeNull()
    expect(first.getAttribute('aria-expanded')).toBe('true')
    expect(openPanel()).toBeTruthy()
  })

  it('ao abrir um item, traz o card à vista', () => {
    stubSingleColumn()
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    renderProcedures()

    fireEvent.click(itemButton('Botox (toxina botulínica)'))

    expect(scrollIntoView).toHaveBeenCalledTimes(1)
    expect(scrollIntoView.mock.instances[0]).toBe(
      itemButton('Botox (toxina botulínica)').closest('li'),
    )
  })

  it('não troca sozinho: o card pularia de lugar sob o dedo', () => {
    stubSingleColumn()
    renderProcedures()

    elapse(30)

    expect(itemButton('Design de sorriso').getAttribute('aria-expanded')).toBe('true')
  })

  it('o nome no card não repete o título do item', () => {
    stubSingleColumn()
    renderProcedures()

    expect(within(openPanel()).queryByRole('heading')).toBeNull()
  })
})

describe('Procedures: sinais de que a lista é clicável', () => {
  it('cada item leva um círculo com ícone, escondido dos leitores de tela', () => {
    renderProcedures()

    const cues = document.querySelectorAll('.procedures__tab .procedures__cue')

    expect(cues).toHaveLength(8)
    for (const cue of cues) {
      expect(cue.getAttribute('aria-hidden')).toBe('true')
      expect(cue.querySelector('.procedures__cue-plus')).toBeTruthy()
      expect(cue.querySelector('.procedures__cue-arrow')).toBeTruthy()
    }
  })

  it('a frase de instrução traz as duas versões, uma para o toque e outra para o mouse', () => {
    renderProcedures()

    const hint = document.querySelector('.procedures__hint')

    expect(hint.querySelector('.procedures__hint-touch').textContent).toBe(proceduresCopy.hint.touch)
    expect(hint.querySelector('.procedures__hint-mouse').textContent).toBe(proceduresCopy.hint.mouse)
    expect(hint.compareDocumentPosition(document.querySelector('.procedures__lists'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it('só o item selecionado é descrito, para leitores de tela, com "ative de novo para abrir a página"', () => {
    renderProcedures()

    const described = allTabs().filter((tab) => tab.hasAttribute('aria-describedby'))

    expect(described).toEqual([selectedTab()])
    expect(descriptionOf(described[0])).toBe(proceduresCopy.openPageHint)
  })

  it('o nome do item e o do painel não levam a frase: ela só descreve', () => {
    renderProcedures()

    expect(selectedTab().textContent).not.toContain(proceduresCopy.openPageHint)
    expect(screen.getByRole('tab', { name: 'Design de sorriso' })).toBeTruthy()
    expect(screen.getByRole('tabpanel', { name: 'Design de sorriso' })).toBeTruthy()
  })

  it('a descrição acompanha o item escolhido', () => {
    renderProcedures()

    fireEvent.click(screen.getByRole('tab', { name: 'Rinomodelação' }))

    const described = allTabs().filter((tab) => tab.hasAttribute('aria-describedby'))
    expect(described).toEqual([selectedTab()])
    expect(selectedTab().textContent).toContain('Rinomodelação')
  })

  it('a frase fica fora da tela e da leitura solta (hidden): só entra como descrição', () => {
    renderProcedures()

    const hint = document.getElementById(selectedTab().getAttribute('aria-describedby'))

    expect(hint.hasAttribute('hidden')).toBe(true)
  })
})

describe('Procedures: abrir a página do procedimento (abas)', () => {
  it('clicar no item que já está selecionado abre a página dele', async () => {
    const { router } = renderProcedures()

    fireEvent.click(selectedTab())

    await goesTo(router, '/procedimentos/design-de-sorriso')
  })

  it('o primeiro clique num item só o seleciona, sem sair da lista', () => {
    const { router } = renderProcedures()

    fireEvent.click(screen.getByRole('tab', { name: 'Rinomodelação' }))

    expect(selectedTab().textContent).toContain('Rinomodelação')
    expect(router.state.location.pathname).toBe('/')
  })

  it('com o mouse, passar por cima seleciona e o clique abre a página', async () => {
    const { router } = renderProcedures()
    const tab = screen.getByRole('tab', { name: 'Clareamento dental' })

    hover(tab)
    fireEvent.click(tab, { detail: 1 })

    await goesTo(router, '/procedimentos/clareamento-dental')
  })

  it('no toque, o foco chega antes do clique, mas o primeiro toque só seleciona e o segundo abre', async () => {
    const { router } = renderProcedures()
    const tab = screen.getByRole('tab', { name: 'Facetas em resina' })

    // Primeiro toque: pressionar, o foco seleciona o item e só depois vem o clique.
    fireEvent.pointerDown(tab, { pointerType: 'touch' })
    fireEvent.focus(tab)
    fireEvent.click(tab, { detail: 1 })

    expect(selectedTab().textContent).toContain('Facetas em resina')
    expect(router.state.location.pathname).toBe('/')

    // Segundo toque, já no item selecionado.
    const selected = selectedTab()
    fireEvent.pointerDown(selected, { pointerType: 'touch' })
    fireEvent.click(selected, { detail: 1 })

    await goesTo(router, '/procedimentos/facetas-em-resina')
  })

  it('Enter no item selecionado abre a página, e as setas só movem o foco', async () => {
    const { router } = renderProcedures()
    const first = selectedTab()
    first.focus()

    fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(selectedTab().textContent).toContain('Facetas')
    expect(router.state.location.pathname).toBe('/')

    // Enter, num botão, vira um clique sem ponteiro (detail 0).
    fireEvent.click(selectedTab())

    await goesTo(router, '/procedimentos/facetas')
  })

  it('o card tem o link para a página do procedimento mostrado', () => {
    renderProcedures()

    const link = () =>
      within(screen.getByRole('tabpanel')).getByRole('link', { name: proceduresCopy.detailsLink })

    expect(link().getAttribute('href')).toBe('/procedimentos/design-de-sorriso')

    fireEvent.click(screen.getByRole('tab', { name: 'Rinomodelação' }))

    expect(link().getAttribute('href')).toBe('/procedimentos/rinomodelacao')
  })

  it('o link do card guarda o item de onde a pessoa saiu', async () => {
    const { router } = renderProcedures()

    fireEvent.click(screen.getByRole('tab', { name: 'Rinomodelação' }))
    fireEvent.click(
      within(screen.getByRole('tabpanel')).getByRole('link', { name: proceduresCopy.detailsLink }),
    )

    await goesTo(router, '/procedimentos/rinomodelacao')
    await goBack(router)

    expect(selectedTab().textContent).toContain('Rinomodelação')
  })
})

describe('Procedures: abrir a página do procedimento (acordeão)', () => {
  it('tocar no item já aberto abre a página dele', async () => {
    stubSingleColumn()
    const { router } = renderProcedures()

    fireEvent.click(itemButton('Design de sorriso'))

    await goesTo(router, '/procedimentos/design-de-sorriso')
  })

  it('o primeiro toque num item fechado só o abre', () => {
    stubSingleColumn()
    const { router } = renderProcedures()

    fireEvent.click(itemButton('Botox (toxina botulínica)'))

    expect(itemButton('Botox (toxina botulínica)').getAttribute('aria-expanded')).toBe('true')
    expect(router.state.location.pathname).toBe('/')
  })

  it('o segundo toque, agora no item aberto, abre a página dele', async () => {
    stubSingleColumn()
    const { router } = renderProcedures()

    fireEvent.click(itemButton('Botox (toxina botulínica)'))
    fireEvent.click(itemButton('Botox (toxina botulínica)'))

    await goesTo(router, '/procedimentos/botox')
  })

  it('o card aberto tem o link para a página, dentro do item, depois do botão', async () => {
    stubSingleColumn()
    const { router } = renderProcedures()

    const link = within(openPanel()).getByRole('link', { name: proceduresCopy.detailsLink })
    expect(link.getAttribute('href')).toBe('/procedimentos/design-de-sorriso')
    expect(itemButton('Design de sorriso').closest('li').contains(link)).toBe(true)

    fireEvent.click(link)

    await goesTo(router, '/procedimentos/design-de-sorriso')
  })

  it('só o item aberto é descrito com "ative de novo para abrir a página", e o nome da região não', () => {
    stubSingleColumn()
    renderProcedures()

    const described = screen
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-describedby'))

    expect(described).toEqual([itemButton('Design de sorriso')])
    expect(described[0].getAttribute('aria-expanded')).toBe('true')
    expect(descriptionOf(described[0])).toBe(proceduresCopy.openPageHint)
    expect(screen.getByRole('region', { name: 'Design de sorriso' })).toBe(openPanel())
  })
})

describe('Procedures: voltar da página do procedimento', () => {
  // Escolhe o item e clica de novo nele: a página do procedimento abre.
  async function openPageOf(router, name, pathname) {
    fireEvent.click(screen.getByRole('tab', { name }))
    fireEvent.click(selectedTab())
    await goesTo(router, pathname)
  }

  it('o voltar do navegador reabre o procedimento de onde a pessoa saiu, e a troca automática fica parada', async () => {
    const { router } = renderProcedures()
    await openPageOf(router, 'Rinomodelação', '/procedimentos/rinomodelacao')

    await goBack(router)

    expect(selectedTab().textContent).toContain('Rinomodelação')
    expect(
      within(screen.getByRole('tabpanel')).getByRole('heading', { name: 'Rinomodelação' }),
    ).toBeTruthy()

    elapse(30)

    expect(selectedTab().textContent).toContain('Rinomodelação')
  })

  it('voltar, avançar e voltar de novo reabre o mesmo item', async () => {
    const { router } = renderProcedures()
    await openPageOf(router, 'Botox (toxina botulínica)', '/procedimentos/botox')

    await goBack(router)
    expect(selectedTab().textContent).toContain('Botox')

    await act(() => router.navigate(1))
    await goesTo(router, '/procedimentos/botox')
    await goBack(router)

    expect(router.state.location.pathname).toBe('/')
    expect(selectedTab().textContent).toContain('Botox')
  })

  it('uma entrada nova do histórico (o logo, um link do menu) começa pelo primeiro item', async () => {
    const { router } = renderProcedures()
    await openPageOf(router, 'Rinomodelação', '/procedimentos/rinomodelacao')

    await act(() => router.navigate('/'))

    expect(router.state.location.pathname).toBe('/')
    expect(selectedTab().textContent).toContain('Design de sorriso')
  })

  it('a entrada nova também recomeça com a troca automática ligada', async () => {
    const { router } = renderProcedures()
    await openPageOf(router, 'Rinomodelação', '/procedimentos/rinomodelacao')
    await act(() => router.navigate('/'))

    elapse(6)

    expect(selectedTab().textContent).toContain('Facetas')
  })

  it('o link "Voltar aos procedimentos" traz o procedimento no estado e a lista reabre nele', () => {
    renderProcedures({ pathname: '/', hash: '#procedimentos', state: { procedure: 'botox' } })

    expect(selectedTab().textContent).toContain('Botox')

    elapse(30)

    expect(selectedTab().textContent).toContain('Botox')
  })

  it('o que a entrada guardou ao sair vale mais que o estado antigo do link', async () => {
    const { router } = renderProcedures({
      pathname: '/',
      hash: '#procedimentos',
      state: { procedure: 'botox' },
    })
    await openPageOf(router, 'Rinomodelação', '/procedimentos/rinomodelacao')

    await goBack(router)

    expect(selectedTab().textContent).toContain('Rinomodelação')
  })

  it('no acordeão, abre o item do estado do link', () => {
    stubSingleColumn()
    renderProcedures({
      pathname: '/',
      hash: '#procedimentos',
      state: { procedure: 'bioestimulador-de-colageno' },
    })

    expect(itemButton('Bioestimulador de colágeno').getAttribute('aria-expanded')).toBe('true')
    expect(itemButton('Design de sorriso').getAttribute('aria-expanded')).toBe('false')
  })

  it('no acordeão, o voltar do navegador reabre o item de onde a pessoa saiu', async () => {
    stubSingleColumn()
    const { router } = renderProcedures()

    fireEvent.click(itemButton('Botox (toxina botulínica)'))
    fireEvent.click(itemButton('Botox (toxina botulínica)'))
    await goesTo(router, '/procedimentos/botox')
    await goBack(router)

    expect(itemButton('Botox (toxina botulínica)').getAttribute('aria-expanded')).toBe('true')
  })

  it.each([
    ['um procedimento que não existe', { procedure: 'nao-existe' }],
    ['um estado sem procedimento', {}],
    ['nenhum estado', null],
  ])('com %s no estado, começa pelo primeiro, com a troca automática', (_name, state) => {
    renderProcedures({ pathname: '/', state })

    expect(selectedTab().textContent).toContain('Design de sorriso')

    elapse(6)

    expect(selectedTab().textContent).toContain('Facetas')
  })

  it('ignora um índice guardado que não existe e começa pelo primeiro', () => {
    rememberProcedure('default', 99)
    renderProcedures()

    expect(selectedTab().textContent).toContain('Design de sorriso')
  })

  it('o mouse parado sobre a lista recém-montada não troca o item restaurado', () => {
    renderProcedures({ pathname: '/', state: { procedure: 'rinomodelacao' } })
    const other = screen.getByRole('tab', { name: 'Facetas' })

    // A rolagem restaurada põe o item sob o ponteiro parado: a entrada não é movimento.
    enter(other, 100, 200)
    expect(selectedTab().textContent).toContain('Rinomodelação')

    // O primeiro movimento de verdade, sim.
    fireEvent.pointerMove(other, { pointerType: 'mouse', clientX: 104, clientY: 201 })

    expect(selectedTab().textContent).toContain('Facetas')
  })
})

describe('Procedures: troca automática', () => {
  it('passa ao próximo procedimento no fim do ciclo, durante a pausa', () => {
    renderProcedures()

    expect(selectedTab().textContent).toContain('Design de sorriso')

    // A pausa começa em 5,3 s.
    elapse(6)

    expect(selectedTab().textContent).toContain('Facetas')
  })

  it('segue trocando enquanto o usuário não interage', () => {
    renderProcedures()

    elapse(13)

    expect(selectedTab().textContent).toContain('Facetas em resina')
  })

  it('para de trocar depois que o usuário escolhe um item', () => {
    renderProcedures()

    hover(screen.getByRole('tab', { name: 'Clareamento dental' }))
    elapse(30)

    expect(selectedTab().textContent).toContain('Clareamento dental')
  })

  it('escolher o item que já está na tela também encerra a troca automática', () => {
    renderProcedures()

    hover(selectedTab())
    elapse(30)

    expect(selectedTab().textContent).toContain('Design de sorriso')
  })

  it('o laço completo continua na troca automática: a imagem some na pausa', () => {
    const { container } = renderProcedures()

    elapse(5.6)

    for (const rect of container.querySelectorAll('clipPath rect')) {
      expect(rect.getAttribute('transform')).toContain('scale(0)')
    }
  })

  it('depois da escolha do usuário, a imagem fica inteira e parada', () => {
    const { container } = renderProcedures()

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
    renderProcedures()

    elapse(30)

    expect(selectedTab().textContent).toContain('Design de sorriso')
  })
})
