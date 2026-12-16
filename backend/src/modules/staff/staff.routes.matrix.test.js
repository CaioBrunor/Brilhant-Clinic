import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { setupAgenda } from "../../../test/agenda.js";
import { ADMIN_ORIGIN } from "../../../test/staff.js";
import { ALL_PERMISSIONS } from "./staff.permissions.js";

// Secao 12.1 ("Matriz de permissoes" e "Separacao site x painel"): UMA tabela rota x perfil para
// TODAS as rotas da secao 8, e Origin estrito em TODA rota que altera estado. As tabelas abaixo
// vem da especificacao (3.3 e 8), nao do codigo: se alguem registrar uma rota nova (ou esquecer a
// permissao de uma), o teste da lista de rotas ou o da matriz falha.
const ID = "00000000-0000-4000-8000-000000000000";
const FORBIDDEN_BODY = { error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } };

// Matriz 3.3 e 17.2: permissao -> [proprietaria, recepcao PADRAO]. A recepcao do cenario de teste tem as
// seis liberacoes padrao (o que ela ja fazia); as de anamnese vem desligadas. As liberacoes por pessoa
// tem testes proprios (staff.permissions.test.js e staff.team.permissions.test.js).
const GRANTS = {
  "account.self": [true, true],
  "agenda.view": [true, true],
  "requests.review": [true, true],
  "offsite.create": [true, true],
  "offsite.review": [true, false],
  "offsite.withdraw": [false, true],
  "outcome.mark": [true, true],
  "outcome.reopen": [true, false],
  "appointments.cancel": [true, false],
  "blocks.manage": [true, true],
  "finance.manage": [true, false],
  "finance.view": [true, false],
  "indicators.view": [true, true],
  "stock.manage": [true, true],
  "staff.manage": [true, false],
  "audit.view": [true, false],
  "settings.manage": [true, false],
  "anamnesis.view": [true, false],
  "anamnesis.fill": [true, false],
  "anamnesis.templates": [true, false],
};

// Rotas da secao 8: [metodo, caminho sob /api/admin, permissao]. `null` = publica (sem sessao).
const ROUTES = [
  ["POST", "/auth/login", null],
  ["POST", "/auth/logout", null],
  ["GET", "/auth/me", "account.self"],
  ["POST", "/auth/password", "account.self"],
  ["POST", "/auth/recovery-codes", "account.self"],
  ["POST", "/auth/sessions/revoke-others", "account.self"],
  ["PUT", "/auth/photo", "account.self"],
  ["DELETE", "/auth/photo", "account.self"],
  ["GET", "/staff-photos/:staffId", "account.self"],
  ["POST", "/setup/start", null],
  ["POST", "/setup/complete", null],
  ["GET", "/appointments", "agenda.view"],
  ["GET", "/appointments/pending", "agenda.view"],
  ["GET", "/appointments/pending-count", "agenda.view"],
  ["GET", "/appointments/:id", "agenda.view"],
  ["POST", "/appointments", "offsite.create"],
  ["POST", "/appointments/:id/confirm", "requests.review"],
  ["POST", "/appointments/:id/decline", "requests.review"],
  ["POST", "/appointments/:id/approve", "offsite.review"],
  ["POST", "/appointments/:id/reject", "offsite.review"],
  ["POST", "/appointments/:id/withdraw", "offsite.withdraw"],
  ["POST", "/appointments/:id/cancel", "appointments.cancel"],
  ["POST", "/appointments/:id/complete", "outcome.mark"],
  ["POST", "/appointments/:id/no-show", "outcome.mark"],
  ["POST", "/appointments/:id/reopen", "outcome.reopen"],
  ["GET", "/services", "agenda.view"],
  ["GET", "/professionals", "agenda.view"],
  ["GET", "/blocks", "agenda.view"],
  ["POST", "/blocks", "blocks.manage"],
  ["DELETE", "/blocks/:id", "blocks.manage"],
  ["GET", "/finance/indicators", "finance.view"],
  ["GET", "/finance/dashboard", "finance.view"],
  ["GET", "/finance/entries", "finance.view"],
  ["GET", "/finance/categories", "finance.view"],
  ["POST", "/finance/entries", "finance.manage"],
  ["PATCH", "/finance/entries/:id", "finance.manage"],
  ["DELETE", "/finance/entries/:id", "finance.manage"],
  ["GET", "/finance/fixed-expenses", "finance.view"],
  ["POST", "/finance/fixed-expenses", "finance.manage"],
  ["PATCH", "/finance/fixed-expenses/:id", "finance.manage"],
  ["POST", "/finance/fixed-expenses/:id/end", "finance.manage"],
  ["DELETE", "/finance/fixed-expenses/:id", "finance.manage"],
  ["GET", "/finance/appointments/missing-income", "finance.view"],
  ["GET", "/finance/appointments/:id/income", "finance.view"],
  ["PUT", "/finance/appointments/:id/income", "finance.manage"],
  ["GET", "/indicators", "indicators.view"],
  ["GET", "/stock/items", "stock.manage"],
  ["POST", "/stock/items", "stock.manage"],
  ["PATCH", "/stock/items/:id", "stock.manage"],
  ["DELETE", "/stock/items/:id", "stock.manage"],
  ["POST", "/stock/items/:id/restocks", "stock.manage"],
  ["POST", "/stock/items/:id/corrections", "stock.manage"],
  ["GET", "/stock/items/:id/movements", "stock.manage"],
  ["GET", "/staff", "staff.manage"],
  ["POST", "/staff", "staff.manage"],
  ["GET", "/staff/:id/permissions", "staff.manage"],
  ["PUT", "/staff/:id/permissions", "staff.manage"],
  ["POST", "/staff/:id/reset-access", "staff.manage"],
  ["POST", "/staff/:id/disable", "staff.manage"],
  ["GET", "/audit", "audit.view"],
  ["GET", "/settings/services", "settings.manage"],
  ["PATCH", "/settings/services/:id", "settings.manage"],
  ["GET", "/settings/working-hours", "settings.manage"],
  ["PUT", "/settings/working-hours", "settings.manage"],
];

