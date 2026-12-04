/*
 * Contador de pendências (docs/design-painel-administrativo.md, 5.5 e 12.1, resposta 5). A API
 * devolve três números; quem soma é o painel, conforme o perfil: o que a pessoa aprova ou resolve.
 */
export function sumPending(role, { requested, pendingApproval, awaitingOutcome }) {
  const owner = role === 'OWNER'

  return requested + awaitingOutcome + (owner ? pendingApproval : 0)
}

/** Texto da pílula: o número, "99+" acima de 99 e nada para zero (sem pílula). */
export function badgeText(count) {
  if (count <= 0) {
    return null
  }

  return count > 99 ? '99+' : String(count)
}
