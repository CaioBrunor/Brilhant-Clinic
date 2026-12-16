// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { LandingPage } from './LandingPage.jsx'

afterEach(cleanup)

function renderLanding() {
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  )
}

// Conteúdo exigido pelo CLAUDE.md, seção 2. Se um destes testes falhar, um
// texto ou dado obrigatório da landing page foi alterado. Os testes do hero
// ficam em sections/Hero/Hero.test.jsx e os das abas de procedimentos, em
// sections/Procedures/Procedures.test.jsx.
describe('LandingPage', () => {
  it('apresenta a clínica com o texto-base fornecido', () => {
    renderLanding()

    const about = screen.getByRole('region', { name: 'Sobre a clínica' })

    expect(within(about).getByText(/nasceu da missão de unir odontologia/)).toBeTruthy()
    expect(within(about).getByText(/Nossa equipe multidisciplinar/)).toBeTruthy()
  })

  it('oferece o comparador, começando no centro, dentro da seção Sobre', () => {
    renderLanding()

    const about = screen.getByRole('region', { name: 'Sobre a clínica' })

    expect(within(about).getByRole('slider').value).toBe('50')
  })

  // Desde 2026-11-19: caso real, com autorização escrita da paciente (CLAUDE.md, seção 2).
  it('mostra o caso real do antes e depois, com o selo e o aviso de autorização', () => {
    renderLanding()

    const about = screen.getByRole('region', { name: 'Sobre a clínica' })
    const slider = within(about).getByRole('slider', { name: 'Divisor entre as fotos de antes e depois' })

    expect(within(about).queryByText('Imagem demonstrativa')).toBeNull()
    expect(within(about).getByText('Caso real, autorizado')).toBeTruthy()
    expect(document.getElementById(slider.getAttribute('aria-describedby')).textContent).toBe(
      'Antes e depois de um caso real, com autorização da paciente. O resultado varia de pessoa para pessoa.',
    )
    expect(within(about).getByRole('img', { name: /^Antes:/ }).getAttribute('src')).toMatch(/antes-1320/)
    expect(within(about).getByRole('img', { name: /^Depois:/ }).getAttribute('src')).toMatch(/depois-1320/)
  })

  // 2026-11-30: no celular a ordem é título e texto, depois o comparador e, colada nele, a legenda
  // (desde 2026-12-14, só o selo curto).
  describe('ordem e legenda do comparador', () => {
    const aboutSection = () => screen.getByRole('region', { name: 'Sobre a clínica' })

    it('o texto vem antes do comparador na ordem de leitura', () => {
      renderLanding()
      const about = aboutSection()
      const text = about.querySelector('.about__text')
      const figure = within(about).getByRole('figure')

      expect(text.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(within(text).getByRole('heading', { name: 'Sorriso e rosto, pensados juntos' })).toBeTruthy()
      expect(within(figure).getByRole('slider')).toBeTruthy()
    })

    it('a legenda é o selo curto, dentro da figura do comparador', () => {
      renderLanding()
      const figure = within(aboutSection()).getByRole('figure')
      const caption = figure.querySelector('figcaption')

      expect(caption.textContent).toBe('Caso real, autorizado')
      expect(figure.querySelectorAll('figcaption')).toHaveLength(1)
    })

    it('o texto de apresentação não leva mais a instrução nem o aviso', () => {
      renderLanding()
      const text = aboutSection().querySelector('.about__text')

      expect(text.textContent).not.toMatch(/Arraste o divisor/)
      expect(text.textContent).not.toMatch(/autorização da paciente/)
    })
  })

  // 2026-11-30: uma linha fina entre Sobre e Procedimentos e outra entre Procedimentos e Contato.
  it('separa Procedimentos e Contato da seção anterior com a divisória', () => {
    renderLanding()

    expect(screen.getByRole('region', { name: 'Procedimentos' }).classList).toContain('section--divided')
    expect(screen.getByRole('region', { name: 'Contato' }).classList).toContain('section--divided')
    expect(screen.getByRole('region', { name: 'Sobre a clínica' }).classList).not.toContain('section--divided')
  })

  it('não mantém uma seção separada de antes e depois', () => {
    renderLanding()

    expect(screen.queryByRole('region', { name: 'Antes e depois' })).toBeNull()
  })

  it('separa os procedimentos em odontologia e harmonização facial, na ordem', () => {
    renderLanding()

    const dentistry = screen.getByRole('tablist', { name: 'Odontologia' })
    const harmonization = screen.getByRole('tablist', { name: 'Harmonização facial' })

    const expectNamesIn = (tablist, names) => {
      const tabs = within(tablist).getAllByRole('tab')

      expect(tabs).toHaveLength(names.length)
      names.forEach((name, index) => {
        expect(tabs[index].textContent).toContain(name)
      })
    }

    expectNamesIn(dentistry, [
      'Design de sorriso',
      'Facetas',
      'Facetas em resina',
      'Clareamento dental',
    ])
    expectNamesIn(harmonization, [
      'Botox (toxina botulínica)',
      'Bioestimulador de colágeno',
      'Rinomodelação',
      'Tratamento do bigode chinês',
    ])
  })

  it('não repete o botão de agendar dentro da seção de procedimentos', () => {
    renderLanding()

    const procedures = screen.getByRole('region', { name: 'Procedimentos' })

    expect(within(procedures).queryByRole('link', { name: /Agendar Consulta/ })).toBeNull()
  })

  it('mostra WhatsApp, endereço e horário informados pela clínica', () => {
    renderLanding()

    const contact = screen.getByRole('region', { name: 'Contato' })
    const text = contact.textContent

    expect(text).toContain('83 98808-1231')
    expect(text).toContain('Rua João Florentino de Carvalho, 117')
    expect(text).toContain('José Pinheiro, Campina Grande - PB')
    expect(text).toContain('58407-370')
    expect(text).toContain('Segunda a sexta')
    expect(text).toContain('09h às 12h e 14h às 19h')
    expect(text).toContain('Sábado')
    expect(text).toContain('09h às 13h')
  })

  it('liga os botões de contato ao WhatsApp e à rota no mapa', () => {
    renderLanding()

    const contact = screen.getByRole('region', { name: 'Contato' })
    const whatsapp = within(contact).getByRole('link', { name: /Conversar no WhatsApp/ })
    const directions = within(contact).getByRole('link', { name: /Como chegar na clínica/ })

    expect(whatsapp.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5583988081231\?text=/)
    expect(directions.getAttribute('href')).toMatch(
      /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=Rua%20Jo%C3%A3o/,
    )

    for (const link of [whatsapp, directions]) {
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    }
  })
})
