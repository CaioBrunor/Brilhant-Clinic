/* Textos da área do paciente: navegação lateral, perfil e página "A clínica" (fase 3). */
export const patientNav = {
  label: 'Área do paciente',
  items: [
    { id: 'schedule', label: 'Agendar' },
    { id: 'agenda', label: 'Minha agenda' },
    { id: 'history', label: 'Histórico' },
    { id: 'profile', label: 'Perfil' },
    { id: 'clinic', label: 'A clínica' },
  ],
}

export const profileContent = {
  title: 'Perfil',
  intro: 'Seus dados de contato. A clínica os usa para falar com você sobre os agendamentos.',
  nameLabel: 'Nome completo',
  emailLabel: 'E-mail',
  emailHint: 'O e-mail faz parte do seu acesso e não pode ser alterado por aqui.',
  phoneLabel: 'Telefone (WhatsApp)',
  phoneHint: 'Com DDD. Exemplo: (83) 98808-1231.',
  save: 'Salvar alterações',
  saving: 'Salvando',
  saved: 'Dados atualizados.',
  logout: 'Sair',
  loggingOut: 'Saindo',
}

export const clinicPageContent = {
  title: 'A clínica',
  intro: 'Como falar com a Brilhant Clinic e como chegar até nós.',
  whatsappLabel: 'WhatsApp',
  whatsappAction: 'Conversar no WhatsApp',
  addressLabel: 'Endereço',
  directionsAction: 'Como chegar na clínica',
  hoursLabel: 'Horário de atendimento',
  hoursJoin: ' e ',
}
