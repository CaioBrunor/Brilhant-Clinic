// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiError, json, OWNER, RECEPTION, stubApi } from '../../test/api.js'
import { appointment, NOW, renderRoute } from '../../test/agenda.jsx'
import { NewAppointmentPage } from './NewAppointmentPage.jsx'

const SERVICES = 'GET /api/admin/services'
const PROFESSIONALS = 'GET /api/admin/professionals'
const APPOINTMENTS = 'GET /api/admin/appointments'
const BLOCKS = 'GET /api/admin/blocks'
const CREATE = 'POST /api/admin/appointments'

const services = [
  { id: 's1', name: 'Design de sorriso', category: 'DENTISTRY', durationMinutes: 60, active: true },
  { id: 's2', name: 'Botox', category: 'FACIAL_HARMONIZATION', durationMinutes: 60, active: true },
  { id: 's3', name: 'Serviço antigo', category: 'DENTISTRY', durationMinutes: 60, active: false },
]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function renderPage({ staff = OWNER, routes = {} } = {}) {
  const api = stubApi({
    [SERVICES]: () => json({ data: { services } }),
    [PROFESSIONALS]: () => json({ data: { professionals: [{ id: 'p1', name: 'Brunna Emanuelly' }] } }),
    [APPOINTMENTS]: () => json({ data: { appointments: [] } }),
    [BLOCKS]: () => json({ data: { blocks: [] } }),
    ...routes,
  })
  const router = renderRoute(<NewAppointmentPage />, {
    staff,
    path: '/consultas/nova',
    extra: [{ path: '/agenda', element: <p>agenda</p> }],
  })

  return { api, router }
}

async function ready() {
  await screen.findByRole('option', { name: 'Design de sorriso' })
}

function fill({ name = 'Maria Silva', phone = '(83) 98808-1231', service = 's1', date = '2026-11-25', hour = '09', minute = '15' } = {}) {
  fireEvent.change(screen.getByLabelText('Nome do paciente'), { target: { value: name } })
  fireEvent.change(screen.getByLabelText('Telefone'), { target: { value: phone } })
  fireEvent.change(screen.getByLabelText('Procedimento'), { target: { value: service } })
  fireEvent.change(screen.getByLabelText('Data'), { target: { value: date } })
  fireEvent.change(screen.getByLabelText('Hora'), { target: { value: hour } })
  fireEvent.change(screen.getByLabelText('Minutos'), { target: { value: minute } })
}

const submitButton = (name) => screen.getByRole('button', { name })

