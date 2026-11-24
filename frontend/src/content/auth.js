/*
 * Textos do cadastro e do login (fase 2). A área do paciente está em account.js e scheduling.js.
 * Mensagens de erro de segurança são genéricas de propósito: não dizem se a conta existe
 * (docs/seguranca-e-privacidade.md).
 */
export const authContent = {
  login: {
    pageTitle: 'Entrar',
    title: 'Entrar',
    intro: 'Entre com seu e-mail e senha.',
    emailLabel: 'E-mail',
    passwordLabel: 'Senha',
    // Marcado: a sessão dura até 30 dias neste aparelho; desmarcado, acaba ao fechar o navegador
    // (decisão do usuário em 2026-11-20).
    remember: 'Lembre de mim',
    // Aviso pedido pelo usuário em 2026-11-23 (recomendação das revisões de segurança).
    rememberHint: 'Mantém você conectado por até 30 dias neste aparelho. Não use em computador compartilhado.',
    forgotAction: 'Esqueci minha senha',
    submit: 'Entrar',
    submitting: 'Entrando',
    noAccountPrefix: 'Ainda não tem conta?',
    createAccount: 'Criar conta',
  },
  // Recuperação de senha por código enviado ao e-mail (decisão do usuário em 2026-11-20).
  forgot: {
    pageTitle: 'Recuperar senha',
    title: 'Recuperar senha',
    requestIntro: 'Informe o e-mail da sua conta. Vamos enviar um código para você criar uma nova senha.',
    emailLabel: 'E-mail',
    requestSubmit: 'Enviar código',
    requestSubmitting: 'Enviando',
    confirmIntroPrefix: 'Digite o código enviado para',
    confirmIntroSuffix: 'e escolha uma nova senha.',
    codeLabel: 'Código',
    codeHint: '6 dígitos. Vale por 15 minutos.',
    passwordLabel: 'Nova senha',
    passwordHint: 'Mínimo de 10 caracteres.',
    confirmSubmit: 'Salvar nova senha',
    confirmSubmitting: 'Salvando',
    resend: 'Reenviar código',
    resending: 'Reenviando',
    changeEmail: 'Usar outro e-mail',
    haveCode: 'Já tenho um código',
    rememberedPrefix: 'Lembrou a senha?',
    signIn: 'Entrar',
    // Só aparece quando o envio de e-mail não está configurado no servidor.
    unavailableAction: 'Fale com a clínica pelo WhatsApp',
    whatsappGreeting: 'Olá! Esqueci a senha da minha conta no site da Brilhant Clinic.',
  },
  register: {
    pageTitle: 'Criar conta',
    title: 'Criar conta',
    intro: 'Todos os campos são obrigatórios.',
    nameLabel: 'Nome completo',
    emailLabel: 'E-mail',
    phoneLabel: 'Telefone (WhatsApp)',
    // Espaço não separável: o número de exemplo não quebra entre o DDD e o resto.
    phoneHint: 'Com DDD. Exemplo: (83) 98808-1231.',
    passwordLabel: 'Senha',
    passwordHint: 'Mínimo de 10 caracteres.',
    submit: 'Criar conta',
    submitting: 'Enviando',
    hasAccountPrefix: 'Já tem conta?',
    signIn: 'Entrar',
    // Fica fechado num accordion, com este título (pedido do usuário em 2026-11-20).
    privacy: {
      title: 'Política de privacidade',
      text: 'Usamos seu nome, e-mail e telefone para criar sua conta e para a clínica falar com você sobre seus agendamentos, inclusive pelo WhatsApp. O e-mail também recebe o código de recuperação de senha, quando você pedir. A senha é guardada de forma protegida, nunca em texto aberto. Política de Privacidade completa em elaboração.',
    },
  },
  guard: {
    loading: 'Verificando sua sessão',
  },
  show: 'Mostrar senha',
  hide: 'Ocultar senha',
  offline: 'É preciso estar conectado à internet para continuar.',
  errors: {
    invalidCredentials: 'E-mail ou senha incorretos.',
    tooManyAttempts: 'Muitas tentativas.',
    retryIn: 'Tente novamente em',
    retryLater: 'Tente novamente mais tarde.',
    validationFallback: 'Não foi possível processar os dados enviados. Tente novamente.',
    logout: 'Não foi possível sair agora. Tente novamente.',
    invalidResetCode: 'Código inválido ou expirado. Confira o código ou peça um novo.',
    mailUnavailable:
      'A recuperação de senha por e-mail está indisponível no momento. Tente mais tarde ou fale com a clínica.',
  },
  validation: {
    nameRequired: 'Informe seu nome.',
    nameTooLong: 'O nome deve ter no máximo 100 caracteres.',
    emailRequired: 'Informe seu e-mail.',
    emailInvalid: 'Informe um e-mail válido, como nome@exemplo.com.',
    emailTooLong: 'O e-mail deve ter no máximo 254 caracteres.',
    phoneRequired: 'Informe seu telefone.',
    phoneInvalid: 'Informe um telefone brasileiro válido, com DDD.',
    passwordRequired: 'Informe sua senha.',
    passwordTooShort: 'A senha deve ter pelo menos 10 caracteres.',
    passwordTooLong: 'Senha longa demais. Use menos caracteres (acentos e emojis contam mais).',
    passwordForbiddenChar: 'A senha contém um caractere não permitido.',
    passwordSameAsData: 'A senha não pode ser igual ao nome ou ao e-mail.',
    codeRequired: 'Informe o código.',
    codeInvalid: 'O código tem 6 dígitos.',
  },
}
