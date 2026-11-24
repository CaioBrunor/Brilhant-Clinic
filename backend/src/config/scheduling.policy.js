// Parametros da agenda, num so lugar (contrato da fase 3). Valores provisorios ate a clinica
// confirmar (docs/requisitos.md). Regras de horario sempre no fuso da clinica.
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export const CLINIC_TIME_ZONE = "America/Fortaleza";

// Ultimo dia agendavel = hoje (na clinica) + este numero de dias.
export const BOOKING_WINDOW_DAYS = 60;
// O horario precisa comecar pelo menos esta antecedencia depois de agora.
export const MIN_LEAD_MS = 2 * HOUR;
// Horarios oferecidos de hora em hora, dentro de cada periodo de atendimento.
export const SLOT_STEP_MINUTES = 60;
// Agendamentos ativos (solicitado/confirmado) e futuros por paciente.
export const MAX_ACTIVE_FUTURE_APPOINTMENTS = 2;
// Prazo para o paciente cancelar pelo site.
export const CANCEL_DEADLINE_MS = 24 * HOUR;
// Intervalo maximo aceito em /availability/days (em dias, contando as duas pontas).
export const MAX_DAYS_RANGE = 62;
export const HISTORY_PAGE_SIZE = 20;