describe('Nova consulta: formulário', () => {
  it('campos na ordem do desenho, com a dica de não escrever dados de saúde e o aviso de finalidade', async () => {
    renderPage()
    await ready()

    expect(screen.getByRole('heading', { level: 1, name: 'Nova consulta' })).toBeTruthy()
    const labels = [...document.querySelectorAll('form label, form legend')].map((node) => node.textContent.trim())
    expect(labels.slice(0, 5)).toEqual(['Nome do paciente', 'Telefone', 'Procedimento', 'Profissional', 'Data'])
    expect(screen.getByText('Só nome e telefone. Não escreva dados de saúde.')).toBeTruthy()
    expect(screen.getByText('Avise o paciente de que o nome e o telefone ficam registrados para o agendamento.')).toBeTruthy()
  })

  it('telefone: digita só os números e o campo põe parênteses, espaço e hífen', async () => {
    renderPage()
    await ready()
    const phone = screen.getByLabelText('Telefone')
    expect(document.getElementById(phone.getAttribute('aria-describedby')).textContent).toBe(
      'Digite só os números, com DDD.',
    )

    fireEvent.change(phone, { target: { value: '83988081231' } })

    expect(phone.value).toBe('(83) 98808-1231')
  })

  it('procedimentos por categoria, só os ativos; a profissional é somente leitura', async () => {
    renderPage()
    await ready()

    expect(screen.getByRole('group', { name: 'Odontologia' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Harmonização facial' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Serviço antigo' })).toBeNull()
    const professional = screen.getByLabelText('Profissional')
    expect(professional.value).toBe('Brunna Emanuelly')
    expect(professional.readOnly).toBe(true)
    expect(screen.getByText('Única profissional da clínica.')).toBeTruthy()
  })

  it('a proprietária vê "Fora do horário de atendimento" e o botão "Registrar consulta"', async () => {
    renderPage({ staff: OWNER })
    await ready()

    expect(screen.getByRole('checkbox', { name: 'Fora do horário de atendimento' })).toBeTruthy()
    expect(submitButton('Registrar consulta')).toBeTruthy()
    expect(screen.queryByText('Vai para a aprovação da proprietária.')).toBeNull()
  })

  it('a recepção vê o aviso "Vai para a aprovação da proprietária." e o botão "Enviar para aprovação", sem a caixa de fora do horário', async () => {
    renderPage({ staff: RECEPTION })
    await ready()

    expect(screen.getByText('Vai para a aprovação da proprietária.')).toBeTruthy()
    expect(submitButton('Enviar para aprovação')).toBeTruthy()
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('enquanto os procedimentos carregam, o botão fica desabilitado e há esqueleto', () => {
    renderPage({ routes: { [SERVICES]: () => new Promise(() => {}) } })

    expect(screen.getByText('Carregando os procedimentos')).toBeTruthy()
    expect(submitButton('Registrar consulta').hasAttribute('disabled')).toBe(true)
  })

  it('falha ao carregar o catálogo: aviso e "Tentar novamente"', async () => {
    let fail = true
    renderPage({ routes: { [SERVICES]: () => (fail ? apiError(500, 'INTERNAL_ERROR') : json({ data: { services } })) } })

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível carregar os procedimentos e a profissional.')
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    await ready()
  })

  it('o cartão "Agenda de <data>" acompanha a data escolhida', async () => {
    renderPage()
    await ready()
    expect(await screen.findByRole('heading', { level: 2, name: 'Agenda de ter., 24 de nov.' })).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2026-11-27' } })

    expect(await screen.findByRole('heading', { level: 2, name: 'Agenda de sex., 27 de nov.' })).toBeTruthy()
  })
})

describe('Nova consulta: validação', () => {
  it('envio vazio: erros nos campos, foco no primeiro e nada enviado', async () => {
    const { api } = renderPage()
    await ready()
    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '' } })

    fireEvent.click(submitButton('Registrar consulta'))

    expect(await screen.findByText('Informe o nome do paciente.')).toBeTruthy()
    expect(screen.getByText('Informe o telefone.')).toBeTruthy()
    expect(screen.getByText('Escolha o procedimento.')).toBeTruthy()
    expect(screen.getByText('Escolha a data.')).toBeTruthy()
    expect(screen.getByText('Escolha o horário.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Nome do paciente')))
    expect(api.callsTo(CREATE)).toHaveLength(0)
  })

  it('data fora da janela de 60 dias atrás a 180 à frente é recusada antes de enviar', async () => {
    const { api } = renderPage()
    await ready()
    fill({ date: '2027-06-01' })

    fireEvent.click(submitButton('Registrar consulta'))

    expect(await screen.findByText('A data precisa estar entre 60 dias atrás e 180 dias à frente.')).toBeTruthy()
    expect(api.callsTo(CREATE)).toHaveLength(0)
  })

  it('o campo de data limita o calendário à janela', async () => {
    renderPage()
    await ready()

    const date = screen.getByLabelText('Data')
    expect(date.getAttribute('min')).toBe('2026-09-25')
    expect(date.getAttribute('max')).toBe('2027-05-23')
  })
})

