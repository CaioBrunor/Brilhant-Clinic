/*
 * Textos do agendamento, de Minha agenda e do histórico (fase 3).
 * O pedido nasce "solicitado": a clínica confirma depois, pelo WhatsApp. Nenhum texto diz que a
 * consulta está confirmada antes disso, e pagamento não é tratado aqui (CLAUDE.md, seção 3.6).
 */

// Provisório (decisão do usuário em 2026-11-18). A janela que vale é a do servidor; este número
// só limita a navegação do calendário.
export const BOOKING_WINDOW_DAYS = 60

export const serviceCategoryLabels = {
  DENTISTRY: 'Odontologia',
  FACIAL_HARMONIZATION: 'Harmonização facial',
}

export const statusLabels = {
  REQUESTED: 'Solicitado: aguardando confirmação da clínica',
  CONFIRMED: 'Confirmado',
  CANCELLED: 'Cancelado',
  COMPLETED: 'Realizado',
  NO_SHOW: 'Não compareceu',
  DECLINED: 'Não confirmado pela clínica',
  // Só defesa: um registro feito pela recepção nunca chega a um paciente com conta.
  PENDING_APPROVAL: 'Em análise pela clínica',
}

export const schedulingContent = {
  title: 'Agendar consulta',
  intro: 'Escolha o dia, o procedimento e o horário. A clínica confirma o seu pedido; acompanhe em Minha agenda.',
  loading: 'Carregando os procedimentos',
  loadFailed: 'Não foi possível carregar a agenda agora.',
  retry: 'Tentar novamente',
  steps: {
    date: 'Dia',
    service: 'Procedimento',
    time: 'Horário',
    // Texto só para leitor de tela, depois do título do passo: "Dia, passo 1 de 3, concluído".
    position: (number) => `, passo ${number} de 3`,
    done: ', concluído',
  },
  calendar: {
    previousMonth: 'Mês anterior',
    nextMonth: 'Próximo mês',
    weekdays: ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'],
    weekdayShort: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
    selected: 'selecionado',
    unavailable: 'sem horários',
    loadingDays: 'Carregando os dias com horário',
    daysFailed: 'Não foi possível carregar os dias com horário.',
    legend: 'Dias riscados não têm horário livre. O ponto marca hoje.',
    keyboardHint: 'Use as setas do teclado para mudar de dia.',
  },
  serviceSummary: {
    duration: 'Duração média',
    durationToConfirm: 'a confirmar com a clínica',
    price: 'Valor',
    priceToConfirm: 'a confirmar com a clínica',
    payment: 'O pagamento é feito direto com a clínica, presencialmente ou pelo WhatsApp.',
  },
  /*
   * Rosto com regiões (docs/design-area-do-paciente.md, 4.12). O preço é informação da escolha,
   * não transação: nada aqui fala em pagar. Sem preço cadastrado, "a confirmar com a clínica".
   */
  faceRegions: {
    title: 'Região',
    // Texto só para leitor de tela, depois do título do painel (que não é um passo numerado).
    complement: ', complemento do passo 2 de 3',
    legend: 'Regiões deste procedimento',
    instruction: 'Toque no rosto ou marque na lista as regiões que você quer tratar.',
    priceToConfirm: 'a confirmar com a clínica',
    deferredOption: 'Prefiro decidir na consulta',
    none: 'Nenhuma região escolhida.',
    total: 'Total das regiões',
    totalDeferred: 'a definir na consulta',
    // Valor do resumo do horário enquanto nenhuma região foi escolhida.
    choose: 'Escolha as regiões',
    meta: (count) => (count === 1 ? '1 escolhida' : `${count} escolhidas`),
    metaDeferred: 'Na consulta',
    unpriced: (count) =>
      count === 1
        ? 'Mais 1 região a confirmar com a clínica.'
        : `Mais ${count} regiões a confirmar com a clínica.`,
    unavailable: (name, service) => `${name} não está disponível para ${service}.`,
    count: (count) => (count === 1 ? '1 região' : `${count} regiões`),
    // Observação de uma região, ligada pela chave do catálogo (a API só manda a chave e o nome).
    notes: { 'pes-de-galinha': 'Os dois lados juntos' },
    actionChoiceDeferred: 'regiões na consulta',
    announce: {
      chosen: (name) => `${name} escolhida.`,
      removed: (name) => `${name} removida.`,
      clearedDeferred: 'Decisão na consulta desmarcada.',
      deferred: 'Decisão na consulta escolhida.',
      clearedRegions: 'Regiões desmarcadas.',
      deferredRemoved: 'Decisão na consulta removida.',
      total: (price) => `total ${price}`,
    },
  },
  professional: {
    label: 'Profissional',
    // Registros da Brunna Emanuelly, a única profissional da clínica (decisão do usuário em
    // 2026-11-18), informados pelo usuário em 2026-11-23. Se a clínica tiver outros
    // profissionais, os registros devem ir para o banco junto com cada profissional.
    registrations: ['CRO-PB 11782', 'PB-EPAO-1329'],
    // Foto e banner da profissional, com a autorização dela (enviados em 2026-11-24).
    // Arquivos gerados por scripts/generate-agendamento-photos.py, fora do cache do service worker.
    bannerAlt: 'Recepção da Brilhant Clinic, com o consultório ao fundo.',
    banner: {
      src: '/images/agendamento/brunna-banner-720.webp',
      srcSet:
        '/images/agendamento/brunna-banner-720.webp 720w, /images/agendamento/brunna-banner-1320.webp 1320w',
      // Largura do card: 20 rem a partir de 48 rem; no celular, a tela menos as margens e o padding.
      sizes: '(min-width: 48rem) 20rem, calc(100vw - 4rem)',
      width: 1320,
      height: 767,
    },
    photo: {
      src: '/images/agendamento/brunna-foto-160.webp',
      srcSet:
        '/images/agendamento/brunna-foto-160.webp 160w, /images/agendamento/brunna-foto-320.webp 320w',
      sizes: '3.5rem',
      width: 320,
      height: 320,
    },
  },
  slots: {
    loading: 'Carregando os horários',
    failed: 'Não foi possível carregar os horários.',
    busy: 'ocupado',
    noneToday: 'Não há horários livres neste dia.',
    suggestIntro: 'Dias com horário livre mais próximos:',
    suggestEmpty: 'Não há outros dias com horário livre neste mês. Veja o mês seguinte no calendário.',
  },
  submit: {
    label: 'Agendar',
    submitting: 'Enviando',
    // "Falta escolher: dia, procedimento e horário." (só o que falta, ver utils/schedulingSummary.js).
    missingPrefix: 'Falta escolher:',
    missing: { date: 'dia', service: 'procedimento', region: 'região', time: 'horário' },
  },
  success: {
    title: 'Pedido enviado',
    status: 'Solicitado: aguardando confirmação da clínica.',
    whatsapp: 'A clínica vai confirmar pelo WhatsApp.',
    summary: {
      service: 'Procedimento',
      day: 'Dia',
      time: 'Horário',
      professional: 'Profissional',
      regions: 'Regiões',
      regionsDeferred: 'A definir na consulta',
    },
    seeAgenda: 'Ver minha agenda',
    another: 'Agendar outra consulta',
  },
  errors: {
    slotUnavailable:
      'Esse horário acabou de ser reservado por outra pessoa. Os horários foram atualizados: escolha outro.',
    appointmentLimit:
      'Você já atingiu o limite de agendamentos ativos. Veja os seus pedidos em Minha agenda.',
    tooManyRequests: 'Muitas tentativas.',
    retryIn: 'Tente novamente em',
    retryLater: 'Tente novamente mais tarde.',
    validation: 'Não foi possível processar o pedido. Confira a escolha e tente novamente.',
    cancelWindowClosed:
      'O prazo de 24 horas para cancelar pelo site já passou. Fale com a clínica pelo WhatsApp.',
    notCancellable: 'Esta consulta não pode mais ser cancelada.',
    notFound: 'Não encontramos esta consulta.',
    // O servidor recusou porque as regiões ou os preços mudaram desde que a tela os mostrou.
    regionsChanged: 'Os valores das regiões foram atualizados. Confira antes de agendar.',
    regionsRefreshFailed:
      'Os valores das regiões mudaram e não foi possível atualizá-los agora. Tente novamente.',
  },
}

