import { dayKeyOf } from './clinicDate.js'

/** "07/12/2026" (data da clínica) a partir de um instante ISO. */
export function formatDate(iso) {
  const key = dayKeyOf(iso)

  return `${key.slice(8, 10)}/${key.slice(5, 7)}/${key.slice(0, 4)}`
}

/** "07-12-2026": a data do título do documento impresso (barra não serve em nome de arquivo). */
export const formatDateForFile = (iso) => formatDate(iso).replaceAll('/', '-')
