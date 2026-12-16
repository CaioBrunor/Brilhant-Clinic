/*
 * Textos das permissões por pessoa (docs/design-painel-administrativo.md, 19.2; docs/painel-administrativo.md,
 * 17.2). Só a proprietária muda. As oito chaves são as liberáveis; a lista e a ordem são as do design.
 * `auditLabels` são as mesmas permissões em palavras curtas, para a Auditoria.
 */
export const PERMISSION_KEYS = [
  'requests.review',
  'offsite.create',
  'outcome.mark',
  'blocks.manage',
  'stock.manage',
  'indicators.view',
  'anamnesis.view',
  'anamnesis.fill',
]

export const permissionsContent = {
  button: 'Permissões',
  summary: (on, total) => `${on} de ${total} permissões ligadas.`,
  sheetTitle: (name) => `Permissões de ${name}`,
  intro: (firstName) => `Escolha o que ${firstName} pode fazer no painel. Só você muda isto. Vale assim que você salvar.`,
  introDisabled: 'A conta está desativada. As permissões valem quando ela for reativada.',
  always: {
    title: 'Ver a agenda',
    hint: 'Toda a equipe vê a agenda. Isto não pode ser desligado.',
    chip: 'Sempre ligado',
  },
  groups: [
    {
      id: 'requests',
      legend: 'Pedidos e consultas',
      items: [
        {
          key: 'requests.review',
          label: 'Confirmar e recusar pedidos do site',
          hint: 'Responde aos pedidos de horário que chegam pelo site.',
        },
        {
          key: 'offsite.create',
          label: 'Registrar consulta feita por fora',
          hint: 'Anota consultas marcadas por telefone ou pessoalmente. Elas só valem depois que você aprovar.',
        },
        { key: 'outcome.mark', label: 'Marcar compareceu ou faltou', hint: 'Registra se o paciente veio à consulta.' },
      ],
    },
    {
      id: 'agenda',
      legend: 'Agenda, estoque e números',
      items: [
        { key: 'blocks.manage', label: 'Bloquear dias e horários', hint: 'Fecha a agenda em folgas, feriados e imprevistos.' },
        { key: 'stock.manage', label: 'Cuidar do estoque', hint: 'Dar baixa e repor os materiais.' },
        {
          key: 'indicators.view',
          label: 'Ver os indicadores sem dinheiro',
          hint: 'Atendimentos, faltas, retorno de pacientes e estoque. Nenhum valor em reais.',
        },
      ],
    },
    {
      id: 'anamnesis',
      legend: 'Anamnese (dado de saúde)',
      note: 'Anamnese é dado de saúde. Libere só para quem precisa.',
      items: [
        { key: 'anamnesis.view', label: 'Ver anamneses preenchidas', hint: 'Lê e imprime as fichas de saúde dos pacientes.' },
        {
          key: 'anamnesis.fill',
          label: 'Preencher anamnese',
          hint: 'Escolhe o modelo e anota as respostas com o paciente na consulta. Também permite editar a ficha.',
        },
      ],
    },
  ],
  fillNeedsView: 'Ligue "Ver anamneses preenchidas" primeiro.',
  fillTurnedOff: 'Preencher anamnese também foi desligado, porque depende de ver.',
  ownerOnly: {
    title: 'Fica só com você',
    intro: 'Estas áreas nunca são liberadas para a recepção:',
    items: [
      { name: 'Dinheiro:', text: 'ganhos, gastos, vendas e valores recebidos.' },
      { name: 'Equipe:', text: 'convidar, redefinir acesso e desativar pessoas.' },
      { name: 'Auditoria:', text: 'o histórico de tudo que foi feito no painel.' },
      { name: 'Configurações:', text: 'procedimentos, preços e horário de atendimento.' },
      { name: 'Modelos de anamnese:', text: 'criar e editar.' },
      { name: 'Aprovar, cancelar e reabrir consultas.', text: '' },
    ],
  },
  codeLabel: 'Código do autenticador',
  save: 'Salvar permissões',
  saving: 'Salvando',
  saveHint: 'As mudanças só valem depois de Salvar permissões.',
  offline: 'Sem conexão. Volte a ficar online para salvar.',
  loading: 'Carregando as permissões',
  loadFailed: 'Não foi possível carregar as permissões.',
  retry: 'Tentar novamente',
  nothingChanged: 'Nada foi alterado.',
  saved: (name) => `Permissões de ${name} atualizadas.`,
  auditLabels: {
    'requests.review': 'confirmar e recusar pedidos',
    'offsite.create': 'registrar consulta por fora',
    'outcome.mark': 'marcar compareceu ou faltou',
    'blocks.manage': 'bloquear dias e horários',
    'stock.manage': 'cuidar do estoque',
    'indicators.view': 'ver indicadores',
    'anamnesis.view': 'ver anamneses',
    'anamnesis.fill': 'preencher anamnese',
  },
}
