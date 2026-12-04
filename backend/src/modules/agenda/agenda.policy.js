// Parametros da agenda do painel (docs/painel-administrativo.md, secoes 5 e 8.3). Ajustaveis pelo
// usuario sem refazer o desenho (D6, D23).

// Janela da recepcao (D23, contra varredura de contatos): de 60 dias atras a 180 a frente, em
// datas locais da clinica. A proprietaria nao tem limite.
export const RECEPTION_WINDOW_PAST_DAYS = 60;
export const RECEPTION_WINDOW_FUTURE_DAYS = 180;

// Consulta registrada por fora: ate onde se pode registrar (D6), para os dois perfis.
export const OFFSITE_PAST_DAYS = 60;
export const OFFSITE_FUTURE_DAYS = 180;
export const OFFSITE_STEP_MINUTES = 15;
// No maximo 20 registros pendentes de aprovacao por pessoa da recepcao (D23).
export const MAX_PENDING_PER_RECEPTIONIST = 20;

export const MAX_AGENDA_RANGE_DAYS = 31; // GET /appointments, dias contados nas duas pontas
export const MAX_BLOCKS_RANGE_DAYS = 62; // GET /blocks
export const MAX_BLOCK_DAYS = 31; // bloqueio de dias inteiros
export const PENDING_PAGE_SIZE = 100; // por grupo

export const MAX_GUEST_NAME_CHARS = 100;
export const MAX_BLOCK_REASON_CHARS = 200;

export const MESSAGES = {
  notFound: "Agendamento não encontrado.",
  forbiddenWindow: "Sem permissão para ver consultas fora do período permitido.",
  forbiddenWithdraw: "Só quem registrou pode retirar este registro.",
  invalidTransition: "Esta consulta foi atualizada por outra pessoa. Atualize a tela.",
  outcomeTooEarly: "O resultado só pode ser registrado a partir do horário da consulta.",
  slotOccupied: "Já existe uma consulta neste horário.",
  slotBlocked: "Há um bloqueio neste horário.",
  slotOutsideHours: "Este horário está fora do horário de atendimento.",
  pendingLimit: `Você já tem ${MAX_PENDING_PER_RECEPTIONIST} registros aguardando aprovação. Aguarde a proprietária analisar.`,
  targetNotFound: "Procedimento ou profissional não encontrado.",
  professionalNotFound: "Profissional não encontrada.",
  blockNotFound: "Bloqueio não encontrado.",
};