describe('Nova consulta: enviar', () => {
  const created = (overrides) =>
    json({ data: { appointment: appointment({ id: 'n1', source: 'OFFSITE', ...overrides }) } }, { status: 201 })

  it('proprietária: envia o corpo do contrato (com "fora do horário" se marcado) e vai ao detalhe na Agenda do dia', async () => {
    const { api, router } = renderPage({ routes: { [CREATE]: () => created({ status: 'CONFIRMED' }) } })
    await ready()
    fill()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Fora do horário de atendimento' }))

    fireEvent.click(submitButton('Registrar consulta'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/agenda'))
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).toEqual({
      serviceId: 's1',
      professionalId: 'p1',
      date: '2026-11-25',
      time: '09:15',
      guestName: 'Maria Silva',
      guestPhone: '(83) 98808-1231',
      outsideHours: true,
    })
    expect(router.state.location.search).toBe('?dia=2026-11-25&consulta=n1')
    expect(router.state.location.state).toEqual({ notice: 'created' })
  })

  it('recepção: o corpo NÃO leva outsideHours e o aviso é o de aprovação', async () => {
    const { api, router } = renderPage({
      staff: RECEPTION,
      routes: { [CREATE]: () => created({ status: 'PENDING_APPROVAL' }) },
    })
    await ready()
    fill()

    fireEvent.click(submitButton('Enviar para aprovação'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/agenda'))
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).not.toHaveProperty('outsideHours')
    expect(router.state.location.state).toEqual({ notice: 'sent' })
  })

  it('409 de horário: "Este horário já está ocupado ou bloqueado." e a agenda do dia recarrega', async () => {
    const { api } = renderPage({ routes: { [CREATE]: () => apiError(409, 'SLOT_UNAVAILABLE') } })
    await ready()
    fill()
    await screen.findByRole('heading', { level: 2, name: 'Agenda de qua., 25 de nov.' })
    await screen.findByText('Nenhuma consulta neste dia.')
    const before = api.callsTo(APPOINTMENTS).length

    fireEvent.click(submitButton('Registrar consulta'))

    expect((await screen.findByRole('alert')).textContent).toBe('Este horário já está ocupado ou bloqueado.')
    await waitFor(() => expect(api.callsTo(APPOINTMENTS).length).toBeGreaterThan(before))
  })

  it('409 de limite (20 pendentes) e 429 (10 por hora) têm texto próprio', async () => {
    renderPage({ staff: RECEPTION, routes: { [CREATE]: () => apiError(409, 'PENDING_LIMIT') } })
    await ready()
    fill()
    fireEvent.click(submitButton('Enviar para aprovação'))
    expect((await screen.findByRole('alert')).textContent).toContain('Você já tem 20 registros aguardando aprovação')

    cleanup()
    renderPage({ staff: RECEPTION, routes: { [CREATE]: () => apiError(429, 'TOO_MANY_REQUESTS', 'x', { 'Retry-After': '1800' }) } })
    await ready()
    fill()
    fireEvent.click(submitButton('Enviar para aprovação'))
    expect((await screen.findByRole('alert')).textContent).toBe('Muitas tentativas. Tente de novo em 30 minutos.')
  })

  it('422 de janela: a mensagem da janela; 422 de campo: no próprio campo', async () => {
    renderPage({
      routes: {
        [CREATE]: () =>
          json({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ field: 'date', message: 'Fora da janela.' }] } }, { status: 422 }),
      },
    })
    await ready()
    fill()
    fireEvent.click(submitButton('Registrar consulta'))
    expect((await screen.findByRole('alert')).textContent).toBe('A data precisa estar entre 60 dias atrás e 180 dias à frente.')

    cleanup()
    renderPage({
      routes: {
        [CREATE]: () =>
          json({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ field: 'guestName', message: 'Nome inválido.' }] } }, { status: 422 }),
      },
    })
    await ready()
    fill()
    fireEvent.click(submitButton('Registrar consulta'))
    expect(await screen.findByText('Nome inválido.')).toBeTruthy()
  })

  it('403 e rede: avisos claros e o formulário continua preenchido', async () => {
    renderPage({ routes: { [CREATE]: () => apiError(403, 'FORBIDDEN') } })
    await ready()
    fill()
    fireEvent.click(submitButton('Registrar consulta'))

    expect((await screen.findByRole('alert')).textContent).toBe('Você não tem permissão para esta ação.')
    expect(screen.getByLabelText('Nome do paciente').value).toBe('Maria Silva')
  })

  it('sem conexão, o botão fica desabilitado e nada é enviado', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    const { api } = renderPage()
    await ready()
    fill()

    expect(submitButton('Registrar consulta').hasAttribute('disabled')).toBe(true)
    fireEvent.click(submitButton('Registrar consulta'))

    expect(api.callsTo(CREATE)).toHaveLength(0)
  })

  it('o formulário nunca tem campo de valor, de estado ou de perfil', async () => {
    renderPage()
    await ready()

    const names = [...document.querySelectorAll('form input, form select, form textarea')].map((field) => field.getAttribute('name') ?? '')
    expect(names.some((name) => /price|amount|valor|status|role/i.test(name))).toBe(false)
    expect(within(document.querySelector('form')).queryByText(/R\$/)).toBeNull()
  })
})

