import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { DAYS, DAY, HOUR, MONEY_KEY, allKeys, at, insertAppointment, insertGuest, setupAgenda } from "../../../test/agenda.js";

const NOW_MS = at(DAYS.monday, "09:00").getTime();
const FUTURE = () => new Date(NOW_MS + 3 * DAY);
const PAST = () => new Date(NOW_MS - 3 * HOUR);
const ID = "00000000-0000-4000-8000-000000000000";

// Matriz da secao 12.1: tabela rota x perfil, para todas as rotas da agenda e dos bloqueios.
// Anonimo -> 401; perfil sem permissao -> 403 sem dado; permitido -> nem 401 nem 403.
describe("matriz de permissoes: agenda e bloqueios", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  const offsiteBody = () => ({
    serviceId: ctx.clinic.short.id,
    professionalId: ctx.clinic.professional.id,
    date: DAYS.tuesday,
    time: "10:00",
    guestName: "Avulso",
    guestPhone: "83988081231",
  });
  const blockBody = () => ({
    professionalId: ctx.clinic.professional.id,
    fromDate: DAYS.tuesday,
    toDate: DAYS.tuesday,
  });

  // Cada rota recebe um alvo novo (uma linha por chamada), para a acao poder dar certo.
  const ROUTES = [
    { name: "GET /services", allowed: ["owner", "reception"], run: (who) => who.get("/api/admin/services") },
    { name: "GET /professionals", allowed: ["owner", "reception"], run: (who) => who.get("/api/admin/professionals") },
    {
      name: "GET /appointments",
      allowed: ["owner", "reception"],
      run: (who) => who.get(`/api/admin/appointments?from=${DAYS.monday}&to=${DAYS.sunday}`),
    },
    { name: "GET /appointments/pending", allowed: ["owner", "reception"], run: (who) => who.get("/api/admin/appointments/pending") },
    { name: "GET /appointments/pending-count", allowed: ["owner", "reception"], run: (who) => who.get("/api/admin/appointments/pending-count") },
    {
      name: "GET /appointments/:id",
      allowed: ["owner", "reception"],
      run: async (who) => who.get(`/api/admin/appointments/${(await insertAppointment(ctx, { startsAt: FUTURE() })).id}`),
    },
    { name: "POST /appointments", allowed: ["owner", "reception"], run: (who) => who.post("/api/admin/appointments", offsiteBody()) },
    ...[
      ["confirm", "REQUESTED", FUTURE, ["owner", "reception"]],
      ["decline", "REQUESTED", FUTURE, ["owner", "reception"]],
      ["approve", "PENDING_APPROVAL", FUTURE, ["owner"]],
      ["reject", "PENDING_APPROVAL", FUTURE, ["owner"]],
      ["withdraw", "PENDING_APPROVAL", FUTURE, ["reception"]],
      ["cancel", "CONFIRMED", FUTURE, ["owner"]],
      ["complete", "CONFIRMED", PAST, ["owner", "reception"]],
      ["no-show", "CONFIRMED", PAST, ["owner", "reception"]],
      ["reopen", "COMPLETED", PAST, ["owner"]],
    ].map(([action, status, start, allowed]) => ({
      name: `POST /appointments/:id/${action}`,
      allowed,
      run: async (who) => {
        // O registro pendente e da pessoa "reception" (a unica que pode retirar).
        const row = await insertGuest(ctx, { startsAt: start(), status, createdByStaffId: ctx.staff.reception.id });
        return who.post(`/api/admin/appointments/${row.id}/${action}`);
      },
    })),
    { name: "GET /blocks", allowed: ["owner", "reception"], run: (who) => who.get(`/api/admin/blocks?from=${DAYS.monday}&to=${DAYS.sunday}`) },
    { name: "POST /blocks", allowed: ["owner", "reception"], run: (who) => who.post("/api/admin/blocks", blockBody()) },
    {
      name: "DELETE /blocks/:id",
      allowed: ["owner", "reception"],
      run: async (who) => {
        const created = await prisma.scheduleBlock.create({
          data: { professionalId: ctx.clinic.professional.id, startsAt: at(DAYS.tuesday, "09:00"), endsAt: at(DAYS.tuesday, "10:00") },
        });
        return who.delete(`/api/admin/blocks/${created.id}`);
      },
    },
  ];

  for (const route of ROUTES) {
    describe(route.name, () => {
      it("anonimo: 401", async () => {
        const res = await route.run(ctx.anonymous);
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("UNAUTHENTICATED");
      });

      for (const profile of ["owner", "reception"]) {
        const who = () => (profile === "owner" ? ctx.asOwner : ctx.asReception);
        if (route.allowed.includes(profile)) {
          it(`${profile}: permitido (2xx)`, async () => {
            const res = await route.run(who());
            expect(res.status).toBeGreaterThanOrEqual(200);
            expect(res.status).toBeLessThan(300);
          });
        } else {
          it(`${profile}: 403 sem nenhum dado`, async () => {
            const res = await route.run(who());
            expect(res.status).toBe(403);
            expect(res.body).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });
          });
        }
      }
    });
  }

  it("a permissao e conferida antes da validacao nas rotas com corpo ou parametro", async () => {
    // A recepcao em rota so da proprietaria, com id e corpo invalidos: 403, nunca 422.
    for (const action of ["approve", "reject", "cancel", "reopen"]) {
      const res = await ctx.asReception.post(`/api/admin/appointments/nao-e-uuid/${action}`, { lixo: 1 });
      expect(res.status, action).toBe(403);
    }
    // E a proprietaria, com o mesmo id invalido, recebe a validacao (422).
    expect((await ctx.asOwner.post("/api/admin/appointments/nao-e-uuid/approve")).status).toBe(422);
    expect((await ctx.asOwner.post(`/api/admin/appointments/${ID}/approve`)).status).toBe(404);
  });

  it("nenhuma resposta (leitura ou escrita) traz chave de valor nem o valor lancado, para os dois perfis", async () => {
    const linked = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
    await prisma.financeEntry.create({
      data: { kind: "INCOME", amountCents: 987654, occurredOn: new Date("2030-03-04"), appointmentId: linked.id, createdByStaffId: ctx.staff.owner.id },
    });

    const responses = [];
    for (const who of [ctx.asReception, ctx.asOwner]) {
      for (const route of ROUTES) {
        if (route.name.includes("DELETE")) continue;
        responses.push([route.name, await route.run(who)]);
      }
    }
    responses.push(["detalhe com lancamento", await ctx.asReception.get(`/api/admin/appointments/${linked.id}`)]);
    responses.push(["complete com lancamento", await ctx.asReception.post(`/api/admin/appointments/${linked.id}/complete`)]);

    for (const [name, res] of responses) {
      expect([...allKeys(res.body)].filter((key) => MONEY_KEY.test(key)), name).toEqual([]);
      expect(JSON.stringify(res.body), name).not.toMatch(/987654|9876,54|9\.876,54/);
    }
  });
});
