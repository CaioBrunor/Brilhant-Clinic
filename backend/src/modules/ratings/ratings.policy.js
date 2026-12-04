// Nota do paciente (NPS), docs/painel-administrativo.md, secoes 6.3 e 8.7. Uma nota de 0 a 10 por
// consulta realizada, opcional, SEM texto livre, e nao anonima no banco (fica ligada a consulta).
const DAY_MS = 24 * 60 * 60 * 1000;

// So se avalia uma consulta realizada nos ultimos 30 dias (contados do inicio dela).
export const RATING_WINDOW_MS = 30 * DAY_MS;

export const MESSAGES = {
  notFound: "Agendamento não encontrado.",
  notAllowed: "Esta consulta não pode ser avaliada.",
  alreadyRated: "Esta consulta já foi avaliada.",
};
