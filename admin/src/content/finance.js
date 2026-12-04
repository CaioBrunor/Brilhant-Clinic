/*
 * Textos do Financeiro e do diálogo de valor (docs/design-painel-administrativo.md, 7.4 e 7.10).
 * É registro interno da proprietária: não é cobrança, não fala em "pago", e o pagamento continua
 * sendo tratado com a clínica (CLAUDE.md, seção 3.6). Sem preço cadastrado, o campo fica vazio e
 * nenhum texto fala em valor provisório.
 */
export const incomeContent = {
  title: 'Valor recebido',
  text: 'Registro interno. O pagamento é com a clínica.',
  correctText: 'Corrija o valor já informado. Registro interno.',
  amountLabel: 'Valor',
  loading: 'Carregando o valor',
  loadFailed: 'Não foi possível carregar o valor.',
  retry: 'Tentar novamente',
  // O diálogo é baixado ao abrir; este é o aviso se o download falhar.
  opening: 'Abrindo',
  openFailed: 'Não foi possível abrir. Verifique a conexão e tente de novo.',
  openRetry: 'Tentar de novo',
  back: 'Voltar',
  later: 'Informar depois',
  // Conclui a consulta (já terminou) e grava o valor, numa operação só.
  conclude: { confirm: 'Marcar como realizada', busy: 'Marcando' },
  // A consulta já foi realizada: cria ou corrige o valor.
  correct: { confirm: 'Salvar valor', busy: 'Salvando' },
  actions: { conclude: 'Marcar como realizada', correct: 'Informar valor' },
  done: (name) => `Valor da consulta de ${name} registrado.`,
  errors: {
    stale: 'Esta consulta foi atualizada por outra pessoa.',
    tooEarly: 'Ainda não dá para marcar o resultado: a consulta ainda não começou.',
    forbidden: 'Você não tem permissão para esta ação.',
    validation: 'Confira o valor e tente de novo.',
  },
  validation: {
    required: 'Informe o valor. Use 0 se não houve cobrança.',
    invalid: 'Informe um valor, como 150,00.',
  },
}

export const financeContent = {
  pageTitle: 'Financeiro',
  internalNote: 'Registro interno. Não é cobrança.',
  month: { label: 'Mês', previous: 'Mês anterior', next: 'Próximo mês' },
  missing: {
    title: 'Consultas sem valor informado',
    empty: 'Nenhuma consulta realizada sem valor neste mês.',
    action: 'Informar valor',
    // O nome acessível começa pelo texto visível ("Informar valor").
    actionLabel: (name) => `Informar valor da consulta de ${name}`,
    loadFailed: 'Não foi possível carregar as consultas sem valor.',
    loadMore: 'Carregar mais consultas',
    loadMoreFailed: 'Não foi possível carregar mais consultas.',
    countAtLeast: (count) => `${count} ou mais`,
  },
  entries: {
    title: 'Lançamentos',
    create: 'Novo lançamento',
    filterLegend: 'Mostrar',
    filters: { all: 'Todos', INCOME: 'Ganhos', EXPENSE: 'Gastos' },
    empty: 'Nenhum lançamento neste mês.',
    unnamedPatient: 'Paciente sem nome',
    loadFailed: 'Não foi possível carregar os lançamentos.',
    retry: 'Tentar novamente',
    loadMore: 'Carregar mais',
    loadingMore: 'Carregando',
    loadMoreFailed: 'Não foi possível carregar mais lançamentos. Tente de novo.',
    columns: { date: 'Data', description: 'Descrição', kind: 'Tipo', amount: 'Valor', actions: 'Ações' },
    tableLabel: 'Lançamentos do mês',
    kind: { INCOME: 'Ganho', EXPENSE: 'Gasto' },
    marketing: 'Divulgação',
    appointmentIncome: (service) => `Consulta: ${service}`,
    noDescription: 'Sem descrição',
    edit: 'Editar',
    editLabel: (label) => `Editar o lançamento: ${label}`,
    delete: 'Apagar',
    deleteLabel: (label) => `Apagar o lançamento: ${label}`,
    fixValue: 'Corrigir valor',
    // O nome acessível começa pelo texto visível ("Corrigir valor").
    fixValueLabel: (name) => `Corrigir valor da consulta de ${name}`,
  },
  form: {
    titleNew: 'Novo lançamento',
    titleEdit: 'Editar lançamento',
    kind: 'Tipo',
    kinds: { INCOME: 'Ganho', EXPENSE: 'Gasto' },
    amount: 'Valor',
    date: 'Data',
    category: 'Categoria',
    categoryHint: 'Escolha uma já usada ou escreva uma nova.',
    description: 'Descrição',
    descriptionHint: 'Opcional. Não escreva dados de saúde nem dados de pacientes.',
    marketing: 'Gasto com divulgação',
    marketingHint: 'Entra no custo por paciente novo.',
    submitNew: 'Criar lançamento',
    submitEdit: 'Salvar alterações',
    submitting: 'Salvando',
    noChanges: 'Nada foi alterado.',
  },
  validation: {
    amountRequired: 'Informe o valor.',
    amountInvalid: 'Informe um valor, como 150,00.',
    amountZero: 'O valor do lançamento precisa ser maior que zero.',
    amountTooBig: 'O valor passa do limite de R$ 1.000.000,00.',
    dateRequired: 'Escolha a data.',
    categoryRequired: 'Informe a categoria.',
    categoryTooLong: 'A categoria tem no máximo 40 caracteres.',
    descriptionTooLong: 'A descrição tem no máximo 140 caracteres.',
  },
  notices: {
    created: 'Lançamento criado.',
    updated: 'Lançamento atualizado.',
    deleted: 'Lançamento apagado.',
    incomeSaved: (name) => `Valor da consulta de ${name} registrado.`,
  },
  errors: {
    linkedIncome: 'Este ganho vem de uma consulta. Corrija o valor da consulta.',
    staleIncome: 'Esta consulta foi atualizada por outra pessoa. A lista foi atualizada.',
    notFound: 'Este lançamento já não existe. A lista foi atualizada.',
    validation: 'Confira os campos e tente de novo.',
    forbidden: 'Você não tem permissão para esta ação.',
  },
  deleteDialog: {
    title: 'Apagar este lançamento?',
    text: (label) => `Apagar o lançamento "${label}"? Isto não pode ser desfeito.`,
    confirm: 'Apagar lançamento',
    busy: 'Apagando',
  },
}
