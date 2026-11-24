import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../contexts/useAuth.js'
import { fetchAppointments } from '../services/schedulingApi.js'
import { useApiResource } from './useApiResource.js'

/**
 * Lista de agendamentos do paciente. `scope`: 'upcoming' ou 'history'. A primeira página vem
 * de useApiResource; "carregar mais" acrescenta as seguintes sem perder as já mostradas.
 * Recarregar (ou trocar o escopo) começa de novo pela primeira página.
 */
export function useAppointments(scope) {
  const firstPage = useApiResource((signal) => fetchAppointments({ scope }, signal), scope)
  const [more, setMore] = useState({ base: null, items: [], nextCursor: null, loading: false, failed: false })
  const { expireSession } = useAuth()
  const moreRequest = useRef(null)

  // Ao sair da página, o "carregar mais" em andamento é cancelado.
  useEffect(() => () => moreRequest.current?.abort(), [])

  // As páginas extras só valem para a primeira página a que se somam (identidade do objeto).
  const extra =
    firstPage.data && more.base === firstPage.data
      ? more
      : { items: [], nextCursor: firstPage.data?.nextCursor ?? null, loading: false, failed: false }

  async function loadMore() {
    const base = firstPage.data
    setMore({ ...extra, base, loading: true, failed: false })
    moreRequest.current?.abort()
    const controller = new AbortController()
    moreRequest.current = controller

    try {
      const page = await fetchAppointments({ scope, cursor: extra.nextCursor }, controller.signal)
      setMore((current) => ({
        base,
        items: [...(current.base === base ? current.items : []), ...page.appointments],
        nextCursor: page.nextCursor,
        loading: false,
        failed: false,
      }))
    } catch (error) {
      if (error.name === 'AbortError') {
        return
      }
      if (error.code === 'UNAUTHENTICATED') {
        expireSession()
        return
      }
      setMore((current) => ({ ...current, base, loading: false, failed: true }))
    }
  }

  return {
    status: firstPage.status,
    appointments: [...(firstPage.data?.appointments ?? []), ...extra.items],
    hasMore: extra.nextCursor !== null,
    loadingMore: extra.loading,
    loadMoreFailed: extra.failed,
    loadMore,
    reload: firstPage.reload,
  }
}
