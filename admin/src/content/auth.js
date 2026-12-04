/*
 * Textos de Entrar e Primeiro acesso. As mensagens de segurança são genéricas de propósito:
 * não dizem qual fator errou nem se a conta existe (docs/painel-administrativo.md, 11.2).
 */
export const loginContent = {
  pageTitle: 'Entrar',
  title: 'Painel Brilhant Clinic',
  emailLabel: 'E-mail',
  passwordLabel: 'Senha',
  codeLabel: 'Código do autenticador',
  codeHint: '6 dígitos do app autenticador.',
  recoveryLabel: 'Código de recuperação',
  recoveryHint: 'Um dos 10 códigos guardados no primeiro acesso. Cada um vale uma vez.',
  useRecovery: 'Usar código de recuperação',
  useAuthenticator: 'Usar código do app autenticador',
  submit: 'Entrar',
  submitting: 'Entrando',
  lostAccess: 'Perdeu o acesso? Fale com a proprietária.',
  notices: {
    sessionEnded: 'Sua sessão terminou. Entre de novo.',
    setupDone: 'Primeiro acesso concluído. Aguarde o próximo código do app para entrar.',
  },
  errors: {
    invalidCredentials: 'E-mail, senha ou código incorretos.',
    validation: 'Confira os campos e tente de novo.',
  },
  validation: {
    emailRequired: 'Informe o e-mail.',
    emailInvalid: 'Informe um e-mail válido.',
    passwordRequired: 'Informe a senha.',
    codeRequired: 'Informe o código.',
    codeInvalid: 'O código tem 6 dígitos.',
    recoveryInvalid: 'O código de recuperação tem o formato XXXXX-XXXXX.',
  },
}

/* Aviso da primeira tela depois de entrar (docs/painel-administrativo.md, seções 9.2 e 11.3). */
export const welcomeContent = {
  lastAccess: (text) => `Último acesso: ${text}.`,
  refusedAttempts: (count) =>
    count === 1
      ? 'Desde então, 1 tentativa de entrada recusada nesta conta.'
      : `Desde então, ${count} tentativas de entrada recusadas nesta conta.`,
  recoveryLeft: (count) =>
    count === 1
      ? 'Resta 1 código de recuperação. Gere novos em Minha conta.'
      : `Restam ${count} códigos de recuperação. Gere novos em Minha conta.`,
  recoveryUsed: 'Você entrou com um código de recuperação. Gere novos em Minha conta.',
  accountLink: 'Minha conta',
  close: 'Fechar',
}

export const setupContent = {
  pageTitle: 'Primeiro acesso',
  step: (current, total) => `Passo ${current} de ${total}`,
  loading: 'Carregando o convite',
  retry: 'Tentar novamente',
  invalid: {
    title: 'Este link não vale mais',
    text: 'Ele venceu ou já foi usado. Peça um novo à proprietária.',
  },
  invite: {
    title: 'Seu convite',
    text: (name, email) => `Este convite é para ${name} (${email}). Se não for você, feche esta página.`,
    next: 'Continuar',
  },
  password: {
    title: 'Crie sua senha',
    passwordLabel: 'Nova senha',
    confirmLabel: 'Confirmar a senha',
    rulesTitle: 'A senha precisa ter:',
    rules: ['10 caracteres ou mais', 'Diferente do seu nome e do e-mail'],
    next: 'Continuar',
  },
  authenticator: {
    title: 'Configure o autenticador',
    intro:
      'Use um app autenticador (como Google Authenticator, Microsoft Authenticator ou Authy) para gerar o código de 6 dígitos.',
    qrAlt: 'QR code para configurar o app autenticador',
    qrHint: 'No computador, aponte a câmera do celular para o QR code.',
    keyLabel: 'Chave de configuração',
    keyHint: 'Sem câmera? Digite a chave no app, com o tipo "baseada em tempo".',
    copyKey: 'Copiar chave',
    keyCopied: 'Chave copiada.',
    copyFailed: 'Não foi possível copiar. Selecione a chave e copie à mão.',
    openApp: 'Abrir no app autenticador',
    openAppHint: 'Nem todo app atende este link. Se nada abrir, use a chave.',
    codeLabel: 'Código de 6 dígitos',
    codeHint: '6 dígitos do app autenticador.',
    submit: 'Concluir configuração',
    submitting: 'Concluindo',
    back: 'Voltar',
    errors: {
      invalidCode: 'O código não confere. Confira a hora do celular e tente de novo.',
    },
  },
  codes: {
    title: 'Guarde os códigos',
    warning: 'Estes 10 códigos aparecem só agora. Guarde-os fora do celular.',
    confirmLabel: 'Guardei os códigos',
    goToLogin: 'Ir para o login',
  },
  validation: {
    passwordRequired: 'Crie uma senha.',
    passwordTooShort: 'A senha precisa ter pelo menos 10 caracteres.',
    passwordTooLong: 'A senha é longa demais. Use até 72 bytes (cerca de 72 letras).',
    passwordForbiddenChar: 'A senha tem um caractere que não é aceito.',
    passwordSameAsData: 'A senha não pode ser igual ao seu nome nem ao seu e-mail.',
    confirmRequired: 'Repita a senha.',
    confirmMismatch: 'As senhas não são iguais.',
    codeRequired: 'Informe o código.',
    codeInvalid: 'O código tem 6 dígitos.',
  },
  errors: {
    passwordRejected: 'O servidor não aceitou a senha. Volte e escolha outra.',
  },
}
