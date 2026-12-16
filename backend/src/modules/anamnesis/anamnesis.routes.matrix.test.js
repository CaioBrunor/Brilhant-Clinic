import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { seedStaff, signInStaff, staffApi } from "../../../test/staff.js";
import { DEFAULT_RECEPTION_GRANTS } from "../staff/staff.permissions.js";
import { BASE, customQuestions, setupAnamnesis } from "./anamnesis.testkit.js";

const GHOST = "00000000-0000-4000-8000-000000000000";

// Cada rota da anamnese, a permissao que ela exige e uma entrada que chega ate a regra (id
// inexistente: 404 para quem pode, nunca 403).
const ROUTES = [
  ["GET", "/templates", undefined, "anamnesis.view"],
  ["GET", `/templates/${GHOST}`, undefined, "anamnesis.view"],
  ["POST", "/templates", { title: "X", questions: customQuestions() }, "anamnesis.templates"],
  ["PUT", `/templates/${GHOST}`, { title: "X", questions: customQuestions(), version: 1 }, "anamnesis.templates"],
  ["PATCH", `/templates/${GHOST}`, { active: false }, "anamnesis.templates"],
  ["POST", `/templates/${GHOST}/review`, undefined, "anamnesis.templates"],
  ["GET", `/appointments/${GHOST}/records`, undefined, "anamnesis.view"],
  ["GET", `/records/${GHOST}`, undefined, "anamnesis.view"],
  ["POST", "/records", { appointmentId: GHOST, templateId: GHOST, templateVersion: 1, answers: [] }, "anamnesis.fill"],
  ["PUT", `/records/${GHOST}`, { version: 1, answers: [] }, "anamnesis.fill"],
];

describe("matriz de permissoes da anamnese", () => {
  let ctx;
  let fillOnly;

  beforeEach(async () => {
    ctx = await setupAnamnesis();
    const seeded = await seedStaff({
      name: "So Preenche",
      email: "so-preenche@example.com",
      grants: [...DEFAULT_RECEPTION_GRANTS, "anamnesis.fill"],
    });
    fillOnly = staffApi(ctx.app, await signInStaff(ctx.app, seeded, ctx.clock));
    ctx.clock.set(new Date("2030-03-04T12:00:00Z"));
    await prisma.auditLog.deleteMany();
  });

  const call = (who, [method, path, body]) => {
    const url = `${BASE}${path}`;
    if (method === "GET") return who.get(url);
    if (method === "POST") return who.post(url, body);
    if (method === "PUT") return who.put(url, body);
    return who.patch(url, body);
  };
  const WHO = {
    anonymous: () => ctx.anonymous,
    plain: () => ctx.asPlain,
    viewer: () => ctx.asViewer,
    filler: () => ctx.asFiller,
    fillOnly: () => fillOnly,
    owner: () => ctx.asOwner,
  };
  // Quem tem cada permissao (a "so preenche" tem fill SEM view: a regra da API descarta o fill).
  const HOLDERS = {
    "anamnesis.view": ["viewer", "filler", "owner"],
    "anamnesis.fill": ["filler", "owner"],
    "anamnesis.templates": ["owner"],
  };

  describe.each(ROUTES)("%s %s", (...route) => {
    const required = route[3];

    it("anonimo: 401", async () => {
      expect((await call(WHO.anonymous(), route)).status).toBe(401);
    });

    it.each(Object.keys(WHO).filter((name) => name !== "anonymous"))("%s", async (name) => {
      const res = await call(WHO[name](), route);
      if (HOLDERS[required].includes(name)) {
        expect(res.status, `${name} deveria passar da permissao`).not.toBe(403);
        expect(res.status).not.toBe(401);
      } else {
        expect(res.status, `${name} deveria ser barrado`).toBe(403);
        expect(res.body).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });
      }
    });
  });

  it("a permissao e relida a cada requisicao: revogar 'ver' tira o acesso na hora, sem novo login", async () => {
    expect((await ctx.asViewer.get(`${BASE}/templates`)).status).toBe(200);
    await prisma.staffPermissionGrant.deleteMany({
      where: { staffUserId: ctx.staff.viewer.id, permission: "anamnesis.view" },
    });
    expect((await ctx.asViewer.get(`${BASE}/templates`)).status).toBe(403);
  });

  it("liberar 'preencher' sem 'ver' nao vale: a recepcao nao cria ficha", async () => {
    const res = await fillOnly.post(`${BASE}/records`, ROUTES[8][2]);
    expect(res.status).toBe(403);
  });

  it("a recepcao nunca ganha 'templates' por linha inserida a mao na tabela", async () => {
    await prisma.staffPermissionGrant.create({
      data: { staffUserId: ctx.staff.filler.id, permission: "anamnesis.templates" },
    });
    expect((await ctx.asFiller.post(`${BASE}/templates`, ROUTES[2][2])).status).toBe(403);
  });
});
