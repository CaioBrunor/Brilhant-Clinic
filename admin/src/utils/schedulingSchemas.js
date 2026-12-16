import { z } from 'zod'
import { blocksContent, newAppointmentContent } from '../content/newAppointment.js'
import { offsiteWindow } from './agendaWindow.js'
import { isRealDay } from './dayParam.js'
import { isBrazilianPhone } from './phone.js'

/*
 * Validação de usabilidade de Nova consulta e de Bloqueios. A do servidor é a que vale; estas
 * regras a espelham para dar resposta rápida.
 */
const messages = newAppointmentContent.validation
const blockMessages = blocksContent.validation

// Caractere de controle: códigos 0 a 31 e 127 (quebra de linha, tabulação, campainha...).
const hasControlCharacter = (value) =>
  [...value].some((char) => char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f)
const MAX_BLOCK_DAYS = 31
const MAX_REASON = 200

const daysBetween = (from, to) => Math.round((new Date(`${to}T12:00:00Z`) - new Date(`${from}T12:00:00Z`)) / 86_400_000)

/** Consulta por fora: paciente avulso (nome e telefone), procedimento, data na janela e horário. */
export function createAppointmentSchema(today) {
  const window = offsiteWindow(today)

  return z.object({
    guestName: z
      .string()
      .trim()
      .min(1, { error: messages.nameRequired, abort: true })
      .max(100, messages.nameTooLong)
      .refine((value) => !hasControlCharacter(value), messages.nameInvalid),
    guestPhone: z
      .string()
      .trim()
      .min(1, { error: messages.phoneRequired, abort: true })
      .refine(isBrazilianPhone, messages.phoneInvalid),
    serviceId: z.string().min(1, messages.serviceRequired),
    // Regiões do rosto, só pelo nome (opcional): vazio é vazio, sem "decidir na consulta".
    faceRegions: z.array(z.string()).default([]),
    date: z
      .string()
      .min(1, { error: messages.dateRequired, abort: true })
      .refine((value) => isRealDay(value) && value >= window.min && value <= window.max, messages.dateWindow),
    hour: z.string().min(1, messages.timeRequired),
    minute: z.string().min(1, messages.timeRequired),
    outsideHours: z.boolean(),
  })
}

/**
 * Corpo de POST /appointments. O horário vai como "HH:MM" (a API converte pelo fuso da clínica).
 * `outsideHours` só viaja quando a PROPRIETÁRIA marca: a recepção que o enviar leva 422. `faceRegions` só
 * viaja se alguma região foi marcada (as chaves do catálogo, nunca preço).
 */
export function buildAppointmentBody(values, professionalId, role) {
  const body = {
    serviceId: values.serviceId,
    professionalId,
    date: values.date,
    time: `${values.hour}:${values.minute}`,
    guestName: values.guestName,
    guestPhone: values.guestPhone,
  }

  const withRegions = values.faceRegions?.length > 0 ? { ...body, faceRegions: values.faceRegions } : body

  return role === 'OWNER' && values.outsideHours ? { ...withRegions, outsideHours: true } : withRegions
}

/** Bloqueio: dia inteiro (de/até, até 31 dias) ou período (um dia, das/às, início antes do fim). */
export function createBlockSchema(today) {
  return z
    .object({
      kind: z.enum(['day', 'period']),
      fromDate: z.string(),
      toDate: z.string().optional(),
      startHour: z.string().optional(),
      startMinute: z.string().optional(),
      endHour: z.string().optional(),
      endMinute: z.string().optional(),
      reason: z.string().max(MAX_REASON, blockMessages.reasonTooLong),
    })
    .superRefine((data, context) => {
      const issue = (path, message) => context.addIssue({ code: 'custom', path: [path], message })
      const day = data.kind === 'day'

      if (!isRealDay(data.fromDate)) {
        issue('fromDate', day ? blockMessages.fromRequired : blockMessages.dateRequired)
        return
      }

      if (data.fromDate < today) {
        issue('fromDate', blockMessages.pastDate)
      }

      if (day) {
        if (!isRealDay(data.toDate ?? '')) {
          issue('toDate', blockMessages.toRequired)
        } else if (data.toDate < data.fromDate) {
          issue('toDate', blockMessages.toBeforeFrom)
        } else if (daysBetween(data.fromDate, data.toDate) + 1 > MAX_BLOCK_DAYS) {
          issue('toDate', blockMessages.tooLong)
        }

        return
      }

      if (!data.startHour) {
        issue('startHour', blockMessages.startRequired)
      }
      if (!data.startMinute) {
        issue('startMinute', blockMessages.startRequired)
      }
      if (!data.endHour) {
        issue('endHour', blockMessages.endRequired)
      }
      if (!data.endMinute) {
        issue('endMinute', blockMessages.endRequired)
      }

      if (data.startHour && data.startMinute && data.endHour && data.endMinute) {
        const start = `${data.startHour}:${data.startMinute}`
        const end = `${data.endHour}:${data.endMinute}`

        if (end <= start) {
          issue('endHour', blockMessages.endBeforeStart)
        }
      }
    })
}

/** Corpo de POST /blocks. Dia inteiro: sem horas. Período: um dia só, com as horas. Motivo só se houver. */
export function buildBlockBody(values, professionalId) {
  const reason = values.reason.trim()
  const body =
    values.kind === 'day'
      ? { professionalId, fromDate: values.fromDate, toDate: values.toDate }
      : {
          professionalId,
          fromDate: values.fromDate,
          toDate: values.fromDate,
          startTime: `${values.startHour}:${values.startMinute}`,
          endTime: `${values.endHour}:${values.endMinute}`,
        }

  return reason ? { ...body, reason } : body
}

