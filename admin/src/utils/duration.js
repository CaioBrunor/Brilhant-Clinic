/** "45 minutos", "1 hora", "1 h 30 min", "2 horas": a duração do procedimento em texto. */
export function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  if (hours === 0) {
    return `${rest} ${rest === 1 ? 'minuto' : 'minutos'}`
  }

  if (rest === 0) {
    return `${hours} ${hours === 1 ? 'hora' : 'horas'}`
  }

  return `${hours} h ${rest} min`
}
