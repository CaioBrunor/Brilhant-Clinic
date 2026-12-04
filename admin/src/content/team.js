/*
 * Textos da Equipe (docs/painel-administrativo.md, 5.5; docs/design-painel-administrativo.md, 7.11).
 * Só da proprietária. Convidar, redefinir o acesso e desativar pedem o código do app autenticador.
 */
const plural = (count, singular, pluralForm) => `${count} ${count === 1 ? singular : pluralForm}`

export const teamContent = {
  pageTitle: 'Equipe',
  invite: 'Convidar recepção',
  empty: 'Nenhuma recepção cadastrada.',
  loadFailed: 'Não foi possível carregar a equipe.',
  retry: 'Tentar novamente',
  loading: 'Carregando a equipe',
  recoveryUsed:
    'Você entrou com um código de recuperação. Para convidar, redefinir ou desativar, entre de novo com o código do app autenticador.',
  roles: { OWNER: 'Proprietária', RECEPTION: 'Recepção' },
  states: { ACTIVE: 'Ativa', PENDING_SETUP: 'Aguardando primeiro acesso', DISABLED: 'Desativada' },
  lastAccess: (when) => `Último acesso: ${when}`,
  neverEntered: 'Nunca entrou',
  firstAccessDone: (when) => `Primeiro acesso concluído em ${when}`,
  firstAccessCheck: 'Confirme com a pessoa que foi ela.',
  refusedLogins: (count) =>
    `${plural(count, 'tentativa de entrada recusada', 'tentativas de entrada recusadas')} desde o último acesso.`,
  codeLocked: 'Bloqueada por códigos errados. Redefinir o acesso desbloqueia.',
  reactivateHint: 'Redefinir o acesso também reativa a conta.',
  reset: 'Redefinir acesso',
  disable: 'Desativar',
  // O nome da pessoa entra no rótulo falado, para os botões repetidos da lista serem distintos.
  label: (action, name) => `${action}: ${name}`,
  notices: {
    disabled: (name) => `Conta desativada: ${name}.`,
  },
  errors: {
    notFound: 'Esta conta não existe mais. A lista foi atualizada.',
    forbidden: 'Você não tem acesso a esta ação.',
    validation: 'Confira os campos e tente de novo.',
  },
  form: {
    title: 'Convidar recepção',
    name: 'Nome',
    email: 'E-mail',
    emailHint: 'É o e-mail que a pessoa usa para entrar.',
    submit: 'Criar convite',
    submitting: 'Criando convite',
    emailInUse: 'Já existe uma conta com este e-mail.',
    nameRequired: 'Informe o nome.',
    nameTooLong: 'Use até 100 caracteres.',
    emailRequired: 'Informe o e-mail.',
    emailInvalid: 'Digite um e-mail válido, como nome@exemplo.com.',
  },
  link: {
    title: 'Link de primeiro acesso',
    titleReset: 'Novo link de primeiro acesso',
    warning: 'Este link aparece só agora. Vale por 12 horas e só funciona uma vez. Envie por um canal privado.',
    forPerson: (name) => `Para ${name}.`,
    label: 'Link para enviar',
    copy: 'Copiar link',
    copied: 'Link copiado',
    copiedAnnouncement: 'Link copiado.',
    copyFailed: 'Não foi possível copiar. Selecione o link e copie à mão.',
    validUntil: (when) => `Vale até ${when}`,
    close: 'Fechar',
  },
  resetDialog: {
    title: (name) => `Redefinir o acesso de ${name}?`,
    text: 'Apaga a senha, o app autenticador e as sessões dela e gera um link novo de primeiro acesso. Se a conta estiver desativada, ela volta a funcionar.',
    confirm: 'Redefinir acesso',
    busy: 'Redefinindo',
  },
  disableDialog: {
    title: (name) => `Desativar ${name}?`,
    text: 'Ela não consegue mais entrar, e as sessões abertas acabam agora. A conta e o histórico ficam. Para reativar, redefina o acesso.',
    confirm: 'Desativar',
    busy: 'Desativando',
  },
  reauth: {
    back: 'Voltar',
    codeLabel: 'Código do autenticador',
    codeHint: 'Digite o código atual do seu app autenticador. Se acabou de entrar, aguarde o próximo código.',
    wrongCode: 'Código incorreto. Tente de novo.',
  },
}
