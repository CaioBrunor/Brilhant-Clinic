// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RatingPrompt } from './RatingPrompt.jsx'

const SEND = '/api/appointments/a1/rating'

beforeEach(() => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const appointment = { id: 'a1', startsAt: '2026-11-12T15:00:00.000Z', service: { name: 'Design de sorriso' } }

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function stubFetch(handler = () => json({ data: { rating: { score: 9, createdAt: '2026-11-24T15:00:00.000Z' } } }, 201)) {
  const mock = vi.fn(async (url, options) => handler(url, options))
  vi.stubGlobal('fetch', mock)
  return mock
}

function renderPrompt(props = {}) {
  const onDismiss = vi.fn()
  const onUnauthenticated = vi.fn()
  render(<RatingPrompt appointment={appointment} onDismiss={onDismiss} onUnauthenticated={onUnauthenticated} {...props} />)

  return { onDismiss, onUnauthenticated }
}

const group = () => screen.getByRole('group', { name: /De 0 a 10, quanto você recomendaria a Brilhant Clinic/ })
const send = () => screen.getByRole('button', { name: 'Enviar' })

describe('RatingPrompt: o cartão', () => {
  it('traz a pergunta do plano, a consulta a que se refere e o aviso de resposta opcional', () => {
    renderPrompt()

    expect(screen.getByText('De 0 a 10, quanto você recomendaria a Brilhant Clinic a um amigo ou familiar?')).toBeTruthy()
    expect(screen.getByText('Consulta de 12/11, Design de sorriso')).toBeTruthy()
    expect(screen.getByText('Resposta opcional. A equipe vê só o resultado geral do mês.')).toBeTruthy()
  })

  it('o dia da consulta é o da clínica (America/Fortaleza): 01:00 UTC ainda é o dia anterior', () => {
    renderPrompt({ appointment: { ...appointment, startsAt: '2026-11-13T01:00:00.000Z' } })

    expect(screen.getByText('Consulta de 12/11, Design de sorriso')).toBeTruthy()
  })

  it('são 11 opções, de 0 a 10, num grupo (fieldset com legenda), e nenhuma vem marcada', () => {
    renderPrompt()

    const options = within(group()).getAllByRole('radio')

    expect(options).toHaveLength(11)
    expect(options.every((option) => option.checked === false)).toBe(true)
  })

  it('as pontas têm rótulo falado próprio e estão escritas abaixo da escala', () => {
    renderPrompt()

    expect(screen.getByRole('radio', { name: '0, não recomendaria' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: '10, recomendaria com certeza' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: '7' })).toBeTruthy()
    expect(screen.getByText('0 — Não recomendaria')).toBeTruthy()
    expect(screen.getByText('10 — Recomendaria com certeza')).toBeTruthy()
  })

  it('as 11 opções são rádios nativos do mesmo grupo: o navegador move a escolha com as setas, e nada as intercepta', () => {
    renderPrompt()

    const options = within(group()).getAllByRole('radio')

    // Mesmo `name` e mesmo formulário: é o que faz as setas andarem de uma opção a outra no navegador.
    expect(new Set(options.map((option) => option.getAttribute('name'))).size).toBe(1)
    expect(new Set(options.map((option) => option.form)).size).toBe(1)
    expect(options.every((option) => option.tagName === 'INPUT' && option.type === 'radio')).toBe(true)
    expect(options.every((option) => option.getAttribute('tabindex') !== '-1' && !option.disabled)).toBe(true)

    // `fireEvent` devolve false quando alguém chamou preventDefault: nenhuma seta pode ser barrada.
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
      expect(fireEvent.keyDown(options[3], { key }), key).toBe(true)
    }
  })

  it('não há campo de texto livre', () => {
    renderPrompt()

    expect(screen.queryByRole('textbox')).toBeNull()
    expect(document.querySelector('textarea')).toBeNull()
  })

  it('"Enviar" só habilita depois de marcar uma opção', () => {
    renderPrompt()

    expect(send().disabled).toBe(true)

    fireEvent.click(screen.getByRole('radio', { name: '8' }))

    expect(send().disabled).toBe(false)
  })

  it('marcar outra opção troca a escolha (uma só vale)', () => {
    renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '8' }))
    fireEvent.click(screen.getByRole('radio', { name: '3' }))

    expect(screen.getByRole('radio', { name: '3' }).checked).toBe(true)
    expect(screen.getByRole('radio', { name: '8' }).checked).toBe(false)
  })
})

