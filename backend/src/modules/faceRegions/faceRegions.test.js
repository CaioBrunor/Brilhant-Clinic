import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { DAYS, MONEY_KEY, allKeys, insertAppointment, at, setupAgenda } from "../../../test/agenda.js";
import { api } from "../../../test/scheduling.js";

const SET = "/api/admin/settings";
const CANARY = 987655;

describe("regioes do rosto (17.4)", () => {
  let ctx;
  let client; // paciente do site
  let serviceId;

  beforeEach(async () => {
    ctx = await setupAgenda();
    client = api(ctx.app, ctx.patient.cookie);
    serviceId = ctx.clinic.short.id;
    await prisma.auditLog.deleteMany();
  });

  // Liga regioes direto no banco (os testes de booking nao dependem do PATCH).
  const enable = (regions, id = serviceId) =>
    prisma.serviceFaceRegion.createMany({
      data: Object.entries(regions).map(([regionKey, priceCents]) => ({ serviceId: id, regionKey, priceCents })),
    });
  // O total que a tela mostraria: soma dos precos das escolhidas, ou null se nenhuma tinha preco.
  const shownTotal = async (keys, id) => {
    const rows = await prisma.serviceFaceRegion.findMany({ where: { serviceId: id, regionKey: { in: keys } } });
    const priced = rows.filter((row) => row.priceCents !== null);
    return priced.length > 0 ? priced.reduce((sum, row) => sum + row.priceCents, 0) : null;
  };
  // Como o site: com regioes, manda o total mostrado, a nao ser que o teste diga outro (ou `null`
  // em `omitTotal`, para provar que ele e obrigatorio).
  const book = async ({ omitTotal, ...overrides } = {}, time = "09:00") => {
    const body = {
      serviceId,
      professionalId: ctx.clinic.professional.id,
      startsAt: at(DAYS.tuesday, time).toISOString(),
      ...overrides,
    };
    const keys = body.faceRegions;
    if (!omitTotal && !("displayedTotalCents" in body) && Array.isArray(keys) && keys.every((k) => typeof k === "string")) {
      body.displayedTotalCents = await shownTotal(keys, body.serviceId);
    }
    return client.post("/api/appointments", body);
  };
  const savedRegions = (appointmentId) =>
    prisma.appointmentFaceRegion.findMany({ where: { appointmentId }, orderBy: { regionKey: "asc" } });
  const countAppointments = () => prisma.appointment.count();
  const patch = (body, id = serviceId, who = ctx.asOwner) => who.patch(`${SET}/services/${id}`, body);

  describe("configuracoes (settings.manage)", () => {
    it("GET /settings/services traz as 11 do catalogo, na ordem, todas desligadas por padrao", async () => {
      const res = await ctx.asOwner.get(`${SET}/services`);
      const regions = res.body.data.services[0].faceRegions;

      expect(regions).toHaveLength(11);
      expect(regions.map((region) => region.key)).toEqual([
        "testa", "glabela", "pes-de-galinha", "olheiras", "nariz", "macas-do-rosto",
        "bigode-chines", "boca", "queixo", "mandibula", "pescoco",
      ]);
      expect(regions[0]).toEqual({ key: "testa", label: "Testa", enabled: false, priceCents: null });
      expect(regions.every((region) => region.enabled === false)).toBe(true);
    });

    it("PATCH liga regioes com preco opcional e priceCents nulo, numa chamada so", async () => {
      const res = await patch({
        priceCents: null,
        faceRegions: [
          { key: "queixo", priceCents: 30000 },
          { key: "testa", priceCents: null },
        ],
      });

      expect(res.status).toBe(200);
      const regions = res.body.data.service.faceRegions;
      expect(regions.find((r) => r.key === "testa")).toEqual({ key: "testa", label: "Testa", enabled: true, priceCents: null });
      expect(regions.find((r) => r.key === "queixo")).toMatchObject({ enabled: true, priceCents: 30000 });
      expect(regions.filter((r) => r.enabled)).toHaveLength(2);

      const pub = await client.get("/api/services");
      expect(pub.body.data.services.find((s) => s.id === serviceId).faceRegions).toEqual([
        { key: "testa", label: "Testa", priceCents: null },
        { key: "queixo", label: "Queixo", priceCents: 30000 },
      ]);
    });

    it("o conjunto enviado e o inteiro: o que saiu e desligado e o preco novo vale", async () => {
      await enable({ testa: 100, nariz: 200, queixo: 300 });
      const res = await patch({ faceRegions: [{ key: "nariz", priceCents: 250 }, { key: "boca", priceCents: 400 }] });

      expect(res.status).toBe(200);
      const rows = await prisma.serviceFaceRegion.findMany({ where: { serviceId }, orderBy: { regionKey: "asc" } });
      expect(rows.map((row) => [row.regionKey, row.priceCents])).toEqual([["boca", 400], ["nariz", 250]]);

      expect((await patch({ faceRegions: [] })).status).toBe(200);
      expect(await prisma.serviceFaceRegion.count({ where: { serviceId } })).toBe(0);
    });

    it.each([
      ["chave fora do catalogo", [{ key: "cabeca", priceCents: 100 }]],
      ["chave herdada de Object", [{ key: "constructor", priceCents: 100 }]],
      ["__proto__", [{ key: "__proto__", priceCents: 100 }]],
      ["repeticao", [{ key: "testa", priceCents: 100 }, { key: "testa", priceCents: 200 }]],
      ["preco zero", [{ key: "testa", priceCents: 0 }]],
      ["preco negativo", [{ key: "testa", priceCents: -5 }]],
      ["preco acima do maximo", [{ key: "testa", priceCents: 100_000_001 }]],
      ["preco fracionado", [{ key: "testa", priceCents: 10.5 }]],
      ["sem preco (campo ausente)", [{ key: "testa" }]],
      ["campo a mais", [{ key: "testa", priceCents: 100, enabled: true }]],
      ["mais de 11", Array.from({ length: 12 }, (_, i) => ({ key: i < 11 ? "testa" : "nariz", priceCents: i + 1 }))],
    ])("422: %s", async (_name, faceRegions) => {
      const res = await patch({ priceCents: null, faceRegions });
      expect(res.status).toBe(422);
      expect(await prisma.serviceFaceRegion.count()).toBe(0);
    });

    it("422: regioes ligadas junto com preco unico (T8), nos tres jeitos", async () => {
      // 1) as duas coisas na mesma chamada
      expect((await patch({ priceCents: 5000, faceRegions: [{ key: "testa", priceCents: 100 }] })).status).toBe(422);
      // 2) regioes sem zerar o preco que o procedimento ja tem
      await prisma.service.update({ where: { id: serviceId }, data: { priceCents: 5000 } });
      expect((await patch({ faceRegions: [{ key: "testa", priceCents: 100 }] })).status).toBe(422);
      expect(await prisma.serviceFaceRegion.count()).toBe(0);
      // 3) preco unico num procedimento que ja tem regioes
      await prisma.service.update({ where: { id: serviceId }, data: { priceCents: null } });
      await enable({ testa: 100 });
      expect((await patch({ priceCents: 7000 })).status).toBe(422);
      // E a duracao continua editavel.
      expect((await patch({ durationMinutes: 90 })).status).toBe(200);
    });

    it("a falha da regra desfaz tudo: nada muda (transacao)", async () => {
      await prisma.service.update({ where: { id: serviceId }, data: { priceCents: 5000 } });
      await patch({ durationMinutes: 90, faceRegions: [{ key: "testa", priceCents: 100 }] });
      const row = await prisma.service.findUniqueOrThrow({ where: { id: serviceId } });
      expect(row.durationMinutes).toBe(60);
    });

    it("auditoria: so o nome do campo, nunca chave de regiao nem valor", async () => {
      await patch({ priceCents: null, faceRegions: [{ key: "testa", priceCents: CANARY }] });
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "settings.service_updated" } });
      expect(JSON.parse(audit.details)).toEqual({ fields: ["priceCents", "faceRegions"] });
      expect(JSON.stringify(audit)).not.toContain(String(CANARY));
      expect(JSON.stringify(audit)).not.toContain("testa");
    });

    it("recepcao 403 e anonimo 401", async () => {
      const body = { priceCents: null, faceRegions: [] };
      expect((await patch(body, serviceId, ctx.asReception)).status).toBe(403);
      expect((await patch(body, serviceId, ctx.anonymous)).status).toBe(401);
    });
  });

  describe("GET /api/services (site)", () => {
    it("so as regioes ligadas, na ordem do catalogo, com preco; [] sem rosto; ignora chave desconhecida do banco", async () => {
      await enable({ queixo: 30000, testa: null, antiga: 1, constructor: 2 });
      const res = await client.get("/api/services");
      const byId = (id) => res.body.data.services.find((s) => s.id === id);

      expect(byId(serviceId).faceRegions).toEqual([
        { key: "testa", label: "Testa", priceCents: null },
        { key: "queixo", label: "Queixo", priceCents: 30000 },
      ]);
      expect(byId(ctx.clinic.long.id).faceRegions).toEqual([]);
    });
  });

  describe("pedido do site (POST /api/appointments)", () => {
    beforeEach(() => enable({ testa: 50000, nariz: null, queixo: 30000 }));

    it("copia o preco de cada regiao dentro da reserva; resposta so com os nomes, sem preco", async () => {
      const res = await book({ faceRegions: ["queixo", "testa", "nariz"] });

      expect(res.status).toBe(201);
      expect(res.body.data.appointment.faceRegions).toEqual([
        { key: "testa", label: "Testa" },
        { key: "nariz", label: "Nariz" },
        { key: "queixo", label: "Queixo" },
      ]);
      expect(res.body.data.appointment.faceRegionsDeferred).toBe(false);
      expect([...allKeys(res.body)].filter((key) => MONEY_KEY.test(key))).toEqual([]);

      const rows = await savedRegions(res.body.data.appointment.id);
      expect(rows.map((row) => [row.regionKey, row.priceCents])).toEqual([["nariz", null], ["queixo", 30000], ["testa", 50000]]);
    });

    it("mudar o preco ou desligar a regiao depois nao muda o pedido feito", async () => {
      const res = await book({ faceRegions: ["testa", "queixo"] });
      await patch({ faceRegions: [{ key: "testa", priceCents: 1 }] });

      const rows = await savedRegions(res.body.data.appointment.id);
      expect(rows.map((row) => [row.regionKey, row.priceCents])).toEqual([["queixo", 30000], ["testa", 50000]]);
    });

    it("'prefiro decidir na consulta': nenhuma regiao gravada e o marcador ligado", async () => {
      const res = await book({ faceRegionsDeferred: true });

      expect(res.status).toBe(201);
      expect(res.body.data.appointment).toMatchObject({ faceRegions: [], faceRegionsDeferred: true });
      expect(await savedRegions(res.body.data.appointment.id)).toEqual([]);
    });

    it("a duracao e a do procedimento, igual a de antes", async () => {
      const res = await book({ faceRegions: ["testa"] });
      expect(res.body.data.appointment.endsAt).toBe("2030-03-05T13:00:00.000Z");
    });

    it("total que o site mostrou: igual ao do servidor passa; diferente da 409 FACE_REGIONS_CHANGED e nao reserva", async () => {
      const ok = await book({ faceRegions: ["testa", "queixo", "nariz"], displayedTotalCents: 80000 });
      expect(ok.status).toBe(201);

      await prisma.serviceFaceRegion.update({
        where: { serviceId_regionKey: { serviceId, regionKey: "testa" } },
        data: { priceCents: 60000 },
      });
      const stale = await book({ faceRegions: ["testa"], displayedTotalCents: 50000 }, "10:00");
      expect(stale.status).toBe(409);
      expect(stale.body.error.code).toBe("FACE_REGIONS_CHANGED");
      expect(await countAppointments()).toBe(1);
    });

    it("nenhuma regiao com preco: o total mostrado e null (0 tambem vale); outro valor da 409 FACE_REGIONS_CHANGED", async () => {
      const wrong = await book({ faceRegions: ["nariz"], displayedTotalCents: 100 });
      expect(wrong.status).toBe(409);
      expect(wrong.body.error.code).toBe("FACE_REGIONS_CHANGED");
      expect((await book({ faceRegions: ["nariz"], displayedTotalCents: null })).status).toBe(201);
      expect((await book({ faceRegions: ["nariz"], displayedTotalCents: 0 }, "10:00")).status).toBe(201);
    });

    it("o total mostrado e obrigatorio com regioes (422) e nao vale sem elas", async () => {
      expect((await book({ faceRegions: ["testa"], omitTotal: true })).status).toBe(422);
      expect(await countAppointments()).toBe(0);
    });

    it("com regioes ligadas e nenhuma escolha: 409", async () => {
      const res = await book();
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("FACE_REGIONS_CHANGED");
      expect(await countAppointments()).toBe(0);
    });

    it("regiao desligada ou de outro procedimento: 409", async () => {
      const res = await book({ faceRegions: ["boca"] });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("FACE_REGIONS_CHANGED");
      // 'boca' esta ligada so no outro procedimento.
      await enable({ boca: 100 }, ctx.clinic.long.id);
      expect((await book({ faceRegions: ["boca"] })).status).toBe(409);
      expect(await countAppointments()).toBe(0);
    });

    it("procedimento SEM regioes ligadas com regioes ou 'decidir': 409; sem nada: segue como hoje", async () => {
      const other = { serviceId: ctx.clinic.long.id };
      expect((await book({ ...other, faceRegions: ["testa"] })).status).toBe(409);
      expect((await book({ ...other, faceRegionsDeferred: true })).status).toBe(409);
      const plain = await book({ ...other });
      expect(plain.status).toBe(201);
      expect(plain.body.data.appointment).toMatchObject({ faceRegions: [], faceRegionsDeferred: false });
    });

    it("'faceRegionsDeferred: false' sem regioes equivale a nenhuma escolha", async () => {
      expect((await book({ faceRegionsDeferred: false })).status).toBe(409);
      expect((await book({ serviceId: ctx.clinic.long.id, faceRegionsDeferred: false })).status).toBe(201);
    });

    it.each([
      ["regioes e 'decidir' juntos", { faceRegions: ["testa"], faceRegionsDeferred: true }],
      ["lista vazia", { faceRegions: [] }],
      ["chave fora do catalogo", { faceRegions: ["cabeca"] }],
      ["constructor", { faceRegions: ["constructor"] }],
      ["repeticao", { faceRegions: ["testa", "testa"] }],
      ["mais de 11", { faceRegions: Array.from({ length: 12 }, () => "testa") }],
      ["preco no corpo", { faceRegions: ["testa"], priceCents: 1 }],
      ["preco por regiao", { faceRegions: [{ key: "testa", priceCents: 1 }] }],
      ["valor no corpo", { faceRegions: ["testa"], amountCents: 1 }],
      ["total sem regioes", { faceRegionsDeferred: true, displayedTotalCents: 0 }],
      ["total null sem regioes", { faceRegionsDeferred: true, displayedTotalCents: null }],
      ["total negativo", { faceRegions: ["testa"], displayedTotalCents: -1 }],
      ["total fracionado", { faceRegions: ["testa"], displayedTotalCents: 1.5 }],
      ["tipo errado", { faceRegions: "testa" }],
    ])("422: %s", async (_name, extra) => {
      const res = await book(extra);
      expect(res.status).toBe(422);
      expect(await countAppointments()).toBe(0);
    });

    it("o preco enviado pelo paciente nunca e gravado (o canario fica fora do banco)", async () => {
      await book({ faceRegions: ["testa"], priceCents: CANARY });
      await book({ faceRegions: [{ key: "testa", priceCents: CANARY }] });
      expect(await prisma.appointmentFaceRegion.count({ where: { priceCents: CANARY } })).toBe(0);
    });

    it("GET /api/appointments e o cancelamento trazem so os nomes e 'decidir', sem preco", async () => {
      const created = await book({ faceRegions: ["testa", "queixo"] });
      await book({ faceRegionsDeferred: true }, "10:00");

      const list = await client.get("/api/appointments?scope=upcoming");
      expect(list.status).toBe(200);
      const [first, second] = list.body.data.appointments;
      expect(first.faceRegions).toEqual([{ key: "testa", label: "Testa" }, { key: "queixo", label: "Queixo" }]);
      expect(second).toMatchObject({ faceRegions: [], faceRegionsDeferred: true });
      expect([...allKeys(list.body)].filter((key) => MONEY_KEY.test(key))).toEqual([]);

      const cancelled = await client.post(`/api/appointments/${created.body.data.appointment.id}/cancel`);
      expect(cancelled.body.data.appointment.faceRegions).toHaveLength(2);
      expect([...allKeys(cancelled.body)].filter((key) => MONEY_KEY.test(key))).toEqual([]);
    });

    it("dois pedidos ao mesmo tempo para o mesmo horario: um 201 e um 409, sem regiao orfa", async () => {
      const other = api(ctx.app, (await (await import("../../../test/scheduling.js")).signIn(ctx.app, "outra@example.com")).cookie);
      const body = {
        serviceId,
        professionalId: ctx.clinic.professional.id,
        startsAt: at(DAYS.tuesday, "09:00").toISOString(),
        faceRegions: ["testa"],
        displayedTotalCents: 50000,
      };
      const [a, b] = await Promise.all([client.post("/api/appointments", body), other.post("/api/appointments", body)]);
      expect([a.status, b.status].sort()).toEqual([201, 409]);
      expect(await prisma.appointmentFaceRegion.count()).toBe(1);
    });
  });

  describe("consulta por fora (POST /api/admin/appointments)", () => {
    const offsite = (extra = {}, who = ctx.asOwner) =>
      who.post("/api/admin/appointments", {
        serviceId,
        professionalId: ctx.clinic.professional.id,
        date: DAYS.tuesday,
        time: "09:00",
        guestName: "Paciente Avulso",
        guestPhone: "(83) 98808-1231",
        ...extra,
      });

    beforeEach(() => enable({ testa: 50000, nariz: null }));

    it("com regioes: grava com a copia do preco, para os dois perfis; resposta so com nomes", async () => {
      for (const [who, time] of [[ctx.asOwner, "09:00"], [ctx.asReception, "10:00"]]) {
        const res = await offsite({ faceRegions: ["nariz", "testa"], time }, who);
        expect(res.status).toBe(201);
        expect(res.body.data.appointment.faceRegions).toEqual([
          { key: "testa", label: "Testa" },
          { key: "nariz", label: "Nariz" },
        ]);
        expect(res.body.data.appointment.faceRegionsDeferred).toBe(false);
        expect([...allKeys(res.body)].filter((key) => MONEY_KEY.test(key))).toEqual([]);
        const rows = await savedRegions(res.body.data.appointment.id);
        expect(rows.map((row) => [row.regionKey, row.priceCents])).toEqual([["nariz", null], ["testa", 50000]]);
      }
    });

    it("sem regioes (mesmo com regioes ligadas) e lista vazia: vazio e vazio", async () => {
      const none = await offsite();
      expect(none.status).toBe(201);
      expect(none.body.data.appointment).toMatchObject({ faceRegions: [], faceRegionsDeferred: false });
      const empty = await offsite({ faceRegions: [], time: "10:00" });
      expect(empty.status).toBe(201);
      expect(await prisma.appointmentFaceRegion.count()).toBe(0);
    });

    it("regiao desligada ou procedimento sem regioes: 409 e nada e criado", async () => {
      expect((await offsite({ faceRegions: ["boca"] })).body.error.code).toBe("FACE_REGIONS_CHANGED");
      const res = await offsite({ serviceId: ctx.clinic.long.id, faceRegions: ["testa"] });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("FACE_REGIONS_CHANGED");
      expect(await prisma.appointment.count({ where: { source: "OFFSITE" } })).toBe(0);
    });

    it.each([
      ["chave fora do catalogo", { faceRegions: ["cabeca"] }],
      ["repeticao", { faceRegions: ["testa", "testa"] }],
      ["decidir na consulta", { faceRegionsDeferred: true }],
      ["preco", { faceRegions: [{ key: "testa", priceCents: 1 }] }],
    ])("422: %s", async (_name, extra) => {
      expect((await offsite(extra)).status).toBe(422);
    });
  });

  describe("agenda do painel: so nomes, nunca preco", () => {
    it("canario de regiao: nenhuma rota da agenda, dos indicadores, do estoque nem do paciente o traz, nos dois perfis", async () => {
      await enable({ testa: CANARY, queixo: CANARY + 1 });
      const startsAt = at(DAYS.tuesday, "09:00");
      const row = await insertAppointment(ctx, { startsAt, status: "REQUESTED" });
      await prisma.appointmentFaceRegion.createMany({
        data: [
          { appointmentId: row.id, regionKey: "testa", priceCents: CANARY },
          { appointmentId: row.id, regionKey: "queixo", priceCents: CANARY + 1 },
        ],
      });
      const confirmed = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "14:00"), status: "CONFIRMED" });
      await prisma.appointmentFaceRegion.create({ data: { appointmentId: confirmed.id, regionKey: "nariz", priceCents: CANARY } });
      await prisma.appointment.update({ where: { id: row.id }, data: { faceRegionsDeferred: false } });

      const paths = [
        `/api/admin/appointments?from=${DAYS.monday}&to=${DAYS.nextMonday}`,
        "/api/admin/appointments/pending",
        `/api/admin/appointments/${row.id}`,
        `/api/admin/appointments/${confirmed.id}`,
        "/api/admin/services",
        "/api/admin/professionals",
        "/api/admin/appointments/pending-count",
        "/api/admin/stock/items",
        "/api/admin/indicators?month=2030-03",
        "/api/admin/auth/me",
      ];
      for (const who of [ctx.asOwner, ctx.asReception]) {
        for (const path of paths) {
          const res = await who.get(path);
          expect(res.status, path).toBe(200);
          expect(JSON.stringify(res.body), path).not.toContain(String(CANARY));
          expect([...allKeys(res.body)].filter((key) => MONEY_KEY.test(key)), path).toEqual([]);
        }
      }
      // Acao de transicao (confirmar) tambem so com nomes.
      const done = await ctx.asReception.post(`/api/admin/appointments/${row.id}/confirm`);
      expect(done.status).toBe(200);
      expect(JSON.stringify(done.body)).not.toContain(String(CANARY));
      expect(done.body.data.appointment.faceRegions).toEqual([
        { key: "testa", label: "Testa" },
        { key: "queixo", label: "Queixo" },
      ]);

      // Paciente do site.
      for (const path of ["/api/appointments?scope=upcoming", "/api/appointments?scope=history"]) {
        const res = await client.get(path);
        expect(JSON.stringify(res.body), path).not.toContain(String(CANARY));
      }
    });

    it("a lista de procedimentos da agenda traz so as regioes ligadas, sem preco", async () => {
      await enable({ queixo: 3141592, testa: 2718281 });
      const res = await ctx.asReception.get("/api/admin/services");
      const service = res.body.data.services.find((s) => s.id === serviceId);
      expect(service.faceRegions).toEqual([{ key: "testa", label: "Testa" }, { key: "queixo", label: "Queixo" }]);
      expect(res.body.data.services.find((s) => s.id === ctx.clinic.long.id).faceRegions).toEqual([]);
      expect(JSON.stringify(res.body)).not.toMatch(/3141592|2718281/);
      expect([...allKeys(res.body)].filter((key) => MONEY_KEY.test(key))).toEqual([]);
    });

    it("detalhe e lista mostram 'decidir na consulta' e [] sem regiao", async () => {
      const row = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00"), status: "REQUESTED" });
      await prisma.appointment.update({ where: { id: row.id }, data: { faceRegionsDeferred: true } });
      const res = await ctx.asOwner.get(`/api/admin/appointments/${row.id}`);
      expect(res.body.data.appointment).toMatchObject({ faceRegions: [], faceRegionsDeferred: true });
    });
  });
});
