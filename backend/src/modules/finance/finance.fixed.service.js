import { clinicDateOf, previousMonthOf } from "../../utils/clinicTime.js";
import { AppError } from "../../utils/errors.js";
import { validationError } from "../../utils/validate.js";
import * as agenda from "../agenda/agenda.repository.js";
import { recordAudit } from "../audit/audit.service.js";
import { toFixedExpense } from "./finance.dto.js";
import {
  addMonths,
  dateToMonth,
  dueDateIn,
  dueMonths,
  isEnded,
  monthToDate,
} from "./finance.fixed.js";
import * as repository from "./finance.fixed.repository.js";
import {
  FIXED_START_MONTHS_AHEAD,
  FIXED_START_MONTHS_BACK,
  MAX_CURRENT_FIXED_EXPENSES,
  MESSAGES,
} from "./finance.policy.js";

// Gastos fixos (docs/painel-administrativo.md, 17.3). Cada mes vira um lancamento COMUM em
// finance_entries, criado sob demanda e sem duplicar (chave unica gasto + mes). Mes futuro nunca e
// gerado. Registro INTERNO da proprietaria: nao e cobranca.

const currentMonthOf = (now) => clinicDateOf(now).slice(0, 7);
const asDate = (text) => new Date(`${text}T00:00:00Z`); // coluna DATE: sem fuso
const isUniqueViolation = (error) => error?.code === "P2002";
const isConflict = (error) => error?.code === "P2034";
const notFound = () => new AppError(404, "NOT_FOUND", MESSAGES.fixedNotFound);
const ended = () => new AppError(409, "FIXED_EXPENSE_ENDED", MESSAGES.fixedEnded);

// O gasto como o service o enxerga: meses em texto, sem a contagem.
function normalize(row) {
  return {
    id: row.id,
    category: row.category,
    description: row.description,
    amountCents: row.amountCents,
    dayOfMonth: row.dayOfMonth,
    startMonth: dateToMonth(row.startMonth),
    endMonth: row.endMonth ? dateToMonth(row.endMonth) : null,
    marketing: row.marketing,
    createdByStaffId: row.createdByStaffId,
  };
}

// Conflito de transacao ou impasse (P2034): repete UMA vez; falhando de novo o erro segue e o
// tratador central responde 503 SERVICE_BUSY (nunca omite um mes em silencio).
async function retryOnConflict(work) {
  try {
    return await work();
  } catch (error) {
    if (!isConflict(error)) throw error;
    return work();
  }
}

// Insere os meses devidos que ainda nao tem lancamento, com os valores ATUAIS do gasto. O gasto ja
// esta travado (FOR UPDATE) pela transacao de quem chama. Devolve quantos meses entraram.
async function insertDueMonthsIn(tx, expense, currentMonth, now) {
  const have = new Set((await repository.findGeneratedMonthsOf(tx, expense.id)).map((row) => dateToMonth(row.fixedMonth)));
  let inserted = 0;
  for (const month of dueMonths(expense, currentMonth)) {
    if (have.has(month)) continue;
    await repository.createGeneratedEntry(tx, {
      expense,
      month: monthToDate(month),
      occurredOn: asDate(dueDateIn(month, expense.dayOfMonth)),
      now,
    });
    inserted += 1;
  }
  return inserted;
}