describe('Nova consulta: regiões do rosto', () => {
  const faceServices = [
    ...services,
    {
      id: 's4',
      name: 'Toxina',
      category: 'FACIAL_HARMONIZATION',
      durationMinutes: 60,
      active: true,
      faceRegions: [
        { key: 'testa', label: 'Testa' },
        { key: 'nariz', label: 'Nariz' },
      ],
    },
  ]
  const withFace = { [SERVICES]: () => json({ data: { services: faceServices } }) }
  const created = () => json({ data: { appointment: appointment({ id: 'n1', source: 'OFFSITE', status: 'CONFIRMED' }) } }, { status: 201 })

  it('só procedimento com regiões ligadas mostra "Regiões (opcional)", logo depois do procedimento', async () => {
    renderPage({ routes: withFace })
    await ready()

    fireEvent.change(screen.getByLabelText('Procedimento'), { target: { value: 's1' } })
    expect(screen.queryByRole('group', { name: /Regiões/ })).toBeNull()

    fireEvent.change(screen.getByLabelText('Procedimento'), { target: { value: 's4' } })
    const group = screen.getByRole('group', { name: /^Regiões\s*\(opcional\)/ })

    expect(within(group).getAllByRole('checkbox').map((box) => box.closest('label').textContent)).toEqual(['Testa', 'Nariz'])
  })

  it('envia as regiões marcadas (só as chaves) e nada quando nenhuma é marcada', async () => {
    const { api } = renderPage({ routes: { ...withFace, [CREATE]: () => created() } })
    await ready()
    fill({ service: 's4' })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Nariz' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Testa' }))
    fireEvent.click(submitButton('Registrar consulta'))

    await waitFor(() => expect(api.callsTo(CREATE)).toHaveLength(1))
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body).faceRegions).toEqual(['testa', 'nariz'])
  })

  it('sem nenhuma região marcada o corpo não leva faceRegions (vazio é vazio)', async () => {
    const { api } = renderPage({ routes: { ...withFace, [CREATE]: () => created() } })
    await ready()
    fill({ service: 's4' })
    fireEvent.click(submitButton('Registrar consulta'))

    await waitFor(() => expect(api.callsTo(CREATE)).toHaveLength(1))
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).not.toHaveProperty('faceRegions')
  })

  it('as regiões de um procedimento trocado não viajam', async () => {
    const { api } = renderPage({ routes: { ...withFace, [CREATE]: () => created() } })
    await ready()
    fill({ service: 's4' })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Testa' }))
    fireEvent.change(screen.getByLabelText('Procedimento'), { target: { value: 's1' } })
    fireEvent.click(submitButton('Registrar consulta'))

    await waitFor(() => expect(api.callsTo(CREATE)).toHaveLength(1))
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).not.toHaveProperty('faceRegions')
  })

  it('409 FACE_REGIONS_CHANGED: avisa, recarrega os procedimentos e limpa a escolha', async () => {
    const { api } = renderPage({ routes: { ...withFace, [CREATE]: () => apiError(409, 'FACE_REGIONS_CHANGED') } })
    await ready()
    fill({ service: 's4' })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Testa' }))
    fireEvent.click(submitButton('Registrar consulta'))

    expect(await screen.findByText('As regiões deste procedimento mudaram. Confira a lista e escolha de novo.')).toBeTruthy()
    await waitFor(() => expect(api.callsTo(SERVICES)).toHaveLength(2))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Testa' }).checked).toBe(false))
  })
})
