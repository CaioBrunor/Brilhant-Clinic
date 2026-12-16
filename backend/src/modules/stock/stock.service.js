import { AppError } from "../../utils/errors.js";
import { validationError } from "../../utils/validate.js";
import * as agenda from "../agenda/agenda.repository.js";
import { recordAudit } from "../audit/audit.service.js";
import { hasPermission } from "../staff/staff.permissions.js";
import { toMovement, toStockItem } from "./stock.dto.js";
import { DEFAULT_UNIT, MAX_QUANTITY, MESSAGES, MOVEMENTS_PAGE_SIZE } from "./stock.policy.js";
import * as repository from "./stock.repository.js";

const notFound = () => new AppError(404, "NOT_FOUND", MESSAGES.notFound);
// Nome repetido: a chave unica do banco (sem diferenciar maiusculas nem acentos) decide.
const exists = () => new AppError(409, "STOCK_ITEM_EXISTS", MESSAGES.exists);
const inactive = () => new AppError(409, "STOCK_ITEM_INACTIVE", MESSAGES.inactive);
const isUniqueViolation = (error) => error?.code === "P2002";

// O valor unitario e dinheiro: so quem tem finance.manage o informa (ou o limpa). A recepcao que
// manda o campo recebe 403, sem gravar nada.
function requireMoneyPermission(staff, value) {
  if (value !== undefined && !hasPermission(staff, "finance.manage")) {
    throw new AppError(403, "FORBIDDEN", "Sem permissão para esta ação.");
  }
}

// Quem pode ver o valor (finance.view) recebe `unitPriceCents`; para os demais a chave nem existe.
const viewOptions = (staff) => ({ withPrice: hasPermission(staff, "finance.view") });

async function itemView(db, staff, id) {
  return toStockItem(await repository.findItem(db, id, viewOptions(staff)), viewOptions(staff));
}

// Procedimentos dos usos: precisam existir e estar ativos (422 se nao). Na EDICAO, um uso de
// procedimento que ja ficou inativo continua aceito se vier igual ao que o produto ja tem (o painel
// reenvia o conjunto inteiro e nao pode apagar o que a pessoa nao tocou); inativo NOVO ou com outra
// quantidade por atendimento e 422. `existing` = usos atuais (Map serviceId -> perAppointment).
async function checkUsageServices(tx, usage, existing = new Map()) {
  if (usage.length === 0) return;
  const active = new Set((await repository.findActiveServices(tx, usage.map((entry) => entry.serviceId))).map((s) => s.id));
  const unchanged = (entry) => existing.get(entry.serviceId) === entry.perAppointment;
  if (usage.some((entry) => !active.has(entry.serviceId) && !unchanged(entry))) {
    throw validationError("usage", MESSAGES.usageService);
  }
}

export async function listItems({ staff, includeInactive = false }) {
  const options = viewOptions(staff);
  const rows = await repository.listItems({ includeInactive, withPrice: options.withPrice });
  return { items: rows.map((row) => toStockItem(row, options)) };
}