// Gera os meses faltantes de UM gasto numa transacao curta: trava, confere de novo e insere. Se outra
// requisicao inseriu o mesmo mes (violacao da chave unica, P2002), o erro e capturado FORA do
// $transaction (dentro, ele ja invalidou a transacao) e tratado como "ja existe": confere de novo.
async function generateFor(expenseId, currentMonth, now) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await agenda.runTransaction(async (tx) => {
        if (!(await repository.lockFixedExpense(tx, expenseId))) return 0;
        const row = await repository.findFixedExpense(tx, expenseId);
        return insertDueMonthsIn(tx, normalize(row), currentMonth, now);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  return 0;
}

// Garante os lancamentos devidos ate o mes atual da clinica (fuso America/Fortaleza). Uma consulta
// so descobre o que falta; so entao trava, e um gasto por vez, em ordem crescente de id. Idempotente:
// o mesmo estado, quem quer que chame e quando. NAO audita (e efeito do cadastro, que e auditado).
export function ensureFixedExpenses(now) {
  const run = async () => {
    const currentMonth = currentMonthOf(now);
    const [expenses, generated] = await Promise.all([
      repository.listFixedExpenses(),
      repository.listGeneratedMonths(),
    ]);
    const haveByExpense = new Map();
    for (const row of generated) {
      const months = haveByExpense.get(row.fixedExpenseId) ?? new Set();
      months.add(dateToMonth(row.fixedMonth));
      haveByExpense.set(row.fixedExpenseId, months);
    }

    const pending = expenses
      .map(normalize)
      .filter((expense) => dueMonths(expense, currentMonth).some((month) => !haveByExpense.get(expense.id)?.has(month)))
      .map((expense) => expense.id)
      .sort();
    for (const id of pending) await generateFor(id, currentMonth, now);
  };
  return retryOnConflict(run);
}

// ---- Leitura ----

// Os em vigor primeiro (por categoria), depois os encerrados.
export async function listFixedExpenses({ now }) {
  await ensureFixedExpenses(now);
  const currentMonth = currentMonthOf(now);
  const items = (await repository.listFixedExpenses()).map((row) => toFixedExpense(row, currentMonth));
  const inForce = items.filter((item) => !item.ended);
  return { currentMonth, fixedExpenses: [...inForce, ...items.filter((item) => item.ended)] };
}

const viewOf = async (id, currentMonth) =>
  toFixedExpense(await repository.findFixedExpense(repository.defaultDb, id), currentMonth);

// ---- Cadastro ----

export function createFixedExpense({ staff, input, now }) {
  const currentMonth = currentMonthOf(now);
  const startMonth = input.startMonth ?? currentMonth;
  if (
    startMonth < addMonths(currentMonth, -FIXED_START_MONTHS_BACK) ||
    startMonth > addMonths(currentMonth, FIXED_START_MONTHS_AHEAD)
  ) {
    throw validationError("startMonth", MESSAGES.fixedStartRange);
  }
  if (input.endMonth !== undefined && input.endMonth < startMonth) {
    throw validationError("endMonth", MESSAGES.fixedEndBeforeStart);
  }

  return retryOnConflict(async () => {
    const id = await agenda.runTransaction(async (tx) => {
      // O teto de 50 vigentes e conferido depois de travar a pessoa: dois cadastros ao mesmo tempo
      // viram um depois do outro.
      await repository.lockStaffRow(tx, staff.id);
      const inForce = input.endMonth === undefined || input.endMonth >= currentMonth;
      if (inForce && (await repository.countCurrentFixedExpenses(tx, monthToDate(currentMonth))) >= MAX_CURRENT_FIXED_EXPENSES) {
        throw new AppError(409, "FIXED_EXPENSE_LIMIT", MESSAGES.fixedLimit);
      }

      const created = await repository.createFixedExpense(tx, {
        category: input.category,
        description: input.description ?? null,
        amountCents: input.amountCents,
        dayOfMonth: input.dayOfMonth,
        startMonth: monthToDate(startMonth),
        endMonth: input.endMonth === undefined ? null : monthToDate(input.endMonth),
        marketing: input.marketing ?? false,
        createdByStaffId: staff.id,
      });
      const generatedMonths = await insertDueMonthsIn(
        tx,
        normalize(await repository.findFixedExpense(tx, created.id)),
        currentMonth,
        now,
      );
      await recordAudit(tx, {
        action: "finance.fixed_expense_created",
        actorStaffId: staff.id,
        entityId: created.id,
        details: { marketing: input.marketing ?? false, generatedMonths },
        now,
      });
      return created.id;
    });
    return { fixedExpense: await viewOf(id, currentMonth) };
  });
}

// ---- Edicao ----

// Vale do mes ATUAL em diante: atualiza o gasto e o lancamento do mes atual (gerado na hora, se
// faltar); os meses anteriores nunca mudam. `startMonth` nao se edita. Fim = mes anterior apaga o
// lancamento do mes atual, na mesma transacao.
export function updateFixedExpense({ staff, id, patch, now }) {
  const currentMonth = currentMonthOf(now);
  return retryOnConflict(async () => {
    await agenda.runTransaction(async (tx) => {
      if (!(await repository.lockFixedExpense(tx, id))) throw notFound();
      const expense = normalize(await repository.findFixedExpense(tx, id));
      if (isEnded(expense.endMonth, currentMonth)) throw ended();

      if (patch.endMonth !== undefined && patch.endMonth !== null) {
        if (patch.endMonth < expense.startMonth) throw validationError("endMonth", MESSAGES.fixedEndBeforeStart);
        if (patch.endMonth < previousMonthOf(currentMonth)) throw validationError("endMonth", MESSAGES.fixedEndTooEarly);
      }

      // Meses passados que ainda nao foram gerados nascem com os valores ANTIGOS: a edicao vale do mes
      // atual em diante e os meses anteriores nao mudam (mesmo sem ninguem ter listado antes).
      await insertDueMonthsIn(tx, expense, previousMonthOf(currentMonth), now);

      const next = { ...expense };
      const data = {};
      for (const field of ["category", "description", "amountCents", "dayOfMonth", "marketing"]) {
        if (patch[field] !== undefined) {
          next[field] = patch[field];
          data[field] = patch[field];
        }
      }
      if (patch.endMonth !== undefined) {
        next.endMonth = patch.endMonth;
        data.endMonth = patch.endMonth === null ? null : monthToDate(patch.endMonth);
      }
      await repository.updateFixedExpense(tx, id, data);

      if (isEnded(next.endMonth, currentMonth)) {
        await repository.deleteGeneratedEntryOfMonth(tx, id, monthToDate(currentMonth));
      } else {
        if (currentMonth >= next.startMonth) {
          await repository.updateGeneratedEntry(tx, {
            expense: next,
            month: monthToDate(currentMonth),
            occurredOn: asDate(dueDateIn(currentMonth, next.dayOfMonth)),
            now,
          });
        }
        await insertDueMonthsIn(tx, next, currentMonth, now);
      }

      await recordAudit(tx, {
        action: "finance.fixed_expense_updated",
        actorStaffId: staff.id,
        entityId: id,
        details: { fields: Object.keys(patch) },
        now,
      });
    });
    return { fixedExpense: await viewOf(id, currentMonth) };
  });
}

// "Encerrar": o fim passa a ser o mes atual (o gasto entra pela ultima vez neste mes). Repetir nao
// muda nada nem audita de novo. Gasto que ainda nao comecou nao se encerra: apaga-se.
export function endFixedExpense({ staff, id, now }) {
  const currentMonth = currentMonthOf(now);
  return retryOnConflict(async () => {
    await agenda.runTransaction(async (tx) => {
      if (!(await repository.lockFixedExpense(tx, id))) throw notFound();
      const expense = normalize(await repository.findFixedExpense(tx, id));
      if (isEnded(expense.endMonth, currentMonth)) throw ended();
      if (expense.startMonth > currentMonth) throw validationError("id", MESSAGES.fixedNotStarted);
      if (expense.endMonth === currentMonth) return;

      await repository.updateFixedExpense(tx, id, { endMonth: monthToDate(currentMonth) });
      await insertDueMonthsIn(tx, { ...expense, endMonth: currentMonth }, currentMonth, now);
      await recordAudit(tx, {
        action: "finance.fixed_expense_ended",
        actorStaffId: staff.id,
        entityId: id,
        now,
      });
    });
    return { fixedExpense: await viewOf(id, currentMonth) };
  });
}

// "Apagar gasto fixo": para cadastro por engano. Apaga o gasto e TODOS os lancamentos gerados por
// ele, inclusive de meses passados, numa transacao, com auditoria.
export function deleteFixedExpense({ staff, id, now }) {
  return agenda.runTransaction(async (tx) => {
    if (!(await repository.lockFixedExpense(tx, id))) throw notFound();
    const removedEntries = await repository.deleteFixedExpenseWithEntries(tx, id);
    await recordAudit(tx, {
      action: "finance.fixed_expense_deleted",
      actorStaffId: staff.id,
      entityId: id,
      details: { removedEntries },
      now,
    });
    return { removedEntries };
  });
}
