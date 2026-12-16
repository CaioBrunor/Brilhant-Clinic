import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { detailContent } from '../content/agenda.js'
import { fetchAppointment } from '../services/appointmentsApi.js'
import { resolveAction } from '../utils/appointmentActions.js'

/**
 * Estado da folha de detalhe da consulta na Agenda. `sheet` é null (fechada) ou
 * `{ status: 'ready' | 'loading' | 'error', appointment, notice }`.
 *
 * - `open(consulta)`: abre com os dados que já estão em memória (sem esqueleto).
 * - `initialId`: abre por link direto (por exemplo, depois de registrar uma consulta): busca a
 *   consulta, com esqueleto; `initialNotice` é o aviso que acompanha ("Consulta registrada.").
 * - `onDone(consulta, ação)`: a API aceitou a ação; mostra a consulta nova e o aviso de resultado.
 * - `onConflict()`: a consulta mudou (409): avisa "Esta consulta foi atualizada por outra pessoa." e
 *   recarrega os dados dela.
 * - `onChanged()` roda depois de qualquer mudança, para quem usa a folha recarregar a lista e o
 *   contador. `onClosed()` roda ao fechar.
 */
export function useAppointmentSheet({ role, initialId = null, initialNotice = null, onChanged, onClosed }) {
  // Com link direto, a folha já nasce aberta, em "carregando".
  const [sheet, setSheet] = useState(
    initialId ? { status: 'loading', appointment: null, notice: initialNotice } : null,
  )
  const request = useRef(null)
  const currentId = useRef(initialId)

  // Busca a consulta e devolve o novo estado da folha (null se a busca foi cancelada). Não mexe no
  // estado: quem chama aplica o resultado.
  const read = useCallback((id, notice) => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    currentId.current = id

    return fetchAppointment(id, controller.signal).then(
      (appointment) => ({ status: 'ready', appointment, notice }),
      (error) => (error.name === 'AbortError' ? null : { status: 'error', appointment: null, notice: null }),
    )
  }, [])

  const load = useCallback(
    (id, notice) => {
      setSheet({ status: 'loading', appointment: null, notice })
      read(id, notice).then((next) => next && setSheet(next))
    },
    [read],
  )

  // Link direto: a folha já nasceu em "carregando"; busca a consulta uma vez, ao montar.
  const readInitial = useEffectEvent(() => read(initialId, initialNotice))

  useEffect(() => {
    if (initialId) {
      readInitial().then((next) => next && setSheet(next))
    }

    return () => request.current?.abort()
  }, [initialId])

  const open = useCallback((appointment) => {
    request.current?.abort()
    currentId.current = appointment.id
    setSheet({ status: 'ready', appointment, notice: null })
  }, [])

  const close = useCallback(() => {
    request.current?.abort()
    currentId.current = null
    setSheet(null)
    onClosed?.()
  }, [onClosed])

  const onDone = useCallback(
    (appointment, action) => {
      const text = resolveAction(action, role).done(appointment.patient.name)
      // `stockAlerts`: os produtos que acabaram com a consulta (só quando a ação a concluiu).
      setSheet({ status: 'ready', appointment, notice: { tone: 'success', text, stockAlerts: appointment.stockAlerts } })
      onChanged?.()
    },
    [role, onChanged],
  )

  const onConflict = useCallback(() => {
    load(currentId.current, { tone: 'warning', text: detailContent.conflict })
    onChanged?.()
  }, [load, onChanged])

  const retry = useCallback(() => load(currentId.current, null), [load])

  return { sheet, open, close, onDone, onConflict, retry }
}
