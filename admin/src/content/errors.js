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
  // 429 ao carregar uma tela ou conferir a sessão: o limite geral de pedidos, não de tentativas de login.
  tooManyRequests: 'Muitos pedidos em pouco tempo.',
  retryIn: 'Tente de novo em',
  retryLater: 'Tente de novo mais tarde.',
}

/*
 * Textos dos códigos de erro da ampliação de 2026-12-07 (docs/painel-administrativo.md, 17.8), pelo
 * `code` da resposta. O 409 diz que o dado mudou ou que a regra não deixa; a tela mostra o texto no
 * próprio formulário ou aviso (e decide se recarrega). Códigos de validação (422) têm o tratamento de cada campo.
 */
export const conflictMessages = {
  FIXED_EXPENSE_ENTRY: 'Este lançamento entra sozinho todo mês. Para mudar, edite o gasto fixo.',
  FIXED_EXPENSE_ENDED: 'Este gasto fixo já foi encerrado. Para voltar a lançar, cadastre um novo gasto fixo.',
  FIXED_EXPENSE_LIMIT: 'Você já tem 50 gastos fixos em vigor. Encerre ou apague algum para cadastrar outro.',
  FACE_REGIONS_CHANGED: 'As regiões deste procedimento mudaram. Confira a lista e escolha de novo.',
  ANAMNESIS_TEMPLATE_BUILTIN: 'Modelo pronto não se edita. Duplique para editar.',
  ANAMNESIS_TEMPLATE_CHANGED: 'Este modelo foi atualizado por outra pessoa. Abra de novo e confira.',
  ANAMNESIS_NOT_ALLOWED: 'Só dá para preencher a anamnese de uma consulta confirmada ou realizada.',
  ANAMNESIS_EXISTS: 'Esta consulta já tem uma anamnese deste modelo. Abra a que existe.',
  ANAMNESIS_CHANGED: 'Esta anamnese foi atualizada por outra pessoa. Confira e salve de novo.',
  ANAMNESIS_UNAVAILABLE: 'A anamnese está indisponível no momento. Tente de novo mais tarde.',
  STOCK_QUANTITY_CHANGED: 'A quantidade mudou enquanto você corrigia. A lista foi atualizada; confira e corrija de novo.',
  SERVICE_BUSY: 'O sistema está ocupado agora. Tente de novo em instantes.',
  PAYLOAD_TOO_LARGE: 'O conteúdo enviado é grande demais. Reduza o texto e tente de novo.',
}
