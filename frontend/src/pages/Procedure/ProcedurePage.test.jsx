// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { procedurePageCopy, proceduresCopy } from '../../content/landing.js'
import { procedureDetails } from '../../content/procedureDetails.js'
import { routes } from '../../content/navigation.js'
import { findProcedure } from '../../content/procedures.js'
import { revealProps } from '../../utils/reveal.js'
import { ProcedurePage } from './ProcedurePage.jsx'

afterEach(cleanup)

function renderAt(path) {
  const router = createMemoryRouter(
    [
      { path: routes.procedurePattern, element: <ProcedurePage /> },
      { path: '*', element: <p>Fora da página do procedimento</p> },
    ],
    { initialEntries: [path] },
  )

  return { router, ...render(<RouterProvider router={router} />) }
}

describe('ProcedurePage: procedimento existente', () => {
  it('tem um só h1, com o nome do procedimento, e o rótulo da categoria', () => {
    renderAt(routes.procedure('facetas'))

    const headings = screen.getAllByRole('heading', { level: 1 })

    expect(headings).toHaveLength(1)
    expect(headings[0].textContent).toBe('Facetas')
    expect(screen.getByText(proceduresCopy.categoryLabels.odontologia)).toBeTruthy()
  })

  it('mostra o resumo do procedimento como o lead do cabeçalho, depois do título', () => {
    renderAt(routes.procedure('facetas'))

    const title = screen.getByRole('heading', { level: 1 })
    const summary = screen.getByText(procedureDetails.facetas.summary)

    expect(summary.tagName).toBe('P')
    expect(summary.classList.contains('section-heading__lead')).toBe(true)
    expect(title.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('mostra o complemento do nome no título do Botox e usa o nome no título da aba', () => {
    renderAt(routes.procedure('botox'))

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Botox (toxina botulínica)')
    expect(document.title).toBe('Botox | Brilhant Clinic')
    expect(screen.getByText(proceduresCopy.categoryLabels.harmonizacao)).toBeTruthy()
  })

  it('o link de volta leva à lista de procedimentos da página inicial', () => {
    renderAt(routes.procedure('facetas'))

    const back = screen.getByRole('link', { name: procedurePageCopy.backLink })

    expect(back.getAttribute('href')).toBe('/#procedimentos')
  })

  it('o link de volta leva o procedimento no estado, para a lista reabrir nele', () => {
    const { router } = renderAt(routes.procedure('facetas'))

    fireEvent.click(screen.getByRole('link', { name: procedurePageCopy.backLink }))

    expect(router.state.location.pathname).toBe('/')
    expect(router.state.location.hash).toBe('#procedimentos')
    expect(router.state.location.state).toEqual({ procedure: 'facetas' })
  })

  it('o link de volta vem antes do título no documento', () => {
    renderAt(routes.procedure('facetas'))

    const back = screen.getByRole('link', { name: procedurePageCopy.backLink })
    const title = screen.getByRole('heading', { level: 1 })

    expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('mostra a ilustração do procedimento com o texto alternativo dela, e só ela', () => {
    renderAt(routes.procedure('facetas'))

    const { image: src, imageAlt } = findProcedure('facetas')
    const image = screen.getByRole('img', { name: imageAlt })

    expect(image.getAttribute('src')).toBe(src)
    expect(screen.getAllByRole('img')).toHaveLength(1)
  })

  it('não tem o botão "Agendar Consulta" nem a nota de avaliação individual', () => {
    renderAt(routes.procedure('facetas'))

    // O teste renderiza só a página: o "Agendar Consulta" do cabeçalho do site não está aqui.
    expect(screen.queryByRole('link', { name: 'Agendar Consulta' })).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText(/Cada caso é único/)).toBeNull()
    expect(screen.queryByText(proceduresCopy.evaluationNote)).toBeNull()
  })

  it('não tem seções de conteúdo nem títulos de nível 2 ou 3', () => {
    renderAt(routes.procedure('facetas'))

    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull()
    expect(screen.getByRole('region', { name: findProcedure('facetas').name })).toBeTruthy()
  })

  it.each(Object.keys(procedureDetails))('abre a página de "%s" com título e resumo', (slug) => {
    renderAt(routes.procedure(slug))

    const procedure = findProcedure(slug)
    const title = screen.getByRole('heading', { level: 1 })

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(title.textContent).toContain(procedure.name)
    expect(screen.getByText(procedureDetails[slug].summary)).toBeTruthy()
    expect(document.title).toBe(`${procedure.name} | Brilhant Clinic`)
  })
})

describe('ProcedurePage: passo a passo', () => {
  const slug = 'facetas'

  function stepsList() {
    return screen.getByRole('list', { name: procedurePageCopy.stepsLabel })
  }

  it('tem uma só lista, com o nome acessível do conteúdo e 4 itens', () => {
    renderAt(routes.procedure(slug))

    expect(screen.getAllByRole('list')).toHaveLength(1)
    expect(within(stepsList()).getAllByRole('listitem')).toHaveLength(4)
  })

  it.each(Object.keys(procedureDetails))(
    'mostra as etapas de "%s" na ordem dos dados, cada uma com título e texto',
    (key) => {
      renderAt(routes.procedure(key))

      const items = within(stepsList()).getAllByRole('listitem')

      procedureDetails[key].steps.forEach((step, index) => {
        const item = within(items[index])

        expect(item.getByText(step.title)).toBeTruthy()
        expect(item.getByText(step.text)).toBeTruthy()
      })
    },
  )

  it('o título da etapa é só texto: a página não ganha títulos de nível 2 ou 3', () => {
    renderAt(routes.procedure(slug))

    const [first] = within(stepsList()).getAllByRole('listitem')
    const title = within(first).getByText(procedureDetails[slug].steps[0].title)

    expect(title.tagName).toBe('STRONG')
    expect(screen.getAllByRole('heading')).toHaveLength(1)
  })

  it('numera as etapas de 1 a 4, com o numeral escondido do leitor de tela', () => {
    renderAt(routes.procedure(slug))

    const items = within(stepsList()).getAllByRole('listitem')

    items.forEach((item, index) => {
      const number = within(item).getByText(String(index + 1))

      expect(number.getAttribute('aria-hidden')).toBe('true')
    })
  })

  it('tem 3 setas escondidas do leitor de tela, uma em cada etapa menos a última', () => {
    renderAt(routes.procedure(slug))

    const items = within(stepsList()).getAllByRole('listitem')
    const arrowsPerItem = items.map((item) => item.querySelectorAll('svg'))

    expect(arrowsPerItem.map((arrows) => arrows.length)).toEqual([1, 1, 1, 0])

    for (const [arrow] of arrowsPerItem.slice(0, 3)) {
      expect(arrow.getAttribute('aria-hidden')).toBe('true')
    }
  })

  it('vem depois do resumo e antes da imagem', () => {
    renderAt(routes.procedure(slug))

    const summary = screen.getByText(procedureDetails[slug].summary)
    const image = screen.getByRole('img', { name: findProcedure(slug).imageAlt })
    const list = stepsList()

    expect(summary.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(list.compareDocumentPosition(image) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('cada etapa se revela ao rolar com o atraso da sua posição, sem revelar o contêiner', () => {
    renderAt(routes.procedure(slug))

    const list = stepsList()
    const items = within(list).getAllByRole('listitem')

    items.forEach((item, index) => {
      expect(item.getAttribute('data-reveal')).toBe('up')
      expect(item.style.getPropertyValue('--reveal-delay')).toBe(
        revealProps('up', index + 1).style['--reveal-delay'],
      )
    })
    expect(list.hasAttribute('data-reveal')).toBe(false)
    expect(list.parentElement.hasAttribute('data-reveal')).toBe(false)
  })

  it('o título, a categoria e o resumo continuam revelados por um bloco só deles', () => {
    renderAt(routes.procedure(slug))

    const headingBlock = screen.getByRole('heading', { level: 1 }).closest('[data-reveal]')

    expect(headingBlock.contains(stepsList())).toBe(false)
    expect(headingBlock.contains(screen.getByText(procedureDetails[slug].summary))).toBe(true)
  })

  describe('sem 4 etapas válidas', () => {
    const original = procedureDetails[slug].steps

    afterEach(() => {
      procedureDetails[slug].steps = original
    })

    it.each([
      ['3 etapas', original.slice(0, 3)],
      ['5 etapas', [...original, original[0]]],
      ['nenhuma etapa', []],
      ['sem o campo', undefined],
    ])('não mostra a lista com %s, e o resto da página segue igual', (_label, steps) => {
      procedureDetails[slug].steps = steps

      renderAt(routes.procedure(slug))

      expect(screen.queryByRole('list')).toBeNull()
      expect(screen.getByText(procedureDetails[slug].summary)).toBeTruthy()
      expect(screen.getByRole('img', { name: findProcedure(slug).imageAlt })).toBeTruthy()
    })
  })
})

describe('ProcedurePage: procedimento que não existe', () => {
  it('avisa que não encontrou o procedimento e oferece voltar à lista', () => {
    renderAt(routes.procedure('procedimento-que-nao-existe'))

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(procedurePageCopy.notFoundTitle)
    expect(screen.getByText(procedurePageCopy.notFoundText)).toBeTruthy()
    expect(screen.getByRole('link', { name: procedurePageCopy.backLink }).getAttribute('href')).toBe(
      '/#procedimentos',
    )
    expect(document.title).toBe(`${procedurePageCopy.notFoundTitle} | Brilhant Clinic`)
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
  })

  it.each(['constructor', '__proto__', 'toString'])(
    'não confunde o slug "%s" com um procedimento',
    (slug) => {
      renderAt(routes.procedure(slug))

      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
        procedurePageCopy.notFoundTitle,
      )
    },
  )
})
