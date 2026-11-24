import { useEffect } from 'react'

const SITE_NAME = 'Brilhant Clinic'

/** Define o título da aba. Sem argumento, usa o título da página inicial. */
export function useDocumentTitle(pageTitle) {
  useEffect(() => {
    document.title = pageTitle
      ? `${pageTitle} | ${SITE_NAME}`
      : `${SITE_NAME} | Odontologia e harmonização facial em Campina Grande`
  }, [pageTitle])
}