export const agendaContent = {
  title: 'Minha agenda',
  intro: 'Seus próximos atendimentos.',
  loading: 'Carregando seus agendamentos',
  loadFailed: 'Não foi possível carregar seus agendamentos agora.',
  retry: 'Tentar novamente',
  empty: 'Você não tem consultas marcadas.',
  emptyAction: 'Agendar consulta',
  cancel: 'Cancelar consulta',
  cancelledNotice: 'Consulta cancelada.',
  tooLateToCancel:
    'Para cancelar com menos de 24 h, fale com a clínica pelo WhatsApp.',
  tooLateAction: 'Falar com a clínica',
  tooLateGreeting: 'Olá! Preciso cancelar uma consulta marcada pelo site da Brilhant Clinic.',
  declinedGuidance: 'Fale com a clínica pelo WhatsApp para escolher outro horário.',
  declinedGreeting:
    'Olá! Meu pedido de consulta pelo site da Brilhant Clinic não foi confirmado e gostaria de escolher outro horário.',
  fields: {
    service: 'Procedimento',
    professional: 'Profissional',
  },
  // Só os nomes: o preço da região aparece na escolha e não volta depois do pedido.
  regions: (names) => `Regiões: ${names}`,
  regionsDeferred: 'Regiões: a definir na consulta',
  dialog: {
    title: 'Cancelar esta consulta?',
    keep: 'Manter consulta',
    confirm: 'Cancelar consulta',
    confirming: 'Cancelando',
    detail: 'O horário volta a ficar livre para outras pessoas.',
  },
}

