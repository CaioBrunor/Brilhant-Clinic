import { AppError } from "../../utils/errors.js";
import * as agenda from "../agenda/agenda.repository.js";
import { recordAudit } from "../audit/audit.service.js";
import { toStockItem } from "./stock.dto.js";
import * as repository from "./stock.repository.js";

const MESSAGES = {
  notFound: "Item não encontrado.",
  eventNotFound: "Registro não encontrado.",
  exists: "Já existe um item com este nome.",
  alreadyOut: "Este item já está marcado como em falta.",
  inactive: "Este item está desativado.",
  notLast: "Só o último registro de um item pode ser desfeito.",
};

const notFound = () => new AppError(404, "NOT_FOUND", MESSAGES.notFound);
// Nome repetido: a chave unica do banco (sem diferenciar maiusculas nem acentos) decide.
const exists = () => new AppError(409, "STOCK_ITEM_EXISTS", MESSAGES.exists);
const isUniqueViolation = (error) => error?.code === "P2002";

export async function listItems({ includeInactive = false }) {
  return { items: (await repository.listItems({ includeInactive })).map(toStockItem) };
}

export async function createItem({ staff, input, now }) {
  try {
    return await agenda.runTransaction(async (tx) => {
      const item = await repository.createItem(tx, {
        name: input.name,
        createdByStaffId: staff.id,
        createdAt: now,
        updatedAt: now,
      });
      await recordAudit(tx, { action: "stock.item_created", actorStaffId: staff.id, entityId: item.id, now });
      return { item: toStockItem(item) };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw exists();
    throw error;
  }
}

export async function updateItem({ staff, id, patch, now }) {
  try {
    return await agenda.runTransaction(async (tx) => {
      if (!(await repository.lockItem(tx, id))) throw notFound();
      const item = await repository.updateItem(tx, id, { ...patch, updatedAt: now });
      await recordAudit(tx, {
        action: "stock.item_updated",
        actorStaffId: staff.id,
        entityId: id,
        details: { fields: Object.keys(patch) },
        now,
      });
      return { item: toStockItem(item) };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw exists();
    throw error;
  }
}

// "Acabou" ou "Reposto", com a hora do SERVIDOR. "Acabou" com o item ja em falta: 409. "Reposto" vale
// a qualquer momento (repor antes de acabar tambem conta). Item desativado nao recebe registro novo.
export function recordEvent({ staff, id, kind, now }) {
  return agenda.runTransaction(async (tx) => {
    if (!(await repository.lockItem(tx, id))) throw notFound();
    const item = await repository.findItem(tx, id);
    if (!item.active) throw new AppError(409, "STOCK_ITEM_INACTIVE", MESSAGES.inactive);
    if (kind === "RAN_OUT" && item.events[0]?.kind === "RAN_OUT") {
      throw new AppError(409, "STOCK_ALREADY_OUT", MESSAGES.alreadyOut);
    }

    await repository.createEvent(tx, { stockItemId: id, kind, occurredAt: now, createdByStaffId: staff.id });
    await recordAudit(tx, {
      action: "stock.event_recorded",
      actorStaffId: staff.id,
      entityId: id,
      details: { kind },
      now,
    });
    return { item: toStockItem(await repository.findItem(tx, id)) };
  });
}

// "Desfazer": apaga so o ULTIMO registro do item (engano de toque).
export function undoEvent({ staff, id, now }) {
  return agenda.runTransaction(async (tx) => {
    const event = await repository.findEvent(tx, id);
    if (!event) throw new AppError(404, "NOT_FOUND", MESSAGES.eventNotFound);
    // Trava o item e reconfere: so o ultimo registro pode sumir.
    if (!(await repository.lockItem(tx, event.stockItemId))) throw notFound();
    const last = await repository.findLastEvent(tx, event.stockItemId);
    if (last?.id !== id) throw new AppError(409, "NOT_LAST_EVENT", MESSAGES.notLast);

    if (!(await repository.deleteEvent(tx, id))) throw new AppError(404, "NOT_FOUND", MESSAGES.eventNotFound);
    await recordAudit(tx, {
      action: "stock.event_undone",
      actorStaffId: staff.id,
      entityId: event.stockItemId,
      details: { kind: event.kind },
      now,
    });
    return { item: toStockItem(await repository.findItem(tx, event.stockItemId)) };
  });
}
