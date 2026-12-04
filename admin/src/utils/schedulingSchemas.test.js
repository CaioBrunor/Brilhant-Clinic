import { describe, expect, it } from 'vitest'
import { offsiteWindow } from './agendaWindow.js'
import { buildAppointmentBody, buildBlockBody, createAppointmentSchema, createBlockSchema } from './schedulingSchemas.js'

const TODAY = '2026-11-24'

const issues = (result) => result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message }))

describe('offsiteWindow', () => {
  it('registrar consulta vale de 60 dias atrás a 180 à frente, para os dois perfis', () => {
    expect(offsiteWindow(TODAY)).toEqual({ min: '2026-09-25', max: '2027-05-23' })
  })
})

describe('createAppointmentSchema', () => {
  const schema = createAppointmentSchema(TODAY)
  const valid = {
    guestName: '  Maria Silva ',
    guestPhone: '(83) 98808-1231',
    serviceId: 's1',
    date: '2026-11-25',
    hour: '09',
    minute: '15',
    outsideHours: false,
  }

  it('aceita os dados e limpa o nome', () => {
    const result = schema.safeParse(valid)

    expect(result.success).toBe(true)
    expect(result.data.guestName).toBe('Maria Silva')
  })

  it('pede nome (1 a 100, sem caractere de controle), telefone, procedimento, data e horário', () => {
    const result = schema.safeParse({ guestName: '', guestPhone: '', serviceId: '', date: '', hour: '', minute: '', outsideHours: false })

    expect(issues(result).map(({ path }) => path).sort()).toEqual(['date', 'guestName', 'guestPhone', 'hour', 'minute', 'serviceId'].sort())
  })

  it('nome com mais de 100 caracteres ou com caractere de controle é recusado', () => {
    expect(issues(schema.safeParse({ ...valid, guestName: 'a'.repeat(101) }))[0].path).toBe('guestName')
    expect(issues(schema.safeParse({ ...valid, guestName: 'Maria\u0007' }))[0].path).toBe('guestName')
  })

  it('telefone fora do padrão brasileiro é recusado', () => {
    expect(issues(schema.safeParse({ ...valid, guestPhone: '12345' }))).toEqual([
      { path: 'guestPhone', message: 'Informe o telefone com DDD.' },
    ])
  })

  it.each([
    ['2026-09-24', 'antes da janela'],
    ['2027-05-24', 'depois da janela'],
  ])('data %s (%s) é recusada com a mensagem da janela', (date) => {
    expect(issues(schema.safeParse({ ...valid, date }))).toEqual([
      { path: 'date', message: 'A data precisa estar entre 60 dias atrás e 180 dias à frente.' },
    ])
  })

  it('os extremos da janela valem', () => {
    expect(schema.safeParse({ ...valid, date: '2026-09-25' }).success).toBe(true)
    expect(schema.safeParse({ ...valid, date: '2027-05-23' }).success).toBe(true)
  })

  it('uma data que não existe é recusada', () => {
    expect(issues(schema.safeParse({ ...valid, date: '2026-02-30' }))[0].path).toBe('date')
  })
})

describe('buildAppointmentBody', () => {
  const values = {
    guestName: 'Maria Silva',
    guestPhone: '(83) 98808-1231',
    serviceId: 's1',
    date: '2026-11-25',
    hour: '09',
    minute: '15',
    outsideHours: true,
  }

  it('monta o corpo do contrato, com o horário "HH:MM" e a profissional escolhida', () => {
    expect(buildAppointmentBody(values, 'p1', 'OWNER')).toEqual({
      serviceId: 's1',
      professionalId: 'p1',
      date: '2026-11-25',
      time: '09:15',
      guestName: 'Maria Silva',
      guestPhone: '(83) 98808-1231',
      outsideHours: true,
    })
  })

  it('"fora do horário" só viaja quando a proprietária marca: a recepção que enviar leva 422', () => {
    expect(buildAppointmentBody(values, 'p1', 'RECEPTION')).not.toHaveProperty('outsideHours')
    expect(buildAppointmentBody({ ...values, outsideHours: false }, 'p1', 'OWNER')).not.toHaveProperty('outsideHours')
  })

  it('nunca leva campo de valor nem de estado', () => {
    const keys = Object.keys(buildAppointmentBody(values, 'p1', 'OWNER'))

    expect(keys.some((key) => /price|amount|cents|status|role/i.test(key))).toBe(false)
  })
})

describe('createBlockSchema', () => {
  const schema = createBlockSchema(TODAY)

  it('dia inteiro: "De" e "Até", até 31 dias', () => {
    expect(schema.safeParse({ kind: 'day', fromDate: '2026-11-25', toDate: '2026-11-25', reason: '' }).success).toBe(true)
    expect(schema.safeParse({ kind: 'day', fromDate: '2026-11-25', toDate: '2026-12-25', reason: '' }).success).toBe(true)
    expect(issues(schema.safeParse({ kind: 'day', fromDate: '2026-11-25', toDate: '2026-12-26', reason: '' }))).toEqual([
      { path: 'toDate', message: 'O bloqueio de dias vai até 31 dias.' },
    ])
  })

  it('"Até" não pode ser antes de "De"', () => {
    expect(issues(schema.safeParse({ kind: 'day', fromDate: '2026-11-25', toDate: '2026-11-24', reason: '' }))[0]).toEqual({
      path: 'toDate',
      message: 'A data final não pode ser antes da inicial.',
    })
  })

  it('não bloqueia dias que já passaram', () => {
    expect(issues(schema.safeParse({ kind: 'day', fromDate: '2026-11-23', toDate: '2026-11-25', reason: '' }))[0].path).toBe('fromDate')
  })

  it('período: data, "Das" e "Às" com o início antes do fim', () => {
    const base = { kind: 'period', fromDate: '2026-11-25', startHour: '12', startMinute: '00', endHour: '14', endMinute: '00', reason: '' }

    expect(schema.safeParse(base).success).toBe(true)
    expect(issues(schema.safeParse({ ...base, endHour: '12' }))).toEqual([
      { path: 'endHour', message: 'O horário final precisa ser depois do inicial.' },
    ])
    expect(issues(schema.safeParse({ ...base, startHour: '', startMinute: '' }))[0].path).toBe('startHour')
  })

  it('motivo: até 200 caracteres', () => {
    expect(schema.safeParse({ kind: 'day', fromDate: '2026-11-25', toDate: '2026-11-25', reason: 'a'.repeat(200) }).success).toBe(true)
    expect(issues(schema.safeParse({ kind: 'day', fromDate: '2026-11-25', toDate: '2026-11-25', reason: 'a'.repeat(201) }))[0].path).toBe('reason')
  })
})

describe('buildBlockBody', () => {
  it('dia inteiro: sem horas', () => {
    expect(buildBlockBody({ kind: 'day', fromDate: '2026-11-25', toDate: '2026-11-27', reason: ' Feriado ' }, 'p1')).toEqual({
      professionalId: 'p1',
      fromDate: '2026-11-25',
      toDate: '2026-11-27',
      reason: 'Feriado',
    })
  })

  it('período: um dia só, com as horas, e sem motivo quando está em branco', () => {
    expect(
      buildBlockBody(
        { kind: 'period', fromDate: '2026-11-25', startHour: '12', startMinute: '00', endHour: '14', endMinute: '30', reason: '   ' },
        'p1',
      ),
    ).toEqual({
      professionalId: 'p1',
      fromDate: '2026-11-25',
      toDate: '2026-11-25',
      startTime: '12:00',
      endTime: '14:30',
    })
  })
})
