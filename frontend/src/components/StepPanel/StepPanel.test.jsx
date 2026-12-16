// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { ScanFace } from 'lucide-react'
import { createRef } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { StepPanel } from './StepPanel.jsx'

afterEach(cleanup)

describe('StepPanel', () => {
  it('é uma região nomeada pelo título do passo, com o progresso dito em texto', () => {
    render(
      <StepPanel number={2} title="Procedimento" state="current">
        conteúdo
      </StepPanel>,
    )

    const region = screen.getByRole('region', { name: /^Procedimento/ })
    expect(region.getAttribute('data-step-state')).toBe('current')
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Procedimento, passo 2 de 3')
    expect(region.textContent).toContain('conteúdo')
  })

  it('passo feito diz "concluído" e troca o número por um check', () => {
    const { container } = render(
      <StepPanel number={1} title="Dia" state="done">
        x
      </StepPanel>,
    )

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Dia, passo 1 de 3, concluído')
    const badge = container.querySelector('.step__badge')
    expect(badge.getAttribute('aria-hidden')).toBe('true')
    expect(badge.querySelector('svg')).toBeTruthy()
    expect(badge.textContent).toBe('')
  })

  it('com ícone no lugar do número, é um complemento do passo 2 e não um passo numerado', () => {
    const { container } = render(
      <StepPanel icon={ScanFace} title="Região" state="current">
        x
      </StepPanel>,
    )

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
      'Região, complemento do passo 2 de 3',
    )
    const badge = container.querySelector('.step__badge')
    expect(badge.querySelector('svg.lucide-scan-face')).toBeTruthy()
    expect(badge.textContent).toBe('')
  })

  it('o complemento feito diz "concluído" e troca o ícone por um check', () => {
    const { container } = render(
      <StepPanel icon={ScanFace} title="Região" state="done">
        x
      </StepPanel>,
    )

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
      'Região, complemento do passo 2 de 3, concluído',
    )
    expect(container.querySelector('.step__badge svg.lucide-scan-face')).toBeNull()
    expect(container.querySelector('.step__badge svg')).toBeTruthy()
  })

  it('passo por fazer mostra o número e mostra o texto de apoio do cabeçalho', () => {
    const { container } = render(
      <StepPanel number={3} title="Horário" state="todo" meta="Sexta-feira, 27 de novembro">
        x
      </StepPanel>,
    )

    expect(container.querySelector('.step__badge').textContent).toBe('3')
    expect(screen.getByText('Sexta-feira, 27 de novembro')).toBeTruthy()
  })

  it('travado: fica inerte, marcado data-locked="true", e só o cabeçalho é o mapa do caminho', () => {
    const { container } = render(
      <StepPanel number={2} title="Procedimento" state="todo" locked>
        conteúdo
      </StepPanel>,
    )

    const panel = container.querySelector('.step')
    expect(panel.hasAttribute('inert')).toBe(true)
    expect(panel.getAttribute('data-locked')).toBe('true')
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Procedimento, passo 2 de 3')
    expect(container.querySelector('.step__body').textContent).toBe('conteúdo')
  })

  it('destravado: sem inert e com data-locked="false"', () => {
    const { container } = render(
      <StepPanel number={2} title="Procedimento" state="current" locked={false}>
        x
      </StepPanel>,
    )

    const panel = container.querySelector('.step')
    expect(panel.hasAttribute('inert')).toBe(false)
    expect(panel.getAttribute('data-locked')).toBe('false')
  })

  it('o primeiro passo nunca trava: sem locked, não leva data-locked nem inert', () => {
    const { container } = render(
      <StepPanel number={1} title="Dia" state="current">
        x
      </StepPanel>,
    )

    const panel = container.querySelector('.step')
    expect(panel.hasAttribute('data-locked')).toBe(false)
    expect(panel.hasAttribute('inert')).toBe(false)
  })

  it('o título aceita foco por código (tabindex -1) e entrega o elemento em titleRef', () => {
    const titleRef = createRef()
    render(
      <StepPanel number={2} title="Procedimento" state="current" locked={false} titleRef={titleRef}>
        x
      </StepPanel>,
    )

    const heading = screen.getByRole('heading', { level: 2 })
    expect(heading.getAttribute('tabindex')).toBe('-1')
    expect(titleRef.current).toBe(heading)
  })

  it('é um cartão de vidro com brilho que segue o ponteiro (GlowCard)', () => {
    const { container } = render(
      <StepPanel number={1} title="Dia" state="current">
        x
      </StepPanel>,
    )

    const panel = container.querySelector('.step')
    expect(panel.classList.contains('glow-card')).toBe(true)
    expect(panel.classList.contains('glass-card')).toBe(true)
    expect(panel.querySelector('.glow-card__halo')).toBeTruthy()
  })
})
