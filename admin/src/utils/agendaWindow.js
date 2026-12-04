import { addDays } from './clinicDate.js'

/*
 * Janela de datas da recepção (docs/painel-administrativo.md, 5.1 e D23): de 60 dias atrás até
 * 180 dias à frente. A proprietária não tem limite. Serve para não oferecer nem pedir o que a API
 * recusaria (403); quem decide é a API.
 */
const RECEPTION_DAYS_BACK = 60
const RECEPTION_DAYS_AHEAD = 180

const windowAround = (today) => ({
  min: addDays(today, -RECEPTION_DAYS_BACK),
  max: addDays(today, RECEPTION_DAYS_AHEAD),
})

/** `{ min, max }` (dias "AAAA-MM-DD", inclusive) para a recepção; null para a proprietária. */
export function agendaWindow(role, today) {
  return role === 'RECEPTION' ? windowAround(today) : null
}

export function isInsideWindow(dayKey, window) {
  return !window || (dayKey >= window.min && dayKey <= window.max)
}

/** Corta o intervalo na janela. Todo fora dela: null (não há o que pedir). */
export function clampRange({ from, to }, window) {
  if (!window) {
    return { from, to }
  }

  const clamped = {
    from: from < window.min ? window.min : from,
    to: to > window.max ? window.max : to,
  }

  return clamped.from > clamped.to ? null : clamped
}

/**
 * Janela para REGISTRAR consulta por fora (D6): de 60 dias atrás a 180 à frente, para os dois
 * perfis (a proprietária também só registra dentro dela). Diferente da janela de ver a agenda.
 */
export function offsiteWindow(today) {
  return windowAround(today)
}
