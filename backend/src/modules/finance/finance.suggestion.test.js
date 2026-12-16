import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { HOUR, at, DAYS, insertAppointment, setupAgenda } from "../../../test/agenda.js";
import { buildSuggestion } from "./finance.suggestion.js";

describe("valor sugerido: soma das regioes (funcao pura)", () => {
  it("soma os precos copiados e lista as regioes na ordem do catalogo", () => {
    const result = buildSuggestion({
      regions: [
        { regionKey: "queixo", priceCents: 30000 },
        { regionKey: "testa", priceCents: 50000 },
        { regionKey: "boca", priceCents: null },
      ],
      servicePriceCents: 99999,
    });
    expect(result).toEqual({
      suggestedAmountCents: 80000,
      suggestion: {
        source: "REGIONS",
        regions: [
          { key: "testa", label: "Testa", priceCents: 50000 },
          { key: "boca", label: "Boca e lábios", priceCents: null },
          { key: "queixo", label: "Queixo", priceCents: 30000 },
        ],
        regionsWithoutPrice: 1,
      },
    });
  });

  it("nenhuma regiao com preco: o preco atual do procedimento; sem ele, nulo", () => {
    const regions = [{ regionKey: "testa", priceCents: null }];
    expect(buildSuggestion({ regions, servicePriceCents: 35000 })).toMatchObject({
      suggestedAmountCents: 35000,
      suggestion: { source: "SERVICE", regionsWithoutPrice: 1 },
    });
    expect(buildSuggestion({ regions, servicePriceCents: null })).toMatchObject({
      suggestedAmountCents: null,
      suggestion: { source: null },
    });
    expect(buildSuggestion({ regions: [], servicePriceCents: null })).toEqual({
      suggestedAmountCents: null,
      suggestion: { source: null, regions: [], regionsWithoutPrice: 0 },
    });
  });

  it("soma acima do teto de R$ 1 milhao do PUT /income: sugestao nula, regioes continuam na lista", () => {
    const over = buildSuggestion({
      regions: [
        { regionKey: "testa", priceCents: 60_000_000 },
        { regionKey: "nariz", priceCents: 40_000_001 },
      ],
      servicePriceCents: null,
    });
    expect(over.suggestedAmountCents).toBeNull();
    expect(over.suggestion).toMatchObject({ source: "REGIONS", regionsWithoutPrice: 0 });
    expect(over.suggestion.regions).toHaveLength(2);

    const atCap = buildSuggestion({
      regions: [
        { regionKey: "testa", priceCents: 60_000_000 },
        { regionKey: "nariz", priceCents: 40_000_000 },
      ],
      servicePriceCents: null,
    });
    expect(atCap.suggestedAmountCents).toBe(100_000_000);
  });

  it("chave fora do catalogo (dado adulterado) e ignorada", () => {
    const result = buildSuggestion({
      regions: [
        { regionKey: "constructor", priceCents: 1 },
        { regionKey: "testa", priceCents: 700 },
      ],
      servicePriceCents: null,
    });
    expect(result.suggestedAmountCents).toBe(700);
    expect(result.suggestion.regions.map((region) => region.key)).toEqual(["testa"]);
  });
});

describe("GET /finance/appointments/:id/income com regioes", () => {
  let ctx;
  const FIN = "/api/admin/finance";
  const CANARY = 987655;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  const consulta = () => insertAppointment(ctx, { startsAt: new Date(at(DAYS.monday, "09:00").getTime() - 3 * HOUR), status: "CONFIRMED" });
  const regions = (appointmentId, rows) =>
    prisma.appointmentFaceRegion.createMany({
      data: rows.map(([regionKey, priceCents]) => ({ appointmentId, regionKey, priceCents })),
    });
  const income = (id) => ctx.asOwner.get(`${FIN}/appointments/${id}/income`);

  it("soma o preco COPIADO das regioes; mudar o preco do procedimento depois nao muda a soma", async () => {
    const row = await consulta();
    await regions(row.id, [["testa", 50000], ["queixo", 30000]]);
    await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { priceCents: 11111 } });

    const res = await income(row.id);

    expect(res.status).toBe(200);
    expect(res.body.data.suggestedAmountCents).toBe(80000);
    expect(res.body.data.suggestion).toEqual({
      source: "REGIONS",
      regions: [
        { key: "testa", label: "Testa", priceCents: 50000 },
        { key: "queixo", label: "Queixo", priceCents: 30000 },
      ],
      regionsWithoutPrice: 0,
    });
  });

  it("parte sem preco: soma so as que tinham e informa quantas ficaram sem", async () => {
    const row = await consulta();
    await regions(row.id, [["testa", 50000], ["boca", null], ["nariz", null]]);
    const { suggestedAmountCents, suggestion } = (await income(row.id)).body.data;
    expect(suggestedAmountCents).toBe(50000);
    expect(suggestion).toMatchObject({ source: "REGIONS", regionsWithoutPrice: 2 });
  });

  it("nenhuma regiao com preco: o preco do procedimento; sem preco nenhum, null", async () => {
    const row = await consulta();
    await regions(row.id, [["testa", null]]);
    await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { priceCents: 35000 } });
    expect((await income(row.id)).body.data).toMatchObject({
      suggestedAmountCents: 35000,
      suggestion: { source: "SERVICE", regionsWithoutPrice: 1 },
    });

    await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { priceCents: null } });
    expect((await income(row.id)).body.data).toMatchObject({ suggestedAmountCents: null, suggestion: { source: null } });
  });

  it("canario de regiao: o preco copiado aparece SO neste GET de /finance; a agenda dos dois perfis nao o traz", async () => {
    const row = await consulta();
    await regions(row.id, [["testa", CANARY]]);

    expect(JSON.stringify((await income(row.id)).body)).toContain(String(CANARY));
    const routes = [
      `/api/admin/appointments/${row.id}`,
      `/api/admin/appointments?from=${DAYS.monday}&to=${DAYS.sunday}`,
      "/api/admin/appointments/pending",
      "/api/admin/services",
      "/api/admin/indicators?month=2030-03",
    ];
    for (const who of [ctx.asOwner, ctx.asReception]) {
      for (const path of routes) {
        const res = await who.get(path);
        expect(res.status, path).toBe(200);
        expect(JSON.stringify(res.body), path).not.toContain(String(CANARY));
      }
    }
  });

  it("HTTP: soma acima do teto vem nula e o valor da propria resposta nunca e recusado pelo PUT /income", async () => {
    const row = await consulta();
    await regions(row.id, [["testa", 70_000_000], ["nariz", 70_000_000]]);

    const { suggestedAmountCents } = (await income(row.id)).body.data;

    expect(suggestedAmountCents).toBeNull();
    expect((await ctx.asOwner.put(`${FIN}/appointments/${row.id}/income`, { amountCents: 140_000_000 })).status).toBe(422);
  });

  it("a recepcao nao recebe a sugestao: 403", async () => {
    const row = await consulta();
    const res = await ctx.asReception.get(`${FIN}/appointments/${row.id}/income`);
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).not.toMatch(/suggest|priceCents/);
  });
});
