/**
 * Telefone do usuário para exibir e editar. A API devolve E.164 (+5583988081231); na tela vai
 * no formato nacional "(83) 98808-1231". Fora do padrão brasileiro, devolve o texto como veio.
 */
export function formatPhone(phone) {
  const match = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(phone ?? '')

  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : (phone ?? '')
}
