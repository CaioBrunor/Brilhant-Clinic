/*
 * A lista de permissões vem do GET /api/admin/auth/me e serve só para esconder o que a pessoa
 * não pode usar. Esconder um botão nunca é o controle de acesso: a API confere de novo.
 */
export function hasPermission(permissions, permission) {
  return Array.isArray(permissions) && permissions.includes(permission)
}

/** Os destinos de navegação que a pessoa pode abrir, na ordem original. */
export function allowedDestinations(destinations, permissions) {
  return destinations.filter(({ permission }) => hasPermission(permissions, permission))
}
