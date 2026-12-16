/*
 * Textos das Configurações (docs/design-painel-administrativo.md, 7.12), só da proprietária.
 * Procedimentos: duração, preço e ativo. Horário de atendimento: editor semanal. O preço cadastrado
 * é PÚBLICO no site do paciente (decisão de 2026-11-19); sem preço, o site diz "a confirmar com a
 * clínica". Mudar duração ou horário vale só para pedidos novos: as consultas gravadas não mudam.
 */
const plural = (count, singular, pluralForm) => `${count} ${count === 1 ? singular : pluralForm}`

/*
 * O catálogo fixo de 11 regiões do rosto, na ordem do servidor (docs/painel-administrativo.md, 17.4).
 * As chaves nunca mudam: ficam gravadas nas consultas. `hint` é a observação de uma região só.
 */
export const faceRegionCatalog = [
  { key: 'testa', label: 'Testa' },
  { key: 'glabela', label: 'Entre as sobrancelhas' },
  { key: 'pes-de-galinha', label: 'Pés de galinha', hint: 'Os dois lados juntos, um preço só.' },
  { key: 'olheiras', label: 'Olheiras' },
  { key: 'nariz', label: 'Nariz' },
  { key: 'macas-do-rosto', label: 'Maçãs do rosto' },
  { key: 'bigode-chines', label: 'Bigode chinês' },
  { key: 'boca', label: 'Boca e lábios' },
  { key: 'queixo', label: 'Queixo' },
  { key: 'mandibula', label: 'Mandíbula' },
  { key: 'pescoco', label: 'Pescoço' },
]

export const faceRegionLabels = Object.fromEntries(faceRegionCatalog.map(({ key, label }) => [key, label]))

export const settingsContent = {
  pageTitle: 'Configurações',
  retry: 'Tentar novamente',
  noPrice: 'a confirmar com a clínica',
  services: {
    title: 'Procedimentos',
    intro: 'Mudar a duração vale só para os pedidos novos. As consultas já marcadas não mudam.',
    loading: 'Carregando os procedimentos',
    loadFailed: 'Não foi possível carregar os procedimentos.',
    tableLabel: 'Procedimentos',
    columns: { name: 'Nome', category: 'Categoria', duration: 'Duração', price: 'Preço', active: 'Ativo', actions: 'Ações' },
    categories: { DENTISTRY: 'Odontologia', FACIAL_HARMONIZATION: 'Harmonização facial' },
    unknownCategory: 'Outra categoria',
    active: 'Sim',
    inactive: 'Não',
    inactiveTag: 'Desativado',
    perRegion: (count, withoutPrice) =>
      `Por região · ${plural(count, 'região', 'regiões')}${withoutPrice ? ' · a confirmar com a clínica' : ''}`,
    edit: 'Editar',
    editLabel: (name) => `Editar: ${name}`,
    saved: (name) => `Procedimento salvo: ${name}.`,
    savedPrice: (name) => `Procedimento salvo: ${name}. O preço já aparece no site para os pacientes.`,
    savedNoPrice: (name) => `Procedimento salvo: ${name}. O site mostra "a confirmar com a clínica" no lugar do preço.`,
    notFound: 'Este procedimento não existe mais. A lista foi atualizada.',
    forbidden: 'Você não tem acesso a esta ação.',
    validation: 'Confira os campos e tente de novo.',
  },
  form: {
    title: 'Editar procedimento',
    name: 'Procedimento',
    category: 'Categoria',
    duration: 'Duração (minutos)',
    durationHint: 'De 15 em 15 minutos, até 480 (8 horas). Vale só para os pedidos novos.',
    price: 'Preço',
    priceHint: 'Deixe vazio para o site mostrar "a confirmar com a clínica".',
    priceWarning: 'O preço aparece no site para os pacientes.',
    regions: {
      master: 'Cobrar por região do rosto',
      masterHint: 'O paciente escolhe as regiões no site e o preço é a soma delas.',
      masterError: 'Ligue pelo menos uma região ou desligue o preço por região.',
      priceFromRegions: 'O preço deste procedimento vem das regiões abaixo.',
      title: 'Regiões do rosto',
      help: 'Ligue as regiões deste procedimento e informe o preço de cada uma. Sem preço, o site mostra "a confirmar com a clínica".',
      counter: (count, total) => `${count} de ${total} regiões ligadas`,
      priceOf: (region) => `Preço de ${region}`,
      stateLabels: ['Ligada', 'Desligada'],
    },
    active: 'Ativo',
    activeHint: 'Desmarque para deixar de oferecer este procedimento.',
    submit: 'Salvar',
    submitting: 'Salvando',
    validation: {
      durationRequired: 'Informe a duração em minutos.',
      durationInvalid: 'Use um número inteiro de minutos, de 15 em 15.',
      durationMax: 'A duração vai de 15 a 480 minutos (8 horas).',
      priceMax: 'O preço máximo é R$ 1.000.000,00.',
      durationStep: 'A duração precisa ser de 15 em 15 minutos.',
      priceInvalid: 'Digite um valor, como 150 ou 1.234,56.',
      priceZero: 'Para ainda não informar o preço, deixe o campo vazio.',
      regionPriceInvalid: 'Informe um valor, como 150,00.',
    },
  },
  hours: {
    title: 'Horário de atendimento',
    intro: (name) => `Horário de ${name}. O horário novo vale só para os pedidos novos. As consultas já marcadas não mudam.`,
    loading: 'Carregando o horário',
    loadFailed: 'Não foi possível carregar o horário de atendimento.',
    noProfessional: 'Nenhuma profissional cadastrada.',
    closed: 'Fechado',
    dayNames: { 0: 'Domingo', 1: 'Segunda-feira', 2: 'Terça-feira', 3: 'Quarta-feira', 4: 'Quinta-feira', 5: 'Sexta-feira', 6: 'Sábado' },
    from: 'Das',
    to: 'Às',
    periodLabel: (day, number) => `${day}, período ${number}`,
    add: 'Adicionar período',
    addLabel: (day) => `Adicionar período: ${day}`,
    remove: 'Remover período',
    removeLabel: (day, number) => `Remover período ${number}: ${day}`,
    save: 'Salvar horário',
    saving: 'Salvando',
    saved: 'Horário salvo.',
    outside: (count) =>
      `${plural(count, 'consulta ficou', 'consultas ficaram')} fora do novo horário. ${count === 1 ? 'Ela continua marcada' : 'Elas continuam marcadas'}: confira com ${count === 1 ? 'o paciente' : 'os pacientes'}.`,
    outsideItem: (name, when) => `${name}, ${when}`,
    fixErrors: 'Corrija os dias com erro antes de salvar.',
    tooManyPeriods: 'No máximo 60 períodos na semana. Remova alguns antes de salvar.',
    serverInvalid: 'O servidor não aceitou os períodos. Confira os horários e tente de novo.',
    forbidden: 'Você não tem acesso a esta ação.',
    notFound: 'A profissional não existe mais. Recarregue a página.',
    validation: {
      incomplete: 'Escolha a hora e os minutos de cada período.',
      endOfDay: 'Às 24 só vale 24:00. Escolha 00 nos minutos.',
      order: 'O fim precisa ser depois do início.',
      overlap: 'Os períodos não podem se sobrepor.',
    },
  },
}