// Adiciona o produto com a quantidade que ainda resta; grava o movimento INITIAL com ela.
export async function createItem({ staff, input, now }) {
  requireMoneyPermission(staff, input.unitPriceCents);
  const usage = input.usage ?? [];
  const unit = input.unit ?? DEFAULT_UNIT;

  try {
    return await agenda.runTransaction(async (tx) => {
      await checkUsageServices(tx, usage);
      const created = await repository.createItem(tx, {
        name: input.name,
        unit,
        quantity: input.quantity,
        quantityKnown: true,
        unitPriceCents: input.unitPriceCents ?? null,
        createdByStaffId: staff.id,
        createdAt: now,
        updatedAt: now,
      });
      await repository.replaceUsages(tx, created.id, usage);
      await repository.createMovement(tx, {
        stockItemId: created.id,
        kind: "INITIAL",
        occurredAt: now,
        createdByStaffId: staff.id,
        quantityDelta: input.quantity,
        balanceAfter: input.quantity,
      });
      await recordAudit(tx, {
        action: "stock.item_created",
        actorStaffId: staff.id,
        entityId: created.id,
        details: {
          quantity: input.quantity,
          unit,
          usage: usage.length,
          priced: input.unitPriceCents !== undefined,
        },
        now,
      });
      return { item: await itemView(tx, staff, created.id) };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw exists();
    throw error;
  }
}

// Edita nome, unidade, valor, usos e se esta ativo. A quantidade NAO se edita aqui (so repor ou
// corrigir, para tudo ficar no historico).
export async function updateItem({ staff, id, patch, now }) {
  requireMoneyPermission(staff, patch.unitPriceCents);

  try {
    return await agenda.runTransaction(async (tx) => {
      if (!(await repository.lockItem(tx, id))) throw notFound();
      if (patch.usage) await checkUsageServices(tx, patch.usage, await repository.findUsagesOf(tx, id));

      const { usage, ...fields } = patch;
      if (Object.keys(fields).length > 0) await repository.updateItem(tx, id, { ...fields, updatedAt: now });
      if (usage) await repository.replaceUsages(tx, id, usage);

      await recordAudit(tx, {
        action: "stock.item_updated",
        actorStaffId: staff.id,
        entityId: id,
        // O valor novo de `active` vai junto ("Restaurou um produto" = true); nunca o valor unitario.
        details: { fields: Object.keys(patch), ...(patch.active !== undefined ? { active: patch.active } : {}) },
        now,
      });
      return { item: await itemView(tx, staff, id) };
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw exists();
    throw error;
  }
}

// "Remover": o servidor decide, com o produto travado. Sem nenhum registro alem da quantidade
// inicial, apaga de verdade (o nome fica livre); com registro, so desativa, para o historico e o giro
// do mes ficarem. Repetir em produto ja guardado nao muda nada e nao audita de novo.
export function removeItem({ staff, id, now }) {
  const options = viewOptions(staff);
  return agenda.runTransaction(async (tx) => {
    if (!(await repository.lockItem(tx, id))) throw notFound();
    const item = await repository.findItem(tx, id, options);
    const neverMoved = item.events.length === 0;
    if (!neverMoved && !item.active) return { outcome: "ARCHIVED", item: toStockItem(item, options) };

    let result;
    if (neverMoved) {
      if (!(await repository.deleteItemWithEvents(tx, id))) throw notFound();
      result = { outcome: "DELETED", id };
    } else {
      await repository.updateItem(tx, id, { active: false, updatedAt: now });
      result = { outcome: "ARCHIVED", item: await itemView(tx, staff, id) };
    }
    await recordAudit(tx, {
      action: "stock.item_removed",
      actorStaffId: staff.id,
      entityId: id,
      details: { outcome: result.outcome },
      now,
    });
    return result;
  });
}

// "Reposto": soma a quantidade que chegou. Quem tem finance.manage pode mandar o novo valor
// unitario, que passa a valer (o historico nao guarda valor). Produto removido: 409.
export function restockItem({ staff, id, input, now }) {
  requireMoneyPermission(staff, input.unitPriceCents);
  return agenda.runTransaction(async (tx) => {
    if (!(await repository.lockItem(tx, id))) throw notFound();
    const item = await repository.readItemState(tx, id);
    if (!item.active) throw inactive();

    const balanceAfter = item.quantity + input.quantity;
    if (balanceAfter > MAX_QUANTITY) throw validationError("quantity", MESSAGES.tooMuch);
    await repository.addQuantity(tx, id, input.quantity, { markKnown: true });

    const priceChanged = input.unitPriceCents !== undefined && input.unitPriceCents !== item.unitPriceCents;
    if (priceChanged) await repository.setUnitPrice(tx, id, input.unitPriceCents);

    await repository.createMovement(tx, {
      stockItemId: id,
      kind: "RESTOCKED",
      occurredAt: now,
      createdByStaffId: staff.id,
      quantityDelta: input.quantity,
      balanceAfter,
    });
    await recordAudit(tx, {
      action: "stock.restocked",
      actorStaffId: staff.id,
      entityId: id,
      details: { quantity: input.quantity, priceChanged },
      now,
    });
    return { item: await itemView(tx, staff, id) };
  });
}

// "Corrigir quantidade": a quantidade certa agora, com o motivo da lista. `expectedQuantity` e a que
// a pessoa viu: se mudou (outro registro ou um consumo), 409 e a lista recarrega. Igual a atual: 422,
// exceto no produto ainda nao conferido (`quantityKnown` falso), onde confirmar a mesma quantidade
// (inclusive 0) e justamente o objetivo.
export function correctItem({ staff, id, input, now }) {
  return agenda.runTransaction(async (tx) => {
    if (!(await repository.lockItem(tx, id))) throw notFound();
    const item = await repository.readItemState(tx, id);
    if (!item.active) throw inactive();
    if (item.quantity !== input.expectedQuantity) {
      throw new AppError(409, "STOCK_QUANTITY_CHANGED", MESSAGES.quantityChanged);
    }
    if (item.quantityKnown && input.quantity === item.quantity) {
      throw validationError("quantity", MESSAGES.sameQuantity);
    }

    if (!(await repository.setQuantity(tx, id, { from: item.quantity, to: input.quantity }))) {
      throw new AppError(409, "STOCK_QUANTITY_CHANGED", MESSAGES.quantityChanged);
    }
    const delta = input.quantity - item.quantity;
    await repository.createMovement(tx, {
      stockItemId: id,
      kind: "CORRECTION",
      occurredAt: now,
      createdByStaffId: staff.id,
      quantityDelta: delta,
      balanceAfter: input.quantity,
      reason: input.reason,
    });
    await recordAudit(tx, {
      action: "stock.corrected",
      actorStaffId: staff.id,
      entityId: id,
      details: { delta, reason: input.reason },
      now,
    });
    return { item: await itemView(tx, staff, id) };
  });
}

// Os 30 movimentos mais recentes (mais novos primeiro), sem paciente, consulta nem valor.
export async function listMovements({ id }) {
  if (!(await repository.itemExists(repository.defaultDb, id))) throw notFound();
  const rows = await repository.listMovements(repository.defaultDb, id, MOVEMENTS_PAGE_SIZE);
  return { movements: rows.map(toMovement) };
}
