import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { DAYS, DAY, HOUR, at, holdAppointmentLock, insertAppointment, insertGuest, setupAgenda, stillPending } from "../../../test/agenda.js";
import { api } from "../../../test/scheduling.js";

const NOW_MS = at(DAYS.monday, "09:00").getTime();
const FUTURE = () => new Date(NOW_MS + 3 * DAY); // confortavelmente fora da regra das 24 h do paciente
const PAST = () => new Date(NOW_MS - 3 * HOUR);

const PATH = { noShow: "no-show" };
const call = (who, id, action, body) =>
  who.post(`/api/admin/appointments/${id}/${PATH[action] ?? action}`, body);

describe("transicoes de estado pelo painel", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  const make = (status, startsAt = FUTURE(), extra = {}) => insertAppointment(ctx, { status, startsAt, ...extra });
  const fresh = (id) => prisma.appointment.findUniqueOrThrow({ where: { id } });

  describe("cada transicao permitida", () => {
    // [acao, estado de origem, destino, inicio, quem pode, cancelledBy esperado]
    const CASES = [
      ["confirm", "REQUESTED", "CONFIRMED", FUTURE, ["owner", "reception"]],
      ["confirm", "REQUESTED", "CONFIRMED", PAST, ["owner", "reception"]], // regulariza quem veio sem confirmacao
      ["decline", "REQUESTED", "DECLINED", FUTURE, ["owner", "reception"]],
      ["approve", "PENDING_APPROVAL", "CONFIRMED", FUTURE, ["owner"]],
      ["reject", "PENDING_APPROVAL", "DECLINED", FUTURE, ["owner"]],
      ["cancel", "CONFIRMED", "CANCELLED", FUTURE, ["owner"], "CLINIC"],
      ["complete", "CONFIRMED", "COMPLETED", PAST, ["owner", "reception"]],
      ["noShow", "CONFIRMED", "NO_SHOW", PAST, ["owner", "reception"]],
      ["reopen", "COMPLETED", "CONFIRMED", PAST, ["owner"]],
      ["reopen", "NO_SHOW", "CONFIRMED", PAST, ["owner"]],
    ];

    for (const [action, from, to, start, actors, cancelledBy] of CASES) {
      for (const actor of actors) {
        it(`${action}: ${from} -> ${to} (${actor}, ${start === PAST ? "depois" : "antes"} do inicio)`, async () => {
          const row = await make(from, start());
          const who = actor === "owner" ? ctx.asOwner : ctx.asReception;

          const res = await call(who, row.id, action);

          expect(res.status).toBe(200);
          expect(res.body.data.appointment).toMatchObject({ id: row.id, status: to });
          const saved = await fresh(row.id);
          expect(saved.status).toBe(to);
          expect(saved.cancelledBy).toBe(cancelledBy ?? null);
          if (cancelledBy) expect(saved.cancelledAt).toEqual(ctx.clock());

          const audit = await prisma.auditLog.findFirstOrThrow({ where: { entityId: row.id } });
          expect(audit.actorStaffId).toBe(actor === "owner" ? ctx.staff.owner.id : ctx.staff.reception.id);
          expect(audit.entityType).toBe("appointment");
          expect(JSON.parse(audit.details)).toMatchObject({ from, to });
          expect(audit.ip).toBeNull();
        });
      }
    }

    it("retirar: so a pessoa da recepcao que registrou; vira CANCELLED pela clinica", async () => {
      const row = await insertGuest(ctx, { startsAt: FUTURE(), status: "PENDING_APPROVAL", createdByStaffId: ctx.staff.reception.id });

      const res = await call(ctx.asReception, row.id, "withdraw");

      expect(res.status).toBe(200);
      expect(res.body.data.appointment.status).toBe("CANCELLED");
      expect(await fresh(row.id)).toMatchObject({ status: "CANCELLED", cancelledBy: "CLINIC" });
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "appointment.withdrawn" } });
      expect(JSON.parse(audit.details)).toEqual({ from: "PENDING_APPROVAL", to: "CANCELLED" });
    });
  });

  describe("quem nao pode (403, sem dado, e nada muda)", () => {
    const FORBIDDEN = [
      ["approve", "PENDING_APPROVAL", FUTURE, "reception"],
      ["reject", "PENDING_APPROVAL", FUTURE, "reception"],
      ["cancel", "CONFIRMED", FUTURE, "reception"],
      ["reopen", "COMPLETED", PAST, "reception"],
      ["reopen", "NO_SHOW", PAST, "reception"],
      ["withdraw", "PENDING_APPROVAL", FUTURE, "owner"], // a proprietaria reprova, nao retira
    ];

    for (const [action, status, start, actor] of FORBIDDEN) {
      it(`${actor} em ${action} (${status}): 403`, async () => {
        const row = await insertGuest(ctx, { startsAt: start(), status, createdByStaffId: ctx.staff.reception.id });
        const who = actor === "owner" ? ctx.asOwner : ctx.asReception;

        const res = await call(who, row.id, action);

        expect(res.status).toBe(403);
        expect(res.body).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });
        expect((await fresh(row.id)).status).toBe(status);
        expect(await prisma.auditLog.count({ where: { entityId: row.id } })).toBe(0);
      });
    }

    it("retirar o registro de OUTRA pessoa da recepcao: 403 conferido no service", async () => {
      const row = await insertGuest(ctx, { startsAt: FUTURE(), status: "PENDING_APPROVAL", createdByStaffId: ctx.staff.reception.id });

      const res = await call(ctx.asOtherReception, row.id, "withdraw");

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");
      expect((await fresh(row.id)).status).toBe("PENDING_APPROVAL");
    });

    it("a permissao vem ANTES da validacao: corpo invalido da recepcao em rota da proprietaria da 403, nao 422", async () => {
      const row = await make("CONFIRMED");
      const res = await call(ctx.asReception, row.id, "cancel", { amountCents: 100 });
      expect(res.status).toBe(403);
      expect((await call(ctx.asOwner, row.id, "cancel", { amountCents: 100 })).status).toBe(422);
    });
  });

  describe("estados e horario (409)", () => {
    it("cada combinacao proibida da 409 INVALID_TRANSITION e nao muda nada", async () => {
      // acao -> estados em que e PERMITIDA (a partir do inicio certo)
      const allowed = {
        confirm: ["REQUESTED"],
        decline: ["REQUESTED"],
        approve: ["PENDING_APPROVAL"],
        reject: ["PENDING_APPROVAL"],
        cancel: ["CONFIRMED"],
        complete: ["CONFIRMED"],
        noShow: ["CONFIRMED"],
        reopen: ["COMPLETED", "NO_SHOW"],
      };
      const statuses = ["REQUESTED", "PENDING_APPROVAL", "CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED", "DECLINED"];
      const startFor = { cancel: FUTURE, complete: PAST, noShow: PAST };

      for (const [action, okStatuses] of Object.entries(allowed)) {
        for (const status of statuses.filter((s) => !okStatuses.includes(s))) {
          const row = await make(status, (startFor[action] ?? FUTURE)());
          const res = await call(ctx.asOwner, row.id, action);
          expect(res.status, `${action} em ${status}`).toBe(409);
          expect(res.body.error.code).toBe("INVALID_TRANSITION");
          expect((await fresh(row.id)).status).toBe(status);
        }
      }
      expect(await prisma.auditLog.count({ where: { action: { startsWith: "appointment." } } })).toBe(0);
    });

    it("compareceu e falta antes do inicio: 409 OUTCOME_TOO_EARLY", async () => {
      for (const action of ["complete", "noShow"]) {
        for (const who of [ctx.asOwner, ctx.asReception]) {
          const row = await make("CONFIRMED", FUTURE());
          const res = await call(who, row.id, action);
          expect(res.status).toBe(409);
          expect(res.body.error.code).toBe("OUTCOME_TOO_EARLY");
          expect((await fresh(row.id)).status).toBe("CONFIRMED");
        }
      }
    });

    it("a partir do inicio exato o resultado ja vale", async () => {
      const row = await make("CONFIRMED", new Date(NOW_MS));
      expect((await call(ctx.asOwner, row.id, "complete")).status).toBe(200);
    });

    it("cancelar pela clinica depois do inicio: 409", async () => {
      const row = await make("CONFIRMED", PAST());
      const res = await call(ctx.asOwner, row.id, "cancel");
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("INVALID_TRANSITION");
    });

    it("repetir uma acao que ja deu certo da 409 (sem efeito duplicado)", async () => {
      const row = await make("REQUESTED");
      expect((await call(ctx.asOwner, row.id, "confirm")).status).toBe(200);
      expect((await call(ctx.asOwner, row.id, "confirm")).status).toBe(409);
      expect(await prisma.auditLog.count({ where: { action: "appointment.confirmed" } })).toBe(1);
    });

    it("estados finais (CANCELLED e DECLINED) nao voltam", async () => {
      for (const status of ["CANCELLED", "DECLINED"]) {
        const row = await make(status);
        for (const action of ["confirm", "approve", "reopen", "cancel"]) {
          expect((await call(ctx.asOwner, row.id, action)).status, `${status} ${action}`).toBe(409);
        }
      }
    });
  });

  describe("entrada", () => {
    it("401 sem sessao, 404 se nao existe, 422 se o id e malformado", async () => {
      const row = await make("REQUESTED");
      expect((await call(ctx.anonymous, row.id, "confirm")).status).toBe(401);
      expect((await call(ctx.asOwner, "00000000-0000-4000-8000-000000000000", "confirm")).status).toBe(404);
      expect((await call(ctx.asOwner, "nao-e-uuid", "confirm")).status).toBe(422);
    });

    it("as acoes nunca recebem corpo: valor ou qualquer campo da 422", async () => {
      const row = await make("CONFIRMED", PAST());
      for (const body of [{ amountCents: 15000 }, { status: "COMPLETED" }, { createdByStaffId: ctx.staff.owner.id }]) {
        expect((await call(ctx.asOwner, row.id, "complete", body)).status).toBe(422);
      }
      expect((await fresh(row.id)).status).toBe("CONFIRMED");
      expect((await call(ctx.asOwner, row.id, "complete", {})).status).toBe(200);
    });

    it("a recepcao so age dentro da janela de 60/180 dias; a proprietaria, em qualquer data", async () => {
      const old = await make("REQUESTED", new Date(NOW_MS - 100 * DAY));
      expect((await call(ctx.asReception, old.id, "confirm")).status).toBe(403);
      expect((await fresh(old.id)).status).toBe("REQUESTED");
      expect((await call(ctx.asOwner, old.id, "confirm")).status).toBe(200);
    });

    it("121a escrita na hora e barrada pelo limite por pessoa (adminWrite)", async () => {
      const limited = await setupAgenda({ limits: { adminWrite: { limit: 2 } } });
      const rows = [];
      for (let i = 0; i < 3; i += 1) {
        rows.push(await insertAppointment(limited, { startsAt: new Date(NOW_MS + (3 + i) * DAY) }));
      }
      expect((await call(limited.asOwner, rows[0].id, "confirm")).status).toBe(200);
      expect((await call(limited.asOwner, rows[1].id, "confirm")).status).toBe(200);
      const blocked = await call(limited.asOwner, rows[2].id, "confirm");
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe("TOO_MANY_REQUESTS");
      // O limite e por pessoa: a recepcao continua podendo.
      expect((await call(limited.asReception, rows[2].id, "confirm")).status).toBe(200);
    });
  });

  describe("allowedActions", () => {
    const actionsFor = async (who, id) => (await who.get(`/api/admin/appointments/${id}`)).body.data.appointment.allowedActions;

    it("pedido do site: confirmar e recusar, para os dois perfis", async () => {
      const row = await make("REQUESTED");
      expect(await actionsFor(ctx.asOwner, row.id)).toEqual(["confirm", "decline"]);
      expect(await actionsFor(ctx.asReception, row.id)).toEqual(["confirm", "decline"]);
    });

    it("aguardando aprovacao: aprovar e reprovar para a proprietaria; retirar so para quem registrou", async () => {
      const row = await insertGuest(ctx, { startsAt: FUTURE(), status: "PENDING_APPROVAL", createdByStaffId: ctx.staff.reception.id });
      expect(await actionsFor(ctx.asOwner, row.id)).toEqual(["approve", "reject"]);
      expect(await actionsFor(ctx.asReception, row.id)).toEqual(["withdraw"]);
      expect(await actionsFor(ctx.asOtherReception, row.id)).toEqual([]);
    });

    it("confirmada: antes do inicio so a proprietaria cancela; depois, os resultados", async () => {
      const upcoming = await make("CONFIRMED", FUTURE());
      const done = await make("CONFIRMED", PAST());
      expect(await actionsFor(ctx.asOwner, upcoming.id)).toEqual(["cancel"]);
      expect(await actionsFor(ctx.asReception, upcoming.id)).toEqual([]);
      expect(await actionsFor(ctx.asOwner, done.id)).toEqual(["complete", "noShow", "reportIncome"]);
      expect(await actionsFor(ctx.asReception, done.id)).toEqual(["complete", "noShow"]);
    });

    it("realizada ou falta: so a proprietaria reabre; o valor so para ela, e so em realizada", async () => {
      const completed = await make("COMPLETED", PAST());
      const noShow = await make("NO_SHOW", PAST());
      expect(await actionsFor(ctx.asOwner, completed.id)).toEqual(["reopen", "reportIncome"]);
      expect(await actionsFor(ctx.asOwner, noShow.id)).toEqual(["reopen"]);
      expect(await actionsFor(ctx.asReception, completed.id)).toEqual([]);
      expect(await actionsFor(ctx.asReception, noShow.id)).toEqual([]);
    });

    it("reportIncome NUNCA aparece para a recepcao, em nenhum estado, nem depende de haver lancamento", async () => {
      const completed = await make("COMPLETED", PAST());
      await prisma.financeEntry.create({
        data: { kind: "INCOME", amountCents: 987654, occurredOn: new Date("2030-03-04"), appointmentId: completed.id, createdByStaffId: ctx.staff.owner.id },
      });
      const withIncome = await actionsFor(ctx.asOwner, completed.id);
      const semLancamento = await make("COMPLETED", new Date(NOW_MS - 4 * HOUR));
      // Para a proprietaria depende so de estado e relogio: igual com e sem lancamento.
      expect(withIncome).toEqual(await actionsFor(ctx.asOwner, semLancamento.id));

      for (const status of ["REQUESTED", "PENDING_APPROVAL", "CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED", "DECLINED"]) {
        for (const start of [FUTURE(), PAST()]) {
          const row = await make(status, start);
          expect(await actionsFor(ctx.asReception, row.id), `${status}`).not.toContain("reportIncome");
        }
      }
    });
  });

  describe("reabrir", () => {
    it("apaga o ganho ligado, na mesma transacao, e registra so o fato na auditoria", async () => {
      const row = await make("COMPLETED", PAST());
      await prisma.financeEntry.create({
        data: { kind: "INCOME", amountCents: 987654, occurredOn: new Date("2030-03-04"), appointmentId: row.id, createdByStaffId: ctx.staff.owner.id },
      });

      const res = await call(ctx.asOwner, row.id, "reopen");

      expect(res.status).toBe(200);
      expect(await prisma.financeEntry.count()).toBe(0);
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "appointment.reopened" } });
      expect(JSON.parse(audit.details)).toEqual({ from: "COMPLETED", to: "CONFIRMED", incomeRemoved: true });
      expect(audit.details).not.toContain("987654");
    });

    it("sem ganho ligado (ou falta): incomeRemoved falso", async () => {
      const row = await make("NO_SHOW", PAST());
      await call(ctx.asOwner, row.id, "reopen");
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "appointment.reopened" } });
      expect(JSON.parse(audit.details).incomeRemoved).toBe(false);
    });

    it("complete e no-show respondem do mesmo jeito, haja ou nao lancamento ligado", async () => {
      const a = await make("CONFIRMED", PAST());
      const b = await make("CONFIRMED", new Date(NOW_MS - 4 * HOUR));
      await prisma.financeEntry.create({
        data: { kind: "INCOME", amountCents: 987654, occurredOn: new Date("2030-03-04"), appointmentId: a.id, createdByStaffId: ctx.staff.owner.id },
      });
      const withEntry = (await call(ctx.asReception, a.id, "complete")).body.data.appointment;
      const without = (await call(ctx.asReception, b.id, "complete")).body.data.appointment;

      const strip = ({ id: _id, startsAt: _s, endsAt: _e, createdAt: _c, ...rest }) => rest;
      expect(strip(withEntry)).toEqual(strip(without));
    });
  });

  describe("concorrencia", () => {
    it("duas confirmacoes paralelas: uma 200 e uma 409", async () => {
      const row = await make("REQUESTED");
      const results = await Promise.all([call(ctx.asOwner, row.id, "confirm"), call(ctx.asReception, row.id, "confirm")]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(await prisma.auditLog.count({ where: { action: "appointment.confirmed" } })).toBe(1);
    });

    it("a clinica recusa enquanto o paciente cancela: so um vence", async () => {
      const row = await make("REQUESTED", FUTURE());
      const patient = api(ctx.app, ctx.patient.cookie);

      const [clinic, site] = await Promise.all([
        call(ctx.asOwner, row.id, "decline"),
        patient.post(`/api/appointments/${row.id}/cancel`),
      ]);

      expect([clinic.status, site.status].sort()).toEqual([200, 409]);
      const status = (await fresh(row.id)).status;
      expect(status).toBe(clinic.status === 200 ? "DECLINED" : "CANCELLED");
    });

    // Secao 12.1: "paciente cancelando enquanto a clinica confirma". Confirmar e cancelar nao se
    // excluem pelo estado (um pedido confirmado ainda pode ser cancelado ate 24 h antes): a ordem
    // "confirma e depois o paciente cancela" e legitima. O que nao pode acontecer e a confirmacao
    // vencer um cancelamento que o paciente recebeu como feito.
    it("a clinica confirma enquanto o paciente cancela: o paciente termina cancelado e a confirmacao so e auditada se deu certo", async () => {
      const row = await make("REQUESTED", FUTURE());
      const patient = api(ctx.app, ctx.patient.cookie);

      const [clinic, site] = await Promise.all([
        call(ctx.asOwner, row.id, "confirm"),
        patient.post(`/api/appointments/${row.id}/cancel`),
      ]);

      expect(site.status).toBe(200);
      expect([200, 409]).toContain(clinic.status);
      expect(await fresh(row.id)).toMatchObject({ status: "CANCELLED", cancelledBy: "PATIENT" });
      expect(await prisma.auditLog.count({ where: { action: "appointment.confirmed" } })).toBe(clinic.status === 200 ? 1 : 0);
    });

    // Versao determinista da corrida acima: as duas requisicoes ja leram o pedido como REQUESTED e
    // esperam a mesma linha travada; o cancelamento do paciente entra na fila primeiro. A
    // confirmacao, que vem depois, ve o estado novo e recebe 409: a atualizacao condicional e o arbitro.
    it("o cancelamento do paciente que chegou primeiro vence a confirmacao que ja tinha lido o pedido como REQUESTED", async () => {
      const row = await make("REQUESTED", FUTURE());
      const patient = api(ctx.app, ctx.patient.cookie);
      const lock = await holdAppointmentLock(row.id);

      let cancel;
      let confirm;
      try {
        cancel = patient.post(`/api/appointments/${row.id}/cancel`);
        expect(await stillPending(cancel)).toBe(true);
        confirm = call(ctx.asOwner, row.id, "confirm");
        expect(await stillPending(confirm)).toBe(true);
      } finally {
        await lock.release();
      }
      const [site, clinic] = await Promise.all([cancel, confirm]);

      expect(site.status).toBe(200);
      expect(clinic.status).toBe(409);
      expect(clinic.body.error.code).toBe("INVALID_TRANSITION");
      expect(await fresh(row.id)).toMatchObject({ status: "CANCELLED", cancelledBy: "PATIENT" });
      expect(await prisma.auditLog.count({ where: { action: "appointment.confirmed" } })).toBe(0);
    });

    it("a clinica cancela enquanto o paciente cancela uma consulta confirmada: so um vence", async () => {
      const row = await make("CONFIRMED", FUTURE());
      const patient = api(ctx.app, ctx.patient.cookie);

      const [clinic, site] = await Promise.all([
        call(ctx.asOwner, row.id, "cancel"),
        patient.post(`/api/appointments/${row.id}/cancel`),
      ]);

      expect([clinic.status, site.status].sort()).toEqual([200, 409]);
      expect((await fresh(row.id)).cancelledBy).toBe(clinic.status === 200 ? "CLINIC" : "PATIENT");
    });
  });
});
