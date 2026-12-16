/*
 * Textos do Estoque com quantidade (docs/painel-administrativo.md, seção 18; docs/design-painel-administrativo.md,
 * 7.9.2). O produto tem nome, unidade, quantidade e, só para quem vê dinheiro, valor. A palavra é sempre
 * "produto" (nunca "item"); as ações são Adicionar, Repor, Corrigir, Histórico, Editar, Remover e Restaurar.
 * "Acabou", "Reposto" e "Desfazer" saíram: um engano se acerta com "Corrigir", que fica no histórico.
 */

// A lista fixa de unidades (singular e plural). A chave é o código que a API grava.
export const UNITS = {
  unidade: ['unidade', 'unidades'],
  frasco: ['frasco', 'frascos'],
  ampola: ['ampola', 'ampolas'],
  seringa: ['seringa', 'seringas'],
  caixa: ['caixa', 'caixas'],
  pacote: ['pacote', 'pacotes'],
  tubo: ['tubo', 'tubos'],
  par: ['par', 'pares'],
}

export const DEFAULT_UNIT = 'unidade'

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1)

export const stockContent = {
  pageTitle: 'Estoque',
  usage:
    'Aqui você vê quanto resta de cada produto. A quantidade diminui sozinha quando uma consulta é concluída; use “Repor” quando chegar mais.',
  add: 'Adicionar produto',
  loadFailed: 'Não foi possível carregar o estoque.',
  retry: 'Tentar novamente',
  loading: 'Carregando o estoque',
  inUse: 'Produtos em uso',
  unitOptions: Object.entries(UNITS).map(([value, [singular]]) => ({ value, label: capitalize(singular) })),
  empty: {
    title: 'Nenhum produto no estoque ainda',
    text: 'Aqui você acompanha quanto resta de cada produto. Adicione o primeiro e diga quantos há; depois ligue-o aos procedimentos que o usam e a quantidade diminui sozinha.',
    onlyRemoved: 'Nenhum produto na lista.',
  },
  search: {
    label: 'Buscar produto',
    found: (count) => (count === 1 ? '1 produto encontrado.' : `${count} produtos encontrados.`),
    none: (term) => `Nenhum produto com “${term}”.`,
    clear: 'Limpar busca',
  },
  summary: {
    label: 'Resumo do estoque',
    products: 'Produtos',
    out: 'Em falta',
    value: 'Valor do estoque',
    left: (count) =>
      `${count} ${count === 1 ? 'produto sem valor ou sem quantidade conferida não entra' : 'produtos sem valor ou sem quantidade conferida não entram'} na soma.`,
  },
  checkNotice: (count) =>
    count === 1
      ? '1 produto veio do estoque antigo e está sem quantidade. Toque em “Informar quantidade” nele.'
      : `${count} produtos vieram do estoque antigo e estão sem quantidade. Toque em “Informar quantidade” em cada um.`,
  // O texto da situação do produto.
  quantityToCheck: 'Quantidade a conferir',
  outChip: 'Em falta',
  checkChip: 'Conferir quantidade',
  removedChip: 'Removido',
  usedIn: {
    label: 'Usado em',
    none: 'Não está ligado a nenhum procedimento. A quantidade só muda quando você repõe ou corrige.',
    one: (name, perAppointment) => `${name} (${perAppointment})`,
    more: (count) => `…e mais ${count}`,
    perAppointment: (quantityText) => `${quantityText} por atendimento`,
  },
  price: {
    unit: (money) => `Valor unitário ${money}`,
    total: (money) => `Total ${money}`,
    none: 'Valor não informado',
  },
  restock: 'Repor',
  correct: 'Corrigir',
  inform: 'Informar quantidade',
  history: 'Histórico',
  edit: 'Editar',
  remove: 'Remover',
  restore: 'Restaurar',
  // O nome do produto entra no rótulo falado, para os botões repetidos da lista serem distintos.
  label: (action, name) => `${action}: ${name}`,
  spoken: { correct: 'Corrigir quantidade' },
  removedSection: {
    title: (count) => `Produtos removidos (${count})`,
    note: 'Estes produtos não aparecem na lista, não recebem reposições nem descontam das consultas. As reposições deles continuam contando nos indicadores.',
  },
  notices: {
    created: (name, quantityText) => `Produto adicionado: ${name}, ${quantityText}.`,
    updated: (name) => `Produto atualizado: ${name}.`,
    restocked: (name, added, quantityText) => `Reposto: ${name}, mais ${added}. Agora há ${quantityText}.`,
    corrected: (name, quantityText) => `Quantidade corrigida: ${name} agora tem ${quantityText}.`,
    informed: (name, quantityText) => `Quantidade informada: ${name} tem ${quantityText}.`,
    deleted: (name) => `Produto removido: ${name}.`,
    archived: (name) => `Produto removido: ${name}. Para voltar com ele, abra “Produtos removidos”, no fim da página.`,
    restored: (name) => `Produto restaurado: ${name}.`,
  },
  errors: {
    inactive: 'Este produto foi removido. Restaure-o para registrar de novo.',
    notFound: 'Este produto não existe mais. A lista foi atualizada.',
    forbidden: 'Você não tem acesso a esta ação.',
  },
  removeDialog: {
    title: (name) => `Remover “${name}”?`,
    stillThere: (quantityText) => `Ainda há ${quantityText}. `,
    neverUsed: (name) =>
      `“${name}” será apagado da lista. Como nunca teve movimento, não fica nada guardado. As consultas concluídas daqui para a frente não descontam mais dele.`,
    used: (name) =>
      `“${name}” sai da lista e deixa de receber reposições e consumos. O histórico dele continua guardado. Dá para restaurar depois, em “Produtos removidos”.`,
    confirm: 'Remover produto',
    busy: 'Removendo',
  },
  form: {
    titleNew: 'Adicionar produto',
    titleEdit: 'Editar produto',
    name: 'Nome do produto',
    nameHint: 'Escreva como a equipe chama o material. Sem dados de pacientes.',
    unit: 'Unidade',
    unitHint: 'Como você conta este produto.',
    quantity: 'Quantidade que tem agora',
    quantityHint: 'Só números. Conte o que está guardado hoje.',
    price: 'Valor de cada unidade',
    priceHint: 'Só números; se tiver centavos, use a vírgula: 120 ou 120,50. Só a proprietária vê este valor.',
    quantityNow: (quantityText) => `Quantidade agora: ${quantityText}. Para mudar, use Repor ou Corrigir.`,
    quantityUnknown: 'Quantidade ainda não informada. Use “Informar quantidade”.',
    submitNew: 'Adicionar produto',
    submittingNew: 'Adicionando',
    submitEdit: 'Salvar produto',
    submittingEdit: 'Salvando',
    exists: 'Já existe um produto com este nome.',
    existsRemoved: (name) => `“${name}” foi removido antes. Restaure-o em vez de criar outro.`,
    restore: (name) => `Restaurar “${name}”`,
    restoring: 'Restaurando',
    nameRequired: 'Digite o nome do produto.',
    nameTooLong: 'Use até 80 caracteres.',
    quantityRequired: 'Digite a quantidade.',
    quantityTooBig: 'A quantidade passa de 99.999.',
    priceInvalid: 'Informe um valor, como 120 ou 120,50.',
    priceZero: 'O valor precisa ser maior que zero. Para tirar o valor, deixe o campo vazio.',
    priceTooBig: 'O valor passa do limite de R$ 1.000.000,00.',
    validation: 'Confira os campos e tente de novo.',
    noChanges: 'Nada foi alterado.',
  },
  usageFields: {
    legend: 'Usado nos procedimentos',
    hint: 'Quando uma consulta destes procedimentos for concluída, a quantidade diminui sozinha. Pode deixar tudo desligado e ligar depois.',
    loading: 'Carregando os procedimentos',
    loadFailed: 'Não foi possível carregar os procedimentos.',
    retry: 'Tentar novamente',
    perAppointment: (serviceName) => `Quantidade usada por atendimento: ${serviceName}`,
    perAppointmentRequired: 'Digite quanto se usa por atendimento.',
    perAppointmentRange: 'Use de 1 a 999.',
    none: 'Nenhum procedimento ativo.',
  },
  restockForm: {
    title: (name) => `Repor: ${name}`,
    now: (quantityText) => `Agora há ${quantityText}.`,
    quantity: 'Quantidade que chegou',
    quantityHint: 'Só o que chegou agora. A quantidade é somada ao que já há.',
    preview: (quantityText) => `Vão ficar ${quantityText}.`,
    price: 'Novo valor de cada unidade (opcional)',
    priceHint: 'Deixe como está se o valor não mudou.',
    submit: 'Registrar reposição',
    submitting: 'Registrando',
    required: 'Digite a quantidade que chegou.',
    atLeastOne: 'Digite 1 ou mais.',
    tooBig: 'O total não pode passar de 99.999.',
  },
  correctForm: {
    title: (name) => `Corrigir quantidade: ${name}`,
    informTitle: (name) => `Informar quantidade: ${name}`,
    now: (quantityText) => `O sistema diz que há ${quantityText}.`,
    informContext: 'Este produto veio do estoque antigo, sem quantidade. Conte quanto há agora.',
    quantity: 'Quantidade certa agora',
    informQuantity: 'Quantas unidades há agora',
    reason: 'Motivo',
    reasons: { COUNT: 'Contagem', LOSS: 'Perda ou quebra', DISCARD: 'Descarte', OTHER: 'Outro motivo' },
    preview: (from, to, text) => `Vai de ${from} para ${to} (${text}).`,
    more: (count) => `${count} a mais`,
    less: (count) => `${count} a menos`,
    same: 'A quantidade é a mesma. Não há nada para corrigir.',
    required: 'Digite a quantidade certa.',
    reasonRequired: 'Escolha o motivo.',
    submit: 'Corrigir quantidade',
    submitting: 'Corrigindo',
    informSubmit: 'Salvar quantidade',
    informSubmitting: 'Salvando',
  },
  historyDialog: {
    title: (name) => `Histórico: ${name}`,
    loading: 'Carregando o histórico',
    loadFailed: 'Não foi possível carregar o histórico.',
    retry: 'Tentar novamente',
    empty: 'Ainda não há movimentos. Reposições, consumos dos procedimentos e correções aparecem aqui.',
    note: 'Os 30 movimentos mais recentes.',
    listLabel: 'Movimentos do produto',
    initial: (quantity) => `Quantidade inicial: ${quantity}`,
    restock: (quantity) => `Reposição: mais ${quantity}`,
    consumption: (quantity, shortfall) =>
      shortfall ? `Consumo: menos ${quantity}; faltou ${shortfall}` : `Consumo: menos ${quantity}`,
    correction: (from, to) => `Correção: de ${from} para ${to}`,
    left: (balance) => `Ficaram ${balance}`,
  },
  alerts: {
    one: (name, quantityText, shortfall) =>
      shortfall > 0
        ? `${name} acabou: faltou ${quantityText} para esta consulta.`
        : `${name} acabou com esta consulta.`,
    many: 'Produtos que acabaram com esta consulta',
    check: 'Confira o estoque e use “Repor” quando chegar mais.',
    goToStock: 'Ir para o Estoque',
  },
}