describe('RatingPrompt: enviar', () => {
  it('manda só a nota escolhida (inteiro) e passa a agradecer, sem o formulário', async () => {
    const mock = stubFetch()
    renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '9' }))
    fireEvent.click(send())

    expect(await screen.findByText('Obrigado pela resposta.')).toBeTruthy()
    expect(mock.mock.calls[0][0]).toBe(SEND)
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ score: 9 })
    expect(screen.queryByRole('group')).toBeNull()
    expect(screen.getByRole('status').textContent).toContain('Obrigado pela resposta.')
  })

  it('a nota zero é enviada como 0 (e não confundida com "nada escolhido")', async () => {
    const mock = stubFetch(() => json({ data: { rating: { score: 0, createdAt: '2026-11-24T15:00:00.000Z' } } }, 201))
    renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '0, não recomendaria' }))
    fireEvent.click(send())

    await screen.findByText('Obrigado pela resposta.')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ score: 0 })
  })

  it('enquanto envia, o botão mostra "Enviando…" e fica desabilitado (sem envio duplo)', async () => {
    let finish
    const mock = stubFetch(() => new Promise((resolve) => { finish = () => resolve(json({ data: { rating: { score: 9, createdAt: '2026-11-24T15:00:00.000Z' } } }, 201)) }))
    renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '9' }))
    fireEvent.click(send())

    const busy = await screen.findByRole('button', { name: /Enviando/ })
    expect(busy.disabled).toBe(true)
    fireEvent.click(busy)
    expect(mock).toHaveBeenCalledTimes(1)

    finish()
    expect(await screen.findByText('Obrigado pela resposta.')).toBeTruthy()
  })

  it('falha: o aviso de erro (role="alert") aparece, a escolha continua e dá para tentar de novo', async () => {
    let attempt = 0
    const mock = stubFetch(() =>
      attempt++ === 0
        ? json({ error: { code: 'INTERNAL_ERROR', message: 'x' } }, 500)
        : json({ data: { rating: { score: 6, createdAt: '2026-11-24T15:00:00.000Z' } } }, 201),
    )
    renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '6' }))
    fireEvent.click(send())

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível enviar sua resposta. Tente de novo.')
    expect(screen.getByRole('radio', { name: '6' }).checked).toBe(true)

    fireEvent.click(send())

    expect(await screen.findByText('Obrigado pela resposta.')).toBeTruthy()
    expect(mock).toHaveBeenCalledTimes(2)
  })

  it('muitas tentativas (429): diz quanto esperar', async () => {
    stubFetch(() => new Response(JSON.stringify({ error: { code: 'TOO_MANY_REQUESTS', message: 'x' } }), { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '840' } }))
    renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '6' }))
    fireEvent.click(send())

    expect((await screen.findByRole('alert')).textContent).toContain('Muitas tentativas. Tente novamente em 14 minutos.')
  })

  it('já respondida (409 ALREADY_RATED): diz isso, sem erro, e o formulário some', async () => {
    stubFetch(() => json({ error: { code: 'ALREADY_RATED', message: 'x' } }, 409))
    renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '6' }))
    fireEvent.click(send())

    expect(await screen.findByText('Você já respondeu sobre esta consulta.')).toBeTruthy()
    expect(screen.queryByRole('group')).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('fora do prazo ou não realizada (409 RATING_NOT_ALLOWED): diz que não pode mais ser avaliada', async () => {
    stubFetch(() => json({ error: { code: 'RATING_NOT_ALLOWED', message: 'x' } }, 409))
    renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '6' }))
    fireEvent.click(send())

    expect(await screen.findByText('Esta consulta não pode mais ser avaliada.')).toBeTruthy()
    expect(screen.queryByRole('group')).toBeNull()
  })

  it('sessão encerrada (401): avisa a página, que cuida de levar ao login', async () => {
    stubFetch(() => json({ error: { code: 'UNAUTHENTICATED', message: 'x' } }, 401))
    const { onUnauthenticated } = renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '6' }))
    fireEvent.click(send())

    await waitFor(() => expect(onUnauthenticated).toHaveBeenCalledTimes(1))
  })
})

describe('RatingPrompt: agora não e sem conexão', () => {
  it('"Agora não" fecha o cartão, sem chamar a API', () => {
    const mock = stubFetch()
    const { onDismiss } = renderPrompt()

    fireEvent.click(screen.getByRole('button', { name: 'Agora não' }))

    expect(onDismiss).toHaveBeenCalledTimes(1)
    expect(mock).not.toHaveBeenCalled()
  })

  it('sem conexão, "Enviar" fica desabilitado mesmo com opção marcada, e o aviso diz por quê', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const mock = stubFetch()
    renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '8' }))

    expect(send().disabled).toBe(true)
    expect(screen.getByText('Sem conexão. Conecte-se para enviar sua resposta.')).toBeTruthy()
    fireEvent.click(send())
    expect(mock).not.toHaveBeenCalled()
  })

  it('nada é guardado no navegador (localStorage e sessionStorage ficam vazios)', async () => {
    stubFetch()
    renderPrompt()

    fireEvent.click(screen.getByRole('radio', { name: '9' }))
    fireEvent.click(send())
    await screen.findByText('Obrigado pela resposta.')

    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })
})
