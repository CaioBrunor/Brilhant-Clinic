/* Mensagens de falha de comunicação com a API, usadas pelo cliente HTTP. */
export const errorMessages = {
  network: 'Não foi possível falar com o servidor. Verifique sua conexão e tente novamente.',
  timeout: 'O servidor demorou demais para responder. Tente novamente.',
  server: 'O servidor está indisponível no momento. Tente novamente em instantes.',
  unexpected: 'Algo deu errado. Tente novamente.',
  // 403 FORBIDDEN_ORIGIN: o servidor recusou o pedido porque a origem não bateu (não é falta de permissão).
  origin: 'Não foi possível confirmar de onde veio o pedido. Recarregue a página e tente de novo.',
  // 429: o tempo de espera vem do Retry-After da API.
  tooManyAttempts: 'Muitas tentativas.',
  retryIn: 'Tente de novo em',
  retryLater: 'Tente de novo mais tarde.',
}
