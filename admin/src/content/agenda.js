/*
 * Textos da Agenda, do detalhe da consulta, das ações e do contador de pendências
 * (docs/design-painel-administrativo.md, seções 6.5 a 6.9 e 7.3 a 7.5). Nenhum texto fala em
 * valor: a agenda não mostra dinheiro para nenhum perfil. O sistema não envia mensagem a
 * ninguém (CLAUDE.md, seção 3.7): os textos nunca prometem aviso ao paciente.
 */
export const statusContent = {
  REQUESTED: 'Aguardando confirmação',
  PENDING_APPROVAL: 'Aguardando aprovação',
  CONFIRMED: 'Confirmada',
  COMPLETED: 'Realizada',
  NO_SHOW: 'Faltou',
  CANCELLED: 'Cancelada',
  DECLINED: 'Recusada',
  // Não é estado da API: consulta confirmada que já terminou e ainda não tem resultado.
  AWAITING_OUTCOME: 'Sem resultado',
}

export const originContent = {
  badge: 'Por fora',
  site: 'Pedido do site',
  offsite: (name) => (name ? `Registrada por ${name}` : 'Registrada por fora'),
}

export const agendaContent = {
  pageTitle: 'Agenda',
  pending: {
    // Texto da região aria-live: só quando o número aumenta.
    announce: (count) => (count === 1 ? 'Há 1 pendência.' : `Há ${count} pendências.`),
    // Texto oculto da pílula do contador.
    hidden: (count) => (count === 1 ? '1 pendência' : `${count} pendências`),
  },
  today: 'Hoje',
  noAppointments: 'Nenhuma consulta',
  appointmentCount: (count) => (count === 1 ? '1 consulta' : `${count} consultas`),
  noAppointmentsDay: 'Nenhuma consulta neste dia.',
  registerAppointment: 'Registrar consulta',
  noAppointmentsShort: 'Sem consultas',
  loadFailed: 'Não foi possível carregar a agenda.',
  retry: 'Tentar novamente',
  loading: 'Carregando a agenda',
  outsideWindow: 'A recepção vê a agenda de 60 dias atrás até 180 dias à frente.',
  forbidden: 'Você não tem permissão para ver estas datas.',
  columns: { time: 'Horário', patient: 'Paciente', phone: 'Telefone', service: 'Procedimento', status: 'Estado' },
  tableLabel: (heading) => `Consultas de ${heading}`,
  openDetails: 'Abrir detalhes',
  // Dito depois do texto visível da linha: o nome acessível começa pelo que está na tela.
  rowAction: 'Abrir detalhes',
  period: {
    label: 'Período',
    previousDay: 'Dia anterior',
    nextDay: 'Próximo dia',
    previousWeek: 'Semana anterior',
    nextWeek: 'Próxima semana',
    thisWeek: 'Esta semana',
    // Escolhe um dia direto (celular e desktop): a data da navegação.
    pickDay: 'Ir para o dia',
  },
  block: {
    allDay: 'Dia inteiro bloqueado',
    range: (from, to) => `Bloqueado das ${from} às ${to}`,
  },
  created: {
    ok: 'Consulta registrada.',
    sent: 'Enviada para a aprovação da proprietária.',
  },
}

export const detailContent = {
  title: 'Consulta',
  loading: 'Carregando a consulta',
  loadFailed: 'Não foi possível carregar a consulta.',
  retry: 'Tentar novamente',
  conflict: 'Esta consulta foi atualizada por outra pessoa.',
  forbidden: 'Você não tem permissão para esta ação.',
  tooEarly: 'Ainda não dá para marcar o resultado: a consulta ainda não começou.',
  call: 'Ligar',
  whatsapp: 'WhatsApp',
  contactLabel: 'Contato',
  fields: {
    service: 'Procedimento',
    regions: 'Regiões escolhidas',
    professional: 'Profissional',
    origin: 'Origem',
    receivedAt: 'Recebido em',
  },
  // O paciente que escolheu "Prefiro decidir na consulta". Nunca mostra preço, para nenhum perfil.
  regionsDeferred: 'A decidir na consulta',
  wrongOutcome: 'Marcou errado? Peça à proprietária.',
  at: (heading, time) => `${heading}, ${time}`,
}

/*
 * As ações da consulta. `variant`: a principal é `primary`; as difíceis de desfazer (`hard`) são
 * `alert` e, no diálogo, a opção segura é a principal e recebe o foco. `confirmLabel`/`busyLabel`
 * são do botão do diálogo. `done` é o aviso de resultado.
 * "Marcar como realizada" da proprietária é, por ora, só `complete` (sem valor): a conclusão com o
 * valor recebido e o botão "Informar depois" entram com o Financeiro (F3).
 */
