/*
 * Dados institucionais informados pela clínica (CLAUDE.md, seção 2).
 * Todos precisam ser confirmados com a clínica antes da publicação.
 * Não acrescentar aqui dados que a clínica não forneceu.
 */
export const clinic = {
  name: 'Brilhant Clinic',
  specialties: 'Odontologia e harmonização facial',
  whatsapp: '83 98808-1231',
  whatsappGreeting: 'Olá! Gostaria de agendar uma consulta na Brilhant Clinic.',
  address: {
    street: 'Rua João Florentino de Carvalho, 117',
    district: 'José Pinheiro',
    city: 'Campina Grande',
    state: 'PB',
    postalCode: '58407-370',
  },
  // Horário da Brunna Emanuelly, a profissional da clínica (decisão do usuário em 2026-11-18).
  // A agenda online usa o mesmo horário (backend, módulo de disponibilidade).
  openingHours: [
    { days: 'Segunda a sexta', periods: ['09h às 12h', '14h às 19h'] },
    { days: 'Sábado', periods: ['09h às 13h'] },
  ],
}

/* Texto-base da seção "Sobre a clínica", fornecido pelo usuário. */
export const about = {
  lead: 'A Brilhant Clinic nasceu da missão de unir odontologia de alta performance e harmonização facial em um único espaço que respira sofisticação, tecnologia e cuidado humano.',
  body: 'Nossa equipe multidisciplinar, de cirurgiões-dentistas e especialistas em harmonização, trabalha de forma integrada para entregar transformações reais e duradouras, sempre respeitando a essência e a naturalidade de cada rosto.',
}
