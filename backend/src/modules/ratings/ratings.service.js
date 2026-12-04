import { AppError } from "../../utils/errors.js";
import { MESSAGES, RATING_WINDOW_MS } from "./ratings.policy.js";
import * as repository from "./ratings.repository.js";

const withinWindow = (startsAt, now) => startsAt.getTime() >= now.getTime() - RATING_WINDOW_MS;

// A consulta realizada mais recente (ultimos 30 dias) ainda sem nota, ou null. O cartao so mostra
// o que o paciente pode responder.
export async function getPending({ patientId, now }) {
  const row = await repository.findLatestUnrated({
    patientId,
    since: new Date(now.getTime() - RATING_WINDOW_MS),
  });
  return {
    appointment: row
      ? { id: row.id, startsAt: row.startsAt.toISOString(), service: { name: row.service.name } }
      : null,
  };
}

// 404: inexistente OU de outra pessoa. 409 RATING_NOT_ALLOWED: nao realizada ou fora dos 30 dias.
// 409 ALREADY_RATED: ja respondida (nao da para mudar depois).
export async function rate({ patientId, id, score, now }) {
  const appointment = await repository.findOwnedAppointment({ id, patientId });
  if (!appointment) throw new AppError(404, "NOT_FOUND", MESSAGES.notFound);
  if (appointment.status !== "COMPLETED" || !withinWindow(appointment.startsAt, now)) {
    throw new AppError(409, "RATING_NOT_ALLOWED", MESSAGES.notAllowed);
  }
  const alreadyRated = () => new AppError(409, "ALREADY_RATED", MESSAGES.alreadyRated);
  if (appointment.rating) throw alreadyRated();

  try {
    const rating = await repository.createRating({ appointmentId: id, score, createdAt: now });
    return { rating: { score: rating.score, createdAt: rating.createdAt.toISOString() } };
  } catch (error) {
    // Duas respostas ao mesmo tempo: a chave primaria decide, a outra recebe 409.
    if (error?.code === "P2002") throw alreadyRated();
    throw error;
  }
}
