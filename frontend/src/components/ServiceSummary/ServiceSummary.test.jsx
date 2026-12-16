// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ServiceSummary } from './ServiceSummary.jsx'

afterEach(cleanup)

const normalize = (text) => text.replace(/\s/g, ' ')

const botox = {
  id: 's-botox',
  slug: 'botox',
  name: 'Botox',
  category: 'FACIAL_HARMONIZATION',
  durationMinutes: 60,
  priceCents: null,
}

const valueOf = (term) => screen.getByText(term).nextElementSibling

describe('ServiceSummary', () => {
  it('mantém o contêiner montado e vazio sem procedimento', () => {
    const { container } = render(<ServiceSummary service={null} />)

    const region = container.querySelector('.service-summary')
    expect(region).not.toBeNull()
    expect(region.childElementCount).toBe(0)
  })

  // O resumo da ação (um <output> no formulário) é a região viva da tela; uma segunda região
  // viva aqui faria o leitor de tela anunciar o valor a cada troca de procedimento.
  it('não é uma região viva', () => {
    const { container } = render(<ServiceSummary service={botox} />)

    expect(container.querySelector('[aria-live]')).toBeNull()
    expect(container.querySelector('[role="status"], output')).toBeNull()
  })

  it('sem preço no banco, o valor fica "a confirmar com a clínica", sem número nem etiqueta', () => {
    render(<ServiceSummary service={botox} />)

    expect(valueOf('Duração média').textContent).toBe('1 hora')
    expect(valueOf('Valor').textContent).toBe('a confirmar com a clínica')
    expect(screen.queryByText(/R\$/)).toBeNull()
    expect(screen.queryByText(/fictício|provisório|demonstrativ/i)).toBeNull()
  })

  it('mostra o valor real, sem etiqueta, quando a API informa priceCents', () => {
    render(<ServiceSummary service={{ ...botox, priceCents: 85000 }} />)

    expect(normalize(valueOf('Valor').textContent)).toContain('R$ 850,00')
    expect(screen.queryByText(/fictício/i)).toBeNull()
  })

  it('no clareamento dental mostra "a confirmar" no lugar da duração', () => {
    render(
      <ServiceSummary
        service={{ ...botox, id: 's-clareamento', slug: 'clareamento-dental', name: 'Clareamento dental' }}
      />,
    )

    expect(valueOf('Duração média').textContent).toBe('a confirmar com a clínica')
    expect(valueOf('Duração média').textContent).not.toContain('hora')
  })

  it('formata durações que não são de uma hora', () => {
    render(<ServiceSummary service={{ ...botox, durationMinutes: 90 }} />)

    expect(valueOf('Duração média').textContent).toBe('1 h 30 min')
  })

  it('informa que o pagamento é direto com a clínica', () => {
    render(<ServiceSummary service={botox} />)

    expect(
      screen.getByText('O pagamento é feito direto com a clínica, presencialmente ou pelo WhatsApp.'),
    ).toBeTruthy()
  })

  describe('em procedimento com regiões', () => {
    it('o valor é o total das regiões escolhidas', () => {
      render(
        <ServiceSummary service={botox} regionChoice={{ deferred: false, count: 2, totalCents: 105000 }} />,
      )

      expect(normalize(valueOf('Valor').textContent)).toBe('R$ 1.050,00')
    })

    it('sem preço nas regiões escolhidas, fica "a confirmar com a clínica"', () => {
      render(
        <ServiceSummary service={botox} regionChoice={{ deferred: false, count: 1, totalCents: null }} />,
      )

      expect(valueOf('Valor').textContent).toBe('a confirmar com a clínica')
    })

    it('com nenhuma região escolhida, pede para escolher em vez de dizer "a confirmar"', () => {
      render(
        <ServiceSummary service={botox} regionChoice={{ deferred: false, count: 0, totalCents: null }} />,
      )

      expect(valueOf('Valor').textContent).toBe('Escolha as regiões')
    })

    it('ao decidir na consulta, o valor é "a definir na consulta"', () => {
      render(
        <ServiceSummary service={botox} regionChoice={{ deferred: true, count: 0, totalCents: null }} />,
      )

      expect(valueOf('Valor').textContent).toBe('a definir na consulta')
    })

    it('continua sem região viva', () => {
      const { container } = render(
        <ServiceSummary service={botox} regionChoice={{ deferred: false, count: 1, totalCents: 60000 }} />,
      )

      expect(container.querySelector('[aria-live], output')).toBeNull()
    })
  })
})
