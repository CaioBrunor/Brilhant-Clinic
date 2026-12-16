import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { DAYS, DAY, HOUR, MONEY_KEY, allKeys, at, insertAppointment, setupAgenda } from "../../../test/agenda.js";
import { api } from "../../../test/scheduling.js";

const FIN = "/api/admin/finance";
const NOW_MS = at(DAYS.monday, "09:00").getTime();
const PAST = () => new Date(NOW_MS - 3 * HOUR);
const ID = "00000000-0000-4000-8000-000000000000";
const FORBIDDEN_BODY = { error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } };
const CANARY = /987654|9876,54|9\.876,54/;

describe("financeiro: permissao e isolamento do dinheiro", () => {
  let ctx;
  let linked; // consulta realizada com o ganho canario (987654 centavos)
  let manual; // lancamento manual (gasto)
  let fixed; // gasto fixo (gera lancamentos de 4321 centavos)

  beforeEach(async () => {
    ctx = await setupAgenda();
    linked = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
    await ctx.asOwner.put(`${FIN}/appointments/${linked.id}/income`, { amountCents: 987654 });
    manual = (
      await ctx.asOwner.post(`${FIN}/entries`, {
        kind: "EXPENSE",
        amountCents: 123456,
        occurredOn: "2030-03-04",
        category: "Aluguel",
      })
    ).body.data.entry;
    fixed = (
      await ctx.asOwner.post(`${FIN}/fixed-expenses`, { category: "Internet", amountCents: 4321, dayOfMonth: 7 })
    ).body.data.fixedExpense;
  });

  // Todas as rotas de /finance (secao 8.5, menos /finance/indicators, da fatia B4).
  const FINANCE_ROUTES = () => [
    ["GET /finance/entries", (who) => who.get(`${FIN}/entries?month=2030-03`)],
    ["GET /finance/indicators", (who) => who.get(`${FIN}/indicators?month=2030-03`)],
    ["GET /finance/dashboard", (who) => who.get(`${FIN}/dashboard?month=2030-03`)],
    ["GET /finance/categories", (who) => who.get(`${FIN}/categories`)],
    [
      "POST /finance/entries",
      (who) => who.post(`${FIN}/entries`, { kind: "EXPENSE", amountCents: 100, occurredOn: "2030-03-04", category: "X" }),
    ],
    ["PATCH /finance/entries/:id", (who) => who.patch(`${FIN}/entries/${manual.id}`, { amountCents: 200 })],
    ["DELETE /finance/entries/:id", (who) => who.delete(`${FIN}/entries/${manual.id}`)],
    ["GET /finance/fixed-expenses", (who) => who.get(`${FIN}/fixed-expenses`)],
    [
      "POST /finance/fixed-expenses",
      (who) => who.post(`${FIN}/fixed-expenses`, { category: "Seguro", amountCents: 2500, dayOfMonth: 3 }),
    ],
    ["PATCH /finance/fixed-expenses/:id", (who) => who.patch(`${FIN}/fixed-expenses/${fixed.id}`, { amountCents: 4322 })],
    ["POST /finance/fixed-expenses/:id/end", (who) => who.post(`${FIN}/fixed-expenses/${fixed.id}/end`)],
    ["DELETE /finance/fixed-expenses/:id", (who) => who.delete(`${FIN}/fixed-expenses/${fixed.id}`)],
    ["GET /finance/appointments/missing-income", (who) => who.get(`${FIN}/appointments/missing-income`)],
    ["GET /finance/appointments/:id/income", (who) => who.get(`${FIN}/appointments/${linked.id}/income`)],
    ["PUT /finance/appointments/:id/income", (who) => who.put(`${FIN}/appointments/${linked.id}/income`, { amountCents: 987654 })],
  ];

  describe("so a proprietaria", () => {
    it("anonimo: 401 em todas as rotas", async () => {
      for (const [name, run] of FINANCE_ROUTES()) {
        const res = await run(ctx.anonymous);
        expect(res.status, name).toBe(401);
        expect(res.body.error.code).toBe("UNAUTHENTICATED");
      }
    });

    it("recepcao: 403 sem nenhum dado em TODAS as rotas, e nada muda no banco", async () => {
      const before = JSON.stringify(await prisma.financeEntry.findMany({ orderBy: { id: "asc" } }));
      for (const [name, run] of FINANCE_ROUTES()) {
        const res = await run(ctx.asReception);
        expect(res.status, name).toBe(403);
        expect(res.body, name).toEqual(FORBIDDEN_BODY);
      }
      expect(JSON.stringify(await prisma.financeEntry.findMany({ orderBy: { id: "asc" } }))).toBe(before);
      expect((await prisma.appointment.findUniqueOrThrow({ where: { id: linked.id } })).status).toBe("COMPLETED");
    });

    it("a permissao vem ANTES da validacao: corpo, id e consulta invalidos da recepcao dao 403, nunca 422 nem 404", async () => {
      const cases = [
        ctx.asReception.post(`${FIN}/entries`, { lixo: 1 }),
        ctx.asReception.patch(`${FIN}/entries/nao-e-uuid`, {}),
        ctx.asReception.delete(`${FIN}/entries/${ID}`),
        ctx.asReception.put(`${FIN}/appointments/${ID}/income`, { amountCents: "x" }),
        ctx.asReception.get(`${FIN}/entries?month=lixo`),
        ctx.asReception.get(`${FIN}/appointments/${ID}/income`),
      ];
      for (const res of await Promise.all(cases)) expect(res.status).toBe(403);
    });

    it("a proprietaria usa todas as rotas (2xx)", async () => {
      for (const [name, run] of FINANCE_ROUTES()) {
        const res = await run(ctx.asOwner);
        expect(res.status, name).toBeGreaterThanOrEqual(200);
        expect(res.status, name).toBeLessThan(300);
      }
    });
  });

  describe("o dinheiro so aparece nas rotas /finance", () => {
    // Rotas fora de /finance (e de /settings/services): agenda, pendencias, contador, servicos,
    // profissionais e bloqueios, mais as que alteram estado e devolvem uma consulta.
    const OUTSIDE_ROUTES = () => [
      ["GET /appointments", (who) => who.get(`/api/admin/appointments?from=${DAYS.monday}&to=${DAYS.sunday}`)],
      ["GET /appointments/pending", (who) => who.get("/api/admin/appointments/pending")],
      ["GET /appointments/pending-count", (who) => who.get("/api/admin/appointments/pending-count")],
      ["GET /appointments/:id (com ganho)", (who) => who.get(`/api/admin/appointments/${linked.id}`)],
      ["GET /services", (who) => who.get("/api/admin/services")],
      ["GET /professionals", (who) => who.get("/api/admin/professionals")],
      ["GET /blocks", (who) => who.get(`/api/admin/blocks?from=${DAYS.monday}&to=${DAYS.sunday}`)],
      ["GET /indicators (mes com o ganho canario)", (who) => who.get("/api/admin/indicators?month=2030-03")],
      ["GET /indicators (mes anterior)", (who) => who.get("/api/admin/indicators?month=2030-04")],
      ["GET /stock/items", (who) => who.get("/api/admin/stock/items?includeInactive=true")],
      ["POST /stock/items", (who) => who.post("/api/admin/stock/items", { name: `Item ${Math.random()}`, quantity: 2 })],
      [
        "POST /appointments (por fora)",
        (who) =>
          who.post("/api/admin/appointments", {
            serviceId: ctx.clinic.short.id,
            professionalId: ctx.clinic.professional.id,
            date: DAYS.tuesday,
            time: "10:00",
            guestName: "Avulso",
            guestPhone: "83988081231",
          }),
      ],
      [
        "POST /blocks",
        (who) => who.post("/api/admin/blocks", { professionalId: ctx.clinic.professional.id, fromDate: DAYS.monday, toDate: DAYS.monday }),
      ],
    ];

    for (const profile of ["owner", "reception"]) {
      it(`${profile}: nenhuma chave de valor e nem o valor canario em nenhuma resposta fora de /finance`, async () => {
        const who = profile === "owner" ? ctx.asOwner : ctx.asReception;
        for (const [name, run] of OUTSIDE_ROUTES()) {
          const res = await run(who);
          expect(res.status, name).toBeLessThan(300);
          // Unica excecao (secao 18.4): o valor unitario do produto, so para quem tem finance.view.
          const moneyKeys = [...allKeys(res.body)].filter(
            (key) => MONEY_KEY.test(key) && !(profile === "owner" && key === "unitPriceCents"),
          );
          expect(moneyKeys, name).toEqual([]);
          expect(JSON.stringify(res.body), name).not.toMatch(CANARY);
          expect(JSON.stringify(res.body), name).not.toMatch(/123456|9876|4321/);
        }
      });
    }

    it("complete e no-show respondem igual com e sem ganho ligado (nada que a recepcao recebe depende do lancamento)", async () => {
      // O ganho canario esta ligado a `linked` (COMPLETED); reabre, marca de novo e compara com uma sem ganho.
      await ctx.asOwner.post(`/api/admin/appointments/${linked.id}/reopen`);
      await ctx.asOwner.put(`${FIN}/appointments/${linked.id}/income`, { amountCents: 987654 });
      const plain = await insertAppointment(ctx, { startsAt: new Date(NOW_MS - 5 * HOUR), status: "CONFIRMED" });
      const withEntry = await insertAppointment(ctx, { startsAt: new Date(NOW_MS - 6 * HOUR), status: "CONFIRMED" });
      await prisma.financeEntry.create({
        data: { kind: "INCOME", amountCents: 987654, occurredOn: new Date("2030-03-04"), appointmentId: withEntry.id, createdByStaffId: ctx.staff.owner.id },
      });

      const a = await ctx.asReception.post(`/api/admin/appointments/${plain.id}/complete`);
      const b = await ctx.asReception.post(`/api/admin/appointments/${withEntry.id}/complete`);

      const strip = ({ id: _id, startsAt: _s, endsAt: _e, createdAt: _c, ...rest }) => rest;
      expect(strip(b.body.data.appointment)).toEqual(strip(a.body.data.appointment));
      expect(JSON.stringify(b.body)).not.toMatch(CANARY);
    });

    it("a recepcao que envia campo de valor ou outsideHours recebe 422", async () => {
      for (const extra of [{ amountCents: 15000 }, { priceCents: 100 }, { outsideHours: true }]) {
        const res = await ctx.asReception.post("/api/admin/appointments", {
          serviceId: ctx.clinic.short.id,
          professionalId: ctx.clinic.professional.id,
          date: DAYS.tuesday,
          time: "10:00",
          guestName: "Avulso",
          guestPhone: "83988081231",
          ...extra,
        });
        expect(res.status, JSON.stringify(extra)).toBe(422);
      }
      expect(await prisma.appointment.count({ where: { source: "OFFSITE" } })).toBe(0);
    });

    it("o paciente tambem nao ve valor: a agenda dele (proxima e historico) nao traz chave nem o valor canario", async () => {
      const patient = api(ctx.app, ctx.patient.cookie);
      await insertAppointment(ctx, { startsAt: new Date(NOW_MS + 4 * DAY), status: "CONFIRMED" });

      for (const path of ["/api/appointments?scope=upcoming", "/api/appointments?scope=history", `/api/availability?date=${DAYS.tuesday}&serviceId=${ctx.clinic.short.id}`]) {
        const res = await patient.get(path);
        expect(res.status, path).toBe(200);
        expect([...allKeys(res.body)].filter((key) => MONEY_KEY.test(key)), path).toEqual([]);
        expect(JSON.stringify(res.body), path).not.toMatch(CANARY);
      }
      // A consulta realizada com ganho esta no historico, sem nada financeiro.
      const history = await patient.get("/api/appointments?scope=history");
      expect(history.body.data.appointments.some((a) => a.id === linked.id)).toBe(true);
    });
  });

  describe("rotas so da proprietaria fora de /finance (equipe, auditoria e configuracoes)", () => {
    const FUTURE_ID = "00000000-0000-4000-8000-000000000000";
    const OWNER_ONLY = () => [
      ["GET /staff", (who) => who.get("/api/admin/staff"), false],
      ["POST /staff", (who) => who.post("/api/admin/staff", { name: "X", email: "x@example.com", reauthCode: "000000" }), false],
      ["POST /staff/:id/reset-access", (who) => who.post(`/api/admin/staff/${FUTURE_ID}/reset-access`, { reauthCode: "000000" }), false],
      ["POST /staff/:id/disable", (who) => who.post(`/api/admin/staff/${FUTURE_ID}/disable`, { reauthCode: "000000" }), false],
      ["GET /staff/:id/permissions", (who) => who.get(`/api/admin/staff/${ctx.staff.reception.id}/permissions`), false],
      [
        "PUT /staff/:id/permissions",
        (who) => who.put(`/api/admin/staff/${FUTURE_ID}/permissions`, { permissions: [], reauthCode: "000000" }),
        false,
      ],
      ["GET /audit", (who) => who.get(`/api/admin/audit?from=${DAYS.monday}&to=${DAYS.monday}`), false],
      ["GET /settings/services", (who) => who.get("/api/admin/settings/services"), true],
      ["PATCH /settings/services/:id", (who) => who.patch(`/api/admin/settings/services/${ctx.clinic.short.id}`, { active: true }), true],
      ["GET /settings/working-hours", (who) => who.get(`/api/admin/settings/working-hours?professionalId=${ctx.clinic.professional.id}`), false],
      [
        "PUT /settings/working-hours",
        (who) => who.put("/api/admin/settings/working-hours", { professionalId: ctx.clinic.professional.id, periods: [{ weekday: 1, start: "09:00", end: "12:00" }] }),
        false,
      ],
    ];

    it("anonimo 401 e recepcao 403 SEM nenhum dado, em todas, mesmo com corpo e id invalidos", async () => {
      for (const [name, run] of OWNER_ONLY()) {
        expect((await run(ctx.anonymous)).status, name).toBe(401);
        const res = await run(ctx.asReception);
        expect(res.status, name).toBe(403);
        expect(res.body, name).toEqual(FORBIDDEN_BODY);
      }
    });

    it("a proprietaria usa as rotas e so /settings/services carrega dinheiro (priceCents); o canario nao aparece", async () => {
      await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { priceCents: 98765 } });
      for (const [name, run, mayHaveMoney] of OWNER_ONLY()) {
        const res = await run(ctx.asOwner);
        // Passou pela sessao e pela permissao (o 401 REAUTH_FAILED de um codigo de teste e outra coisa).
        expect(res.body.error?.code, name).not.toBe("UNAUTHENTICATED");
        expect(res.body.error?.code, name).not.toBe("FORBIDDEN");
        const moneyKeys = [...allKeys(res.body)].filter((key) => MONEY_KEY.test(key));
        expect(moneyKeys.every((key) => key === "priceCents"), `${name}: ${moneyKeys}`).toBe(true);
        if (!mayHaveMoney) expect(moneyKeys, name).toEqual([]);
        expect(JSON.stringify(res.body), name).not.toMatch(CANARY);
      }
    });

    it("a auditoria e a equipe nao guardam nem mostram o valor lancado (o canario ja foi gravado no setup)", async () => {
      const audit = await ctx.asOwner.get(`/api/admin/audit?from=${DAYS.monday}&to=${DAYS.monday}`);
      expect(audit.status).toBe(200);
      expect(audit.body.data.events.length).toBeGreaterThan(0);
      expect(JSON.stringify(audit.body)).not.toMatch(/987654|123456|98765/);
      expect(JSON.stringify(await prisma.auditLog.findMany())).not.toMatch(/987654|123456/);
    });
  });

  describe("controle positivo (a varredura enxerga o dinheiro quando ele deve aparecer)", () => {
    it("a proprietaria ve o canario em /finance", async () => {
      const entries = await ctx.asOwner.get(`${FIN}/entries?month=2030-03`);
      expect(JSON.stringify(entries.body)).toMatch(CANARY);
      expect([...allKeys(entries.body)].some((key) => MONEY_KEY.test(key))).toBe(true);
    });
  });
});
