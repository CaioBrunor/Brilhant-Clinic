// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FaceRegionPicker } from './FaceRegionPicker.jsx'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  window.matchMedia = undefined
})

// Aparelho de toque: `(hover: none)` vale; o jsdom não tem matchMedia.
const useTouchDevice = () => {
  window.matchMedia = vi.fn((query) => ({
    matches: query === '(hover: none)',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

// O Intl separa "R$" do número com um espaço sem quebra; os testes não dependem desse caractere.
const text = (node) => node.textContent.replace(/\s/g, ' ').trim()

const REGIONS = [
  { key: 'testa', label: 'Testa', priceCents: 60000 },
  { key: 'glabela', label: 'Entre as sobrancelhas', priceCents: 45000 },
  { key: 'pes-de-galinha', label: 'Pés de galinha', priceCents: null },
  { key: 'boca', label: 'Boca e lábios', priceCents: null },
]

// A escolha mora na página; este invólucro faz o mesmo papel para os testes.
function Harness({ regions = REGIONS, initial = { keys: [], deferred: false }, onChange }) {
  const [choice, setChoice] = useState(initial)

  return (
    <FaceRegionPicker
      regions={regions}
      serviceName="Botox"
      choice={choice}
      onChange={(next) => {
        onChange?.(next)
        setChoice(next)
      }}
    />
  )
}

const checkbox = (name) => screen.getByRole('checkbox', { name })
const face = () => document.querySelector('.face-map__svg')
const faceRegion = (key) => face().querySelector(`[data-region="${key}"]`)
// O total é uma lista de definição: cada filho é um bloco, então o texto lido separa um do outro.
const total = () => {
  const node = document.querySelector('.face-map__total')
  return [...node.children].length > 0
    ? [...node.children].map((child) => text(child)).join(' ')
    : text(node)
}
const status = () => document.querySelector('output')

describe('FaceRegionPicker: lista (o controle principal)', () => {
  it('tem uma caixa de seleção por região ligada, num grupo com legenda', () => {
    render(<Harness />)

    const group = screen.getByRole('group', { name: 'Regiões deste procedimento' })

    expect(within(group).getAllByRole('checkbox')).toHaveLength(5)
    expect(checkbox('Testa').checked).toBe(false)
    expect(checkbox('Entre as sobrancelhas')).toBeTruthy()
    expect(checkbox('Prefiro decidir na consulta')).toBeTruthy()
  })

  it('o nome é o rótulo e o preço vem na descrição, com "a confirmar" quando não há preço', () => {
    render(<Harness />)

    expect(text(document.getElementById(checkbox('Testa').getAttribute('aria-describedby').split(' ')[0]))).toBe(
      'R$ 600,00',
    )
    const boca = checkbox('Boca e lábios')

    expect(text(document.getElementById(boca.getAttribute('aria-describedby').split(' ')[0]))).toBe(
      'a confirmar com a clínica',
    )
  })

  it('pés de galinha diz que os dois lados vão juntos', () => {
    render(<Harness />)

    const described = checkbox('Pés de galinha').getAttribute('aria-describedby').split(' ')

    expect(described.map((id) => text(document.getElementById(id)))).toContain('Os dois lados juntos')
  })

  it('marcar e desmarcar uma caixa informa a escolha completa', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    fireEvent.click(checkbox('Testa'))
    fireEvent.click(checkbox('Boca e lábios'))
    fireEvent.click(checkbox('Testa'))

    expect(onChange.mock.calls.map(([next]) => next)).toEqual([
      { keys: ['testa'], deferred: false },
      { keys: ['testa', 'boca'], deferred: false },
      { keys: ['boca'], deferred: false },
    ])
  })

  it('não usa linguagem de pagamento', () => {
    render(<Harness initial={{ keys: ['testa'], deferred: false }} />)

    expect(document.body.textContent).not.toMatch(/pag|cobran|desconto|promo|a partir de/i)
  })
})

describe('FaceRegionPicker: rosto e lista andam juntos', () => {
  it('as regiões ligadas ficam disponíveis no rosto e as outras neutras', () => {
    render(<Harness />)

    expect(faceRegion('testa').getAttribute('data-state')).toBe('available')
    expect(faceRegion('pes-de-galinha').getAttribute('data-state')).toBe('available')
    expect(faceRegion('nariz').getAttribute('data-state')).toBe('off')
    expect(face().getAttribute('aria-hidden')).toBe('true')
  })

  it('tocar no rosto marca a caixa da lista', () => {
    render(<Harness />)

    fireEvent.click(faceRegion('glabela'))

    expect(checkbox('Entre as sobrancelhas').checked).toBe(true)
    expect(faceRegion('glabela').getAttribute('data-state')).toBe('selected')
  })

  it('marcar a caixa acende a região no rosto, e desmarcar a apaga', () => {
    render(<Harness />)

    fireEvent.click(checkbox('Testa'))
    expect(faceRegion('testa').getAttribute('data-state')).toBe('selected')

    fireEvent.click(checkbox('Testa'))
    expect(faceRegion('testa').getAttribute('data-state')).toBe('available')
  })

  it('tocar numa região que não é do procedimento não escolhe nada e explica', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    fireEvent.click(faceRegion('nariz'))

    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText('Nariz não está disponível para Botox.')).toBeTruthy()
  })

  it('o aviso da região neutra some em 4 segundos', () => {
    vi.useFakeTimers()
    render(<Harness />)

    fireEvent.click(faceRegion('nariz'))
    expect(screen.getByText('Nariz não está disponível para Botox.')).toBeTruthy()

    act(() => {
      vi.advanceTimersByTime(4000)
    })

    expect(screen.queryByText('Nariz não está disponível para Botox.')).toBeNull()
  })

  it('a legenda traz a instrução e, ao passar por uma linha, o nome e o preço da região', () => {
    render(<Harness />)

    expect(
      screen.getByText('Toque no rosto ou marque na lista as regiões que você quer tratar.'),
    ).toBeTruthy()

    fireEvent.mouseEnter(checkbox('Testa').closest('label'))

    const caption = document.querySelector('.face-map__caption')
    expect(text(caption)).toBe('Testa · R$ 600,00')
    expect(faceRegion('testa').getAttribute('data-active')).toBe('true')

    fireEvent.mouseLeave(checkbox('Testa').closest('label'))
    expect(faceRegion('testa').hasAttribute('data-active')).toBe(false)
  })

  it('o foco numa linha acende a região, com "a confirmar" quando não há preço', () => {
    render(<Harness />)

    fireEvent.focus(checkbox('Boca e lábios'))

    expect(text(document.querySelector('.face-map__caption'))).toBe(
      'Boca e lábios · a confirmar com a clínica',
    )
  })
})

describe('FaceRegionPicker: resumo e total', () => {
  it('sem escolha diz que nenhuma região foi escolhida, sem total', () => {
    render(<Harness />)

    expect(total()).toBe('Nenhuma região escolhida.')
  })

  it('soma só as regiões que têm preço', () => {
    render(<Harness initial={{ keys: ['testa', 'glabela'], deferred: false }} />)

    expect(total()).toBe('Total das regiões R$ 1.050,00')
  })

  it('com mistura, mostra o total e diz quantas faltam confirmar', () => {
    render(<Harness initial={{ keys: ['testa', 'boca'], deferred: false }} />)

    expect(total()).toBe('Total das regiões R$ 600,00 Mais 1 região a confirmar com a clínica.')
  })

  it('no plural, "Mais 2 regiões a confirmar com a clínica."', () => {
    render(<Harness initial={{ keys: ['testa', 'boca', 'pes-de-galinha'], deferred: false }} />)

    expect(total()).toContain('Mais 2 regiões a confirmar com a clínica.')
  })

  it('nenhuma escolhida com preço: "a confirmar com a clínica" no lugar do total', () => {
    render(<Harness initial={{ keys: ['boca'], deferred: false }} />)

    expect(total()).toBe('Total das regiões a confirmar com a clínica')
  })
})

describe('FaceRegionPicker: decidir na consulta', () => {
  it('exclui as regiões: marcar limpa as outras e o total vira "a definir na consulta"', () => {
    const onChange = vi.fn()
    render(<Harness initial={{ keys: ['testa'], deferred: false }} onChange={onChange} />)

    fireEvent.click(checkbox('Prefiro decidir na consulta'))

    expect(onChange).toHaveBeenLastCalledWith({ keys: [], deferred: true })
    expect(checkbox('Testa').checked).toBe(false)
    expect(checkbox('Prefiro decidir na consulta').checked).toBe(true)
    expect(total()).toBe('Total das regiões a definir na consulta')
    expect(faceRegion('testa').getAttribute('data-state')).toBe('available')
  })

  it('escolher uma região desmarca a decisão na consulta', () => {
    const onChange = vi.fn()
    render(<Harness initial={{ keys: [], deferred: true }} onChange={onChange} />)

    fireEvent.click(checkbox('Testa'))

    expect(onChange).toHaveBeenLastCalledWith({ keys: ['testa'], deferred: false })
    expect(checkbox('Prefiro decidir na consulta').checked).toBe(false)
  })

  it('não promete regra da clínica no texto da opção', () => {
    render(<Harness />)

    expect(document.body.textContent).not.toContain('A clínica define')
  })
})

describe('FaceRegionPicker: região viva (leitor de tela)', () => {
  it('anuncia a região escolhida, a contagem e o total', () => {
    render(<Harness />)

    fireEvent.click(checkbox('Testa'))

    expect(text(status())).toBe('Testa escolhida. 1 região, total R$ 600,00.')
  })

  it('anuncia a remoção e o que sobrou', () => {
    render(<Harness initial={{ keys: ['testa', 'glabela'], deferred: false }} />)

    fireEvent.click(checkbox('Testa'))

    expect(text(status())).toBe('Testa removida. 1 região, total R$ 450,00.')
  })

  it('anuncia a decisão na consulta e as regiões desmarcadas', () => {
    render(<Harness initial={{ keys: ['testa'], deferred: false }} />)

    fireEvent.click(checkbox('Prefiro decidir na consulta'))

    expect(text(status())).toBe('Decisão na consulta escolhida. Regiões desmarcadas.')
  })

  it('escolher pelo rosto também anuncia, e o foco não sai de onde estava', () => {
    render(<Harness />)
    const before = document.activeElement

    fireEvent.click(faceRegion('testa'))

    expect(text(status())).toBe('Testa escolhida. 1 região, total R$ 600,00.')
    expect(document.activeElement).toBe(before)
  })

  it('só as caixas entram no Tab: nada do rosto é focável', () => {
    render(<Harness />)

    expect(face().querySelector('[tabindex], a, button')).toBeNull()
  })
})

describe('FaceRegionPicker: rótulo com o nome sobre o rosto', () => {
  const label = () => document.querySelector('.face-map__label')

  it('de início não há rótulo', () => {
    render(<Harness />)

    expect(label()).toBeNull()
  })

  it('passar o mouse na região mostra só o nome, sem preço, e sair o apaga', () => {
    render(<Harness />)

    fireEvent.mouseEnter(faceRegion('glabela'))

    expect(label().textContent).toBe('Entre as sobrancelhas')
    fireEvent.mouseLeave(faceRegion('glabela'))
    expect(label()).toBeNull()
  })

  it('passar o mouse na linha da lista acende a região e mostra o nome', () => {
    render(<Harness />)
    const row = checkbox('Boca e lábios').closest('label')

    fireEvent.mouseEnter(row)
    expect(label().textContent).toBe('Boca e lábios')
    expect(faceRegion('boca').getAttribute('data-active')).toBe('true')

    fireEvent.mouseLeave(row)
    expect(label()).toBeNull()
  })

  it('focar a caixa mostra o nome, e sair do foco o apaga', () => {
    render(<Harness />)

    fireEvent.focus(checkbox('Testa'))
    expect(label().textContent).toBe('Testa')

    fireEvent.blur(checkbox('Testa'))
    expect(label()).toBeNull()
  })

  it('abre para o lado da âncora da região (acima ou abaixo) e fica sobre a âncora em porcentagem', () => {
    render(<Harness />)

    fireEvent.mouseEnter(faceRegion('testa'))
    expect(label().getAttribute('data-placement')).toBe('above')
    // Âncora da testa: x = 400 de 800, y = 304 de 1040.
    expect(label().style.left).toBe('50%')
    expect(label().style.top).toMatch(/^29\.2/)

    fireEvent.mouseLeave(faceRegion('testa'))
    fireEvent.mouseEnter(faceRegion('boca'))
    expect(label().getAttribute('data-placement')).toBe('below')
  })

  it('não é lido por leitor de tela: está dentro do rosto, que é aria-hidden', () => {
    render(<Harness />)

    fireEvent.mouseEnter(faceRegion('testa'))

    expect(label().getAttribute('aria-hidden')).toBe('true')
    expect(label().closest('.face-map__figure').getAttribute('aria-hidden')).toBe('true')
  })

  it('região indisponível não mostra rótulo', () => {
    render(<Harness />)

    fireEvent.mouseEnter(faceRegion('nariz'))
    fireEvent.click(faceRegion('nariz'))

    expect(label()).toBeNull()
  })

  it('no toque, tocar numa região escolhe e mostra o nome por 1,8 s', () => {
    useTouchDevice()
    vi.useFakeTimers()
    render(<Harness />)

    fireEvent.click(faceRegion('testa'))

    expect(checkbox('Testa').checked).toBe(true)
    expect(label().textContent).toBe('Testa')

    act(() => {
      vi.advanceTimersByTime(1700)
    })
    expect(label()).not.toBeNull()

    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(label()).toBeNull()
  })

  it('no toque, tocar em outra região leva o rótulo para ela e reinicia o tempo', () => {
    useTouchDevice()
    vi.useFakeTimers()
    render(<Harness />)

    fireEvent.click(faceRegion('testa'))
    act(() => {
      vi.advanceTimersByTime(1500)
    })
    fireEvent.click(faceRegion('boca'))
    act(() => {
      vi.advanceTimersByTime(1500)
    })

    expect(label().textContent).toBe('Boca e lábios')

    act(() => {
      vi.advanceTimersByTime(400)
    })
    expect(label()).toBeNull()
  })

  it('no toque, tocar numa linha da lista não deixa o rótulo preso pelo foco', () => {
    useTouchDevice()
    render(<Harness />)

    fireEvent.focus(checkbox('Testa'))

    expect(label()).toBeNull()
  })

  describe('com o rosto estreito (o rótulo não passa da borda)', () => {
    // O jsdom não tem layout: o rosto mede 200 px e o rótulo 100 px.
    const measure = (stageWidth, labelWidth) => {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(stageWidth)
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(labelWidth)
    }

    it('empurra para dentro o rótulo de uma região perto da borda esquerda', () => {
      measure(200, 100)
      render(<Harness />)

      // Pés de galinha: âncora em x = 190 de 800, ou 47,5 px; o rótulo precisa de 50 px de cada lado.
      fireEvent.mouseEnter(faceRegion('pes-de-galinha'))

      expect(label().style.left).toBe('calc(23.75% + 2.5px)')
    })

    it('deixa no lugar o rótulo que já cabe', () => {
      measure(200, 100)
      render(<Harness />)

      fireEvent.mouseEnter(faceRegion('testa'))

      expect(label().style.left).toBe('50%')
    })
  })
})