const MUTATING = ROUTES.filter(([method]) => method !== "GET");
const pathOf = (template) => `/api/admin${template.replace(/:\w+/g, ID)}`;

// Percorre as camadas do Express 5 (router 2.x) e devolve "METODO /caminho completo" de cada rota.
// Depende de `layer.rawPath` (caminho de montagem) e de `handle.stack`: se uma versao futura mudar
// isso, o teste falha alto em vez de passar vazio.
function registeredRoutes(stack, prefix = "") {
  const found = [];
  for (const layer of stack) {
    if (layer.route) {
      for (const method of Object.keys(layer.route.methods)) {
        found.push(`${method.toUpperCase()} ${prefix}${layer.route.path}`.replace(/(.)\/$/, "$1"));
      }
    } else if (Array.isArray(layer.handle?.stack)) {
      const mount = typeof layer.rawPath === "string" && layer.rawPath !== "/" ? layer.rawPath : "";
      found.push(...registeredRoutes(layer.handle.stack, prefix + mount));
    }
  }
  return found;
}

// "METODO /caminho" -> nomes dos handlers da rota (na ordem). Mesma caminhada de registeredRoutes.
function registeredHandlers(stack, prefix = "") {
  const found = new Map();
  for (const layer of stack) {
    if (layer.route) {
      const names = layer.route.stack.map((item) => item.handle?.name ?? "");
      for (const method of Object.keys(layer.route.methods)) {
        found.set(`${method.toUpperCase()} ${prefix}${layer.route.path}`.replace(/(.)\/$/, "$1"), names);
      }
    } else if (Array.isArray(layer.handle?.stack)) {
      const mount = typeof layer.rawPath === "string" && layer.rawPath !== "/" ? layer.rawPath : "";
      for (const [key, names] of registeredHandlers(layer.handle.stack, prefix + mount)) found.set(key, names);
    }
  }
  return found;
}

// A anamnese (/anamnesis/*) tem matriz propria (anamnesis.routes.matrix.test.js): fica fora da
// comparacao "exatamente as rotas" desta tabela, mas NAO fora da varredura de requirePermission.
const OWN_MATRIX = " /anamnesis/";