export const historyContent = {
  title: 'Histórico',
  intro: 'Consultas passadas e canceladas, da mais recente para a mais antiga.',
  loading: 'Carregando o histórico',
  loadFailed: 'Não foi possível carregar o histórico agora.',
  retry: 'Tentar novamente',
  empty: 'Você ainda não tem consultas no histórico.',
  loadMore: 'Carregar mais',
  loadingMore: 'Carregando',
  loadMoreFailed: 'Não foi possível carregar mais consultas. Tente novamente.',
}

/*
 * Nota do paciente (NPS), no topo de Minha agenda: uma pergunta de 0 a 10, opcional, sem texto
 * livre. O aviso não promete anonimato: a nota fica ligada à consulta; a equipe só vê o resultado
 * geral do mês.
 */
export const ratingContent = {
  question: 'De 0 a 10, quanto você recomendaria a Brilhant Clinic a um amigo ou familiar?',
  appointment: (day, service) => `Consulta de ${day}, ${service}`,
  // O rótulo falado de cada opção; as pontas dizem o que significam.
  optionLabel: (score) => {
    if (score === 0) {
      return '0, não recomendaria'
    }

    return score === 10 ? '10, recomendaria com certeza' : String(score)
  },
  lowEnd: '0 — Não recomendaria',
  highEnd: '10 — Recomendaria com certeza',
  hint: 'Resposta opcional. A equipe vê só o resultado geral do mês.',
  send: 'Enviar',
  sending: 'Enviando',
  later: 'Agora não',
  thanks: 'Obrigado pela resposta.',
  alreadyRated: 'Você já respondeu sobre esta consulta.',
  notAllowed: 'Esta consulta não pode mais ser avaliada.',
  failed: 'Não foi possível enviar sua resposta. Tente de novo.',
  offline: 'Sem conexão. Conecte-se para enviar sua resposta.',
}
