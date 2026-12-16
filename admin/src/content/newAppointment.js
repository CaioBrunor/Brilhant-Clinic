/*
 * Textos de Nova consulta e de Bloqueios (docs/design-painel-administrativo.md, 7.6 e 7.7). A
 * consulta por fora é de paciente avulso: só nome e telefone, sem campo clínico e sem valor.
 */
export const newAppointmentContent = {
  pageTitle: 'Nova consulta',
  fields: {
    name: 'Nome do paciente',
    nameHint: 'Só nome e telefone. Não escreva dados de saúde.',
    phone: 'Telefone',
    phoneHint: 'Digite só os números, com DDD.',
    service: 'Procedimento',
    servicePlaceholder: 'Escolha o procedimento',
    regions: 'Regiões',
    professional: 'Profissional',
    professionalHint: 'Única profissional da clínica.',
    date: 'Data',
    time: 'Horário',
    outsideHours: 'Fora do horário de atendimento',
  },
  categories: {
    DENTISTRY: 'Odontologia',
    FACIAL_HARMONIZATION: 'Harmonização facial',
  },
  // Finalidade informada na hora (LGPD, art. 9º): o paciente precisa saber o que fica registrado.
  purpose: 'Avise o paciente de que o nome e o telefone ficam registrados para o agendamento.',
  receptionNotice: 'Vai para a aprovação da proprietária.',
  submit: { OWNER: 'Registrar consulta', RECEPTION: 'Enviar para aprovação' },
  submitting: { OWNER: 'Registrando', RECEPTION: 'Enviando' },
  loadingCatalog: 'Carregando os procedimentos',
  catalogFailed: 'Não foi possível carregar os procedimentos e a profissional.',
  retry: 'Tentar novamente',
  dayCard: {
    title: (date) => `Agenda de ${date}`,
    empty: 'Nenhuma consulta neste dia.',
    loadFailed: 'Não foi possível carregar a agenda do dia.',
    outsideWindow: 'Esta data está fora da janela de registro.',
  },
  errors: {
    slotUnavailable: 'Este horário já está ocupado ou bloqueado.',
    pendingLimit:
      'Você já tem 20 registros aguardando aprovação. Espere a proprietária decidir ou retire algum.',
    window: 'A data precisa estar entre 60 dias atrás e 180 dias à frente.',
    notFound: 'Procedimento ou profissional não encontrado. Recarregue a página.',
    validation: 'Confira os campos e tente de novo.',
    forbidden: 'Você não tem permissão para esta ação.',
  },
  validation: {
    nameRequired: 'Informe o nome do paciente.',
    nameTooLong: 'O nome tem no máximo 100 caracteres.',
    nameInvalid: 'O nome tem um caractere que não é aceito.',
    phoneRequired: 'Informe o telefone.',
    phoneInvalid: 'Informe o telefone com DDD.',
    serviceRequired: 'Escolha o procedimento.',
    dateRequired: 'Escolha a data.',
    dateWindow: 'A data precisa estar entre 60 dias atrás e 180 dias à frente.',
    timeRequired: 'Escolha o horário.',
  },
}

export const blocksContent = {
  pageTitle: 'Bloqueios',
  create: 'Novo bloqueio',
  loadFailed: 'Não foi possível carregar os bloqueios.',
  retry: 'Tentar novamente',
  loading: 'Carregando os bloqueios',
  empty: 'Nenhum bloqueio futuro.',
  delete: 'Apagar',
  deleteBlockLabel: (label) => `Apagar o bloqueio: ${label}`,
  windowNote: 'Mostra os bloqueios dos próximos 62 dias.',
  form: {
    title: 'Novo bloqueio',
    kind: 'Tipo de bloqueio',
    kinds: { day: 'Dia inteiro', period: 'Período' },
    from: 'De',
    to: 'Até',
    date: 'Data',
    start: 'Das',
    end: 'Às',
    reason: 'Motivo',
    reasonHint: 'Opcional. Uso interno. Não escreva dados de saúde.',
    reasonCount: (count) => `${count}/200`,
    submit: 'Criar bloqueio',
    submitting: 'Criando',
    catalogFailed: 'Não foi possível carregar a profissional.',
  },
  validation: {
    fromRequired: 'Escolha a data inicial.',
    toRequired: 'Escolha a data final.',
    dateRequired: 'Escolha a data.',
    pastDate: 'Escolha uma data a partir de hoje.',
    toBeforeFrom: 'A data final não pode ser antes da inicial.',
    tooLong: 'O bloqueio de dias vai até 31 dias.',
    startRequired: 'Escolha o horário inicial.',
    endRequired: 'Escolha o horário final.',
    endBeforeStart: 'O horário final precisa ser depois do inicial.',
    reasonTooLong: 'O motivo tem no máximo 200 caracteres.',
  },
  errors: {
    validation: 'Confira os campos e tente de novo.',
    forbidden: 'Você não tem permissão para esta ação.',
    notFound: 'Profissional não encontrada. Recarregue a página.',
  },
  created: {
    plain: 'Bloqueio criado.',
    withConflicts: (count) =>
      count === 1
        ? 'Bloqueio criado. Há 1 consulta neste período. Fale com o paciente.'
        : `Bloqueio criado. Há ${count} consultas neste período. Fale com os pacientes.`,
  },
  deleted: 'Bloqueio apagado. O horário voltou para a agenda.',
  deleteDialog: {
    title: 'Apagar este bloqueio?',
    text: (label) => `Apagar o bloqueio "${label}"? O horário volta a ficar livre para novos pedidos.`,
    confirm: 'Apagar bloqueio',
    busy: 'Apagando',
    conflict: 'Este bloqueio já não existe. A lista foi atualizada.',
  },
}
