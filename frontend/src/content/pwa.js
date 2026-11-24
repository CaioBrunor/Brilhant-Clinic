/* Textos dos avisos da PWA: conexão, atualização e página de agendamento sem internet. */
export const pwaContent = {
  offline: {
    title: 'Você está sem conexão',
    message:
      'O site funciona prioritariamente online. Para agendar uma consulta é preciso estar conectado.',
  },
  restored: {
    title: 'Conexão restabelecida',
  },
  update: {
    title: 'Nova versão disponível',
    message: 'Atualize para usar a versão mais recente do site.',
    action: 'Atualizar',
    dismiss: 'Agora não',
  },
  pageUnavailable: {
    offlineMessage:
      'Você está sem conexão e esta página não está disponível offline. O site funciona prioritariamente online: conecte-se e recarregue.',
  },
  scheduling: {
    offlineTitle: 'Agendar exige conexão',
    offlineMessage:
      'Sem internet não é possível agendar, confirmar, cancelar nem alterar consultas. Conecte-se e tente de novo.',
  },
}
