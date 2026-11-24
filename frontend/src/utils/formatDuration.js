const MINUTES_PER_HOUR = 60

/** Duração em português: 60 → "1 hora", 90 → "1 h 30 min", 45 → "45 minutos". */
export function formatDuration(totalMinutes) {
  if (totalMinutes < MINUTES_PER_HOUR) {
    return `${totalMinutes} ${totalMinutes === 1 ? 'minuto' : 'minutos'}`
  }

  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR)
  const minutes = totalMinutes % MINUTES_PER_HOUR

  if (minutes > 0) {
    return `${hours} h ${minutes} min`
  }

  return `${hours} ${hours === 1 ? 'hora' : 'horas'}`
}
