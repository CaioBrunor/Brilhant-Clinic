import { useEffect } from 'react'
import { appContent } from '../content/app.js'
import { usePendingCount } from '../contexts/usePendingCount.js'

/**
 * Título da aba: "Agenda · Painel Brilhant Clinic". Sem argumento, só o nome do painel. Com
 * pendências, leva o número na frente: "(3) Agenda · Painel Brilhant Clinic".
 */
export function useDocumentTitle(pageTitle) {
  const { count } = usePendingCount()

  useEffect(() => {
    const title = pageTitle ? `${pageTitle} · ${appContent.name}` : appContent.name

    document.title = count > 0 ? `(${count}) ${title}` : title
  }, [pageTitle, count])
}