describe("matriz rota x perfil do painel (secao 8 inteira)", () => {
  let ctx;

  beforeAll(async () => {
    ctx = await setupAgenda();
  });

  const who = { anonymous: () => ctx.anonymous, owner: () => ctx.asOwner, reception: () => ctx.asReception };

  // Corpo `{}` e id inexistente: nenhuma rota permitida chega a gravar algo (422 ou 404).
  function call(actor, [method, template]) {
    const path = pathOf(template);
    const client = who[actor]();
    if (method === "GET") return client.get(path);
    if (method === "DELETE") return client.delete(path);
    return client[method.toLowerCase()](path, {});
  }

  it("o roteador registra exatamente as rotas da secao 8: nem uma a mais, nem uma a menos", () => {
    const registered = registeredRoutes(ctx.app.router.stack)
      .filter((route) => route.includes(" /api/admin"))
      .map((route) => route.replace(" /api/admin", " "))
      .filter((route) => !route.includes(OWN_MATRIX))
      .sort();
    const expected = ROUTES.map(([method, template]) => `${method} ${template}`).sort();
    expect(registered).toEqual(expected);
  });

  it("TODA rota de /api/admin tem requirePermission, fora as publicas (login, logout e primeiro acesso)", () => {
    const publicRoutes = new Set(
      ROUTES.filter(([, , permission]) => permission === null).map(([method, template]) => `${method} /api/admin${template}`),
    );
    const handlers = registeredHandlers(ctx.app.router.stack);
    const adminRoutes = [...handlers.keys()].filter((key) => key.includes(" /api/admin/"));
    expect(adminRoutes.length).toBeGreaterThan(55);

    const withoutPermission = adminRoutes.filter(
      (key) => !publicRoutes.has(key) && !handlers.get(key).includes("requirePermissionMiddleware"),
    );
    expect(withoutPermission).toEqual([]);
    // As publicas sao so as da tabela (nenhuma rota nova nasce publica sem aparecer aqui).
    const reallyPublic = adminRoutes.filter((key) => !handlers.get(key).includes("requirePermissionMiddleware"));
    expect(new Set(reallyPublic)).toEqual(publicRoutes);
  });

  it("todo requirePermission(\"...\") do codigo existe no catalogo de permissoes", () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const sources = [];
    const walk = (dir) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (name.endsWith(".js") && !name.endsWith(".test.js")) sources.push(full);
      }
    };
    walk(root);

    const used = new Set();
    for (const file of sources) {
      for (const match of readFileSync(file, "utf8").matchAll(/requirePermission\(\s*"([^"]+)"\s*\)/g)) {
        used.add(match[1]);
      }
    }
    expect(used.size).toBeGreaterThan(10);
    expect([...used].filter((id) => !ALL_PERMISSIONS.includes(id))).toEqual([]);
  });

  it("toda permissao usada na tabela existe na matriz 3.3", () => {
    for (const [, template, permission] of ROUTES) {
      if (permission !== null) expect(GRANTS, template).toHaveProperty([permission]);
    }
  });

  it("anonimo recebe 401 UNAUTHENTICATED em toda rota que exige sessao, sem nenhum dado", async () => {
    const before = await tableCounts();
    for (const route of ROUTES.filter(([, , permission]) => permission !== null)) {
      const res = await call("anonymous", route);
      expect(res.status, `${route[0]} ${route[1]}`).toBe(401);
      expect(res.body.error.code, `${route[0]} ${route[1]}`).toBe("UNAUTHENTICATED");
      expect(res.body.data, `${route[0]} ${route[1]}`).toBeUndefined();
    }
    expect(await tableCounts()).toEqual(before);
  });

  it("as rotas publicas nao pedem sessao nem dao 403", async () => {
    for (const route of ROUTES.filter(([, , permission]) => permission === null)) {
      if (route[1] === "/auth/logout") continue; // sem cookie, 204: nada a conferir alem de nao ser 401/403
      const res = await call("anonymous", route);
      expect(res.body.error?.code, `${route[0]} ${route[1]}`).not.toBe("UNAUTHENTICATED");
      expect(res.body.error?.code, `${route[0]} ${route[1]}`).not.toBe("FORBIDDEN");
    }
    expect((await call("anonymous", ["POST", "/auth/logout"])).status).toBe(204);
  });

  for (const [actor, column] of [
    ["owner", 0],
    ["reception", 1],
  ]) {
    it(`${actor}: 403 sem nenhum dado onde a matriz nega, e passa pela autorizacao onde permite`, async () => {
      const before = await tableCounts();
      for (const route of ROUTES.filter(([, , permission]) => permission !== null)) {
        const [method, template, permission] = route;
        const label = `${actor} ${method} ${template}`;
        const res = await call(actor, route);

        if (GRANTS[permission][column]) {
          expect(res.body.error?.code, label).not.toBe("FORBIDDEN");
          expect(res.body.error?.code, label).not.toBe("UNAUTHENTICATED");
        } else {
          expect(res.status, label).toBe(403);
          expect(res.body, label).toEqual(FORBIDDEN_BODY);
        }
      }
      expect(await tableCounts()).toEqual(before);
    });
  }

  it("a permissao vem antes da validacao: corpo e id invalidos da recepcao em rota negada dao 403, nunca 422 nem 404", async () => {
    const denied = ROUTES.filter(([, , permission]) => permission !== null && !GRANTS[permission][1]);
    expect(denied.length).toBeGreaterThan(10);
    for (const [method, template] of denied) {
      const path = `/api/admin${template.replace(/:\w+/g, "id-invalido")}?month=lixo&from=x`;
      const req = request(ctx.app)[method.toLowerCase()](path).set("Cookie", ctx.cookies.reception);
      const res = method === "GET" ? await req : await req.set("Origin", ADMIN_ORIGIN).send({ lixo: 1 });
      expect(res.status, `${method} ${template}`).toBe(403);
      expect(res.body, `${method} ${template}`).toEqual(FORBIDDEN_BODY);
    }
  });

  describe("Origin estrito em TODA rota que altera estado (com cookie valido da proprietaria)", () => {
    const attacks = {
      "Origin do site": { Origin: "http://localhost:5173" },
      "Origin de outro site": { Origin: "https://evil.example" },
      "sem Origin": {},
      "sem Origin, com Sec-Fetch-Site same-origin": { "Sec-Fetch-Site": "same-origin" },
      "Origin: null": { Origin: "null" },
      "Origin certo com Sec-Fetch-Site cross-site": { Origin: ADMIN_ORIGIN, "Sec-Fetch-Site": "cross-site" },
      "Origin certo com Sec-Fetch-Site same-site": { Origin: ADMIN_ORIGIN, "Sec-Fetch-Site": "same-site" },
    };

    it("a lista de rotas que alteram estado tem POST, PUT, PATCH e DELETE", () => {
      expect(new Set(MUTATING.map(([method]) => method))).toEqual(new Set(["POST", "PUT", "PATCH", "DELETE"]));
      expect(MUTATING.length).toBeGreaterThan(30);
    });

    for (const [label, headers] of Object.entries(attacks)) {
      it(`403 FORBIDDEN_ORIGIN, com e sem corpo, e nada muda: ${label}`, async () => {
        const before = await tableCounts();
        for (const [method, template] of MUTATING) {
          const path = pathOf(template);
          const bare = await request(ctx.app)[method.toLowerCase()](path).set({ Cookie: ctx.cookies.owner, ...headers });
          const withBody = await request(ctx.app)
            [method.toLowerCase()](path)
            .set({ Cookie: ctx.cookies.owner, ...headers })
            .send({});
          for (const res of [bare, withBody]) {
            expect(res.status, `${method} ${template} (${label})`).toBe(403);
            expect(res.body.error.code, `${method} ${template} (${label})`).toBe("FORBIDDEN_ORIGIN");
          }
        }
        expect(await tableCounts()).toEqual(before);
      });
    }

    // "POST /api/* do paciente com Origin do painel -> 403": a lista sai do proprio roteador do
    // site, entao uma rota nova de escrita do paciente entra na varredura sozinha.
    it("TODA rota de escrita do site do paciente (/api/*) recusa o Origin do painel, com cookie de paciente valido", async () => {
      const siteWrites = registeredRoutes(ctx.app.router.stack)
        .filter((route) => route.includes(" /api/") && !route.includes(" /api/admin/") && !route.startsWith("GET "))
        .map((route) => route.split(" "));
      expect(siteWrites.length).toBeGreaterThanOrEqual(8);
      expect(siteWrites.map(([, path]) => path)).toEqual(
        expect.arrayContaining(["/api/auth/register", "/api/auth/login", "/api/appointments", "/api/appointments/:id/rating"]),
      );

      const users = await prisma.user.count();
      for (const [method, template] of siteWrites) {
        const res = await request(ctx.app)
          [method.toLowerCase()](template.replace(/:\w+/g, ID))
          .set({ Cookie: ctx.patient.cookie, Origin: ADMIN_ORIGIN })
          .send({});
        expect(res.status, `${method} ${template}`).toBe(403);
        expect(res.body.error.code, `${method} ${template}`).toBe("FORBIDDEN_ORIGIN");
      }
      expect(await prisma.user.count()).toBe(users);
    });

    it("o Origin do painel passa pela checagem (a rota responde com o proprio erro, nunca FORBIDDEN_ORIGIN)", async () => {
      for (const [method, template] of MUTATING.filter(([, , permission]) => permission !== null)) {
        const res = await request(ctx.app)
          [method.toLowerCase()](pathOf(template))
          .set({ Cookie: ctx.cookies.owner, Origin: ADMIN_ORIGIN })
          .send({});
        expect(res.body.error?.code, `${method} ${template}`).not.toBe("FORBIDDEN_ORIGIN");
      }
    });
  });
});