export const actionContent = {
  confirm: {
    label: 'Confirmar',
    variant: 'primary',
    hard: false,
    title: 'Confirmar este pedido?',
    text: (name, when) =>
      `Confirmar o pedido de ${name} para ${when}? O paciente passa a ver "Confirmado" em Minha agenda.`,
    confirmLabel: 'Confirmar pedido',
    busyLabel: 'Confirmando',
    done: (name) => `Pedido de ${name} confirmado.`,
  },
  decline: {
    label: 'Recusar',
    variant: 'alert',
    hard: true,
    title: 'Recusar este pedido?',
    text: (name, when) =>
      `Recusar o pedido de ${name} para ${when}? O paciente vê "Não confirmado pela clínica" em Minha agenda. Isto não pode ser desfeito.`,
    confirmLabel: 'Recusar pedido',
    busyLabel: 'Recusando',
    done: (name) => `Pedido de ${name} recusado.`,
  },
  approve: {
    label: 'Aprovar',
    variant: 'primary',
    hard: false,
    title: 'Aprovar este registro?',
    text: (name, when) => `Aprovar o registro de ${name} para ${when}? A consulta passa a ficar confirmada.`,
    confirmLabel: 'Aprovar registro',
    busyLabel: 'Aprovando',
    done: (name) => `Registro de ${name} aprovado.`,
  },
  reject: {
    label: 'Reprovar',
    variant: 'alert',
    hard: true,
    title: 'Reprovar este registro?',
    text: (name, when) =>
      `Reprovar o registro de ${name} para ${when}? O horário volta a ficar livre. Isto não pode ser desfeito.`,
    confirmLabel: 'Reprovar registro',
    busyLabel: 'Reprovando',
    done: (name) => `Registro de ${name} reprovado.`,
  },
  withdraw: {
    label: 'Retirar',
    variant: 'alert',
    hard: true,
    title: 'Retirar este registro?',
    text: (name, when) =>
      `Retirar o seu registro de ${name} para ${when}? O horário volta a ficar livre. Use para corrigir um erro de digitação.`,
    confirmLabel: 'Retirar registro',
    busyLabel: 'Retirando',
    done: (name) => `Registro de ${name} retirado.`,
  },
  cancel: {
    label: 'Cancelar consulta',
    variant: 'alert',
    hard: true,
    title: 'Cancelar esta consulta?',
    text: (name, when) =>
      `Cancelar a consulta de ${name} em ${when}? O horário volta a ficar livre. O sistema não avisa o paciente: fale com ele. Isto não pode ser desfeito.`,
    keepLabel: 'Manter consulta',
    confirmLabel: 'Cancelar consulta',
    busyLabel: 'Cancelando',
    done: (name) => `Consulta de ${name} cancelada.`,
  },
  complete: {
    // A recepção diz "Compareceu"; a proprietária, "Marcar como realizada". O texto muda com o perfil.
    label: { RECEPTION: 'Compareceu', OWNER: 'Marcar como realizada' },
    variant: 'primary',
    hard: false,
    title: { RECEPTION: 'Marcar que o paciente compareceu?', OWNER: 'Marcar como realizada?' },
    text: {
      RECEPTION: (name, when) =>
        `Marcar que ${name} compareceu à consulta de ${when}? Só a proprietária pode desfazer.`,
      OWNER: (name, when) => `Marcar a consulta de ${name} em ${when} como realizada?`,
    },
    confirmLabel: { RECEPTION: 'Compareceu', OWNER: 'Marcar como realizada' },
    busyLabel: { RECEPTION: 'Registrando', OWNER: 'Marcando' },
    done: {
      RECEPTION: (name) => `Presença de ${name} registrada.`,
      OWNER: (name) => `Consulta de ${name} marcada como realizada.`,
    },
  },
  noShow: {
    label: 'Faltou',
    variant: 'alert',
    hard: true,
    title: 'Marcar falta?',
    text: (name, when) =>
      `Marcar que ${name} faltou à consulta de ${when}? O paciente vê "Não compareceu" em Minha agenda. Só a proprietária pode desfazer.`,
    confirmLabel: 'Marcar falta',
    busyLabel: 'Registrando',
    done: (name) => `Falta de ${name} registrada.`,
  },
  // Só a proprietária. Abre o diálogo de valor (components/IncomeDialog); aqui, só o aviso de resultado.
  reportIncome: {
    label: 'Informar valor',
    variant: 'secondary',
    hard: false,
    done: (name) => `Valor da consulta de ${name} registrado.`,
  },
  reopen: {
    label: 'Desfazer resultado',
    variant: 'secondary',
    hard: true,
    title: 'Desfazer o resultado?',
    text: (name, when) =>
      `Desfazer o resultado da consulta de ${name} em ${when}? Ela volta a ficar confirmada e pode ser marcada de novo. Se havia um valor informado, ele é apagado.`,
    confirmLabel: 'Desfazer resultado',
    busyLabel: 'Desfazendo',
    done: (name) => `Resultado da consulta de ${name} desfeito.`,
  },
}

export const dialogContent = {
  keep: 'Voltar',
  offline: 'Sem conexão. Esta ação fica desativada até a conexão voltar.',
}

/* Pedidos (docs/design-painel-administrativo.md, 6.14 e 7.5). */
export const requestsContent = {
  pageTitle: 'Pedidos',
  loading: 'Carregando os pedidos',
  loadFailed: 'Não foi possível carregar os pedidos.',
  retry: 'Tentar novamente',
  loadMore: 'Carregar mais',
  loadingMore: 'Carregando',
  loadMoreFailed: 'Não foi possível carregar mais pedidos. Tente de novo.',
  conflict: 'Esta consulta foi atualizada por outra pessoa. A lista foi atualizada.',
  groups: {
    requested: {
      title: 'Pedidos do site',
      empty: 'Nenhum pedido novo do site.',
      createdLabel: 'Pedido feito em',
    },
    pendingApproval: {
      title: { OWNER: 'Aguardando aprovação', RECEPTION: 'Enviados para aprovação' },
      empty: { OWNER: 'Nada aguardando aprovação.', RECEPTION: 'Nenhum registro seu aguardando aprovação.' },
      createdLabel: 'Registro feito em',
    },
    awaitingOutcome: {
      title: 'Consultas sem resultado',
      empty: 'Nenhuma consulta sem resultado.',
    },
  },
}

export const timeContent = {
  hour: 'Hora',
  minutes: 'Minutos',
}
