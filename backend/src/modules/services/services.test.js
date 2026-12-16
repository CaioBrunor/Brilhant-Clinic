import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { makeApp, resetDb } from "../../../test/helpers.js";
import { api, seedClinic, signIn } from "../../../test/scheduling.js";

describe("catalogo: servicos e profissionais", () => {
  const app = makeApp();
  let client;

  beforeEach(async () => {
    await resetDb();
    await seedClinic();
    client = api(app, (await signIn(app)).cookie);
  });

  it("GET /api/services: id, slug, nome, categoria, duracao e preco (null sem preco), so ativos", async () => {
    await prisma.service.create({
      data: { slug: "inativo", name: "Inativo", category: "DENTISTRY", active: false },
    });

    const res = await client.get("/api/services");
    expect(res.status).toBe(200);
    expect(res.body.data.services).toEqual([
      {
        id: expect.any(String),
        slug: "curto",
        name: "Procedimento curto",
        category: "DENTISTRY",
        durationMinutes: 60,
        priceCents: null,
        faceRegions: [],
      },
      {
        id: expect.any(String),
        slug: "longo",
        name: "Procedimento longo",
        category: "FACIAL_HARMONIZATION",
        durationMinutes: 120,
        priceCents: null,
        faceRegions: [],
      },
    ]);
  });

  it("GET /api/services devolve priceCents como inteiro quando o preco esta cadastrado", async () => {
    await prisma.service.update({ where: { slug: "curto" }, data: { priceCents: 15000 } });

    const res = await client.get("/api/services");
    const curto = res.body.data.services.find((s) => s.slug === "curto");
    expect(curto.priceCents).toBe(15000);
  });

  it("GET /api/services ordena odontologia antes de harmonizacao e por sortOrder", async () => {
    await prisma.service.create({
      data: { slug: "a-primeiro", name: "A", category: "DENTISTRY", sortOrder: 0 },
    });
    const res = await client.get("/api/services");
    expect(res.body.data.services.map((s) => s.slug)).toEqual(["a-primeiro", "curto", "longo"]);
  });

  it("GET /api/professionals: so ativas, com id e nome", async () => {
    await prisma.professional.create({ data: { name: "Inativa", active: false } });
    const res = await client.get("/api/professionals");
    expect(res.status).toBe(200);
    expect(res.body.data.professionals).toEqual([
      { id: expect.any(String), name: "Profissional Teste" },
    ]);
  });
});