// Contagens de linhas das tabelas que o painel altera: provam que uma recusa nao gravou nada.
async function tableCounts() {
  return {
    appointments: await prisma.appointment.count(),
    blocks: await prisma.scheduleBlock.count(),
    finance: await prisma.financeEntry.count(),
    stockItems: await prisma.stockItem.count(),
    stockEvents: await prisma.stockEvent.count(),
    staff: await prisma.staffUser.count(),
    grants: await prisma.staffPermissionGrant.count(),
    fixedExpenses: await prisma.fixedExpense.count(),
    sessions: await prisma.staffSession.count(),
    photos: await prisma.staffPhoto.count(),
    audit: await prisma.auditLog.count(),
  };
}

// Secao 8.10: `adminWrite` vale para "toda rota que altera estado, depois da sessao", por pessoa da
// equipe. Com a cota esgotada, cada rota de escrita autenticada responde 429; a leitura nao gasta
// nem sofre esse limite. Describe proprio no fim do arquivo: ele refaz o banco com limite 1.
describe("adminWrite protege TODA rota autenticada que altera estado", () => {
  let limited;

  beforeAll(async () => {
    limited = await setupAgenda({ limits: { adminWrite: { limit: 1 } } });
  });

  const authenticatedWrites = MUTATING.filter(([, , permission]) => permission !== null);

  it("a lista cobre as escritas autenticadas de todos os modulos", () => {
    expect(authenticatedWrites.length).toBeGreaterThanOrEqual(30);
    for (const prefix of ["/auth/", "/appointments", "/blocks", "/finance/", "/finance/fixed-expenses", "/stock/", "/staff", "/staff/:id/permissions", "/settings/"]) {
      expect(authenticatedWrites.some(([, template]) => template.startsWith(prefix)), prefix).toBe(true);
    }
  });

  it("depois da primeira escrita, as demais respondem 429 (ou 403 onde a proprietaria nao tem permissao); leituras seguem", async () => {
    // A primeira escrita passa pelo limite (e cai na validacao: corpo vazio).
    const first = await limited.asOwner.post("/api/admin/auth/recovery-codes", {});
    expect(first.status).toBe(422);

    for (const [method, template, permission] of authenticatedWrites) {
      const path = pathOf(template);
      const client = limited.asOwner;
      const res = method === "DELETE" ? await client.delete(path) : await client[method.toLowerCase()](path, {});
      const label = `${method} ${template}`;
      if (GRANTS[permission][0]) {
        expect(res.status, label).toBe(429);
        expect(res.body.error.code, label).toBe("TOO_MANY_REQUESTS");
      } else {
        expect(res.status, label).toBe(403); // so a permissao e anterior ao limite
      }
    }

    const reads = ["/api/admin/auth/me", "/api/admin/services", "/api/admin/appointments/pending-count"];
    for (const path of reads) expect((await limited.asOwner.get(path)).status, path).toBe(200);
    // O limite e por pessoa: a recepcao ainda tem a cota dela.
    expect((await limited.asReception.post("/api/admin/stock/items", { name: "Primeiro da recepcao", quantity: 1 })).status).toBe(201);
  });
});
