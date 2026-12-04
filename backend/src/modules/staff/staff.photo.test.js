import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../database/prisma.js";
import { setupAgenda } from "../../../test/agenda.js";
import { makeJpeg, makeWebp, jpegExifSegment } from "../../../test/images.js";
import { ADMIN_ORIGIN, seedStaff } from "../../../test/staff.js";
import { PROFILE_IMAGE_MAX_BYTES } from "../../utils/profileImage.js";

const PHOTO = "/api/admin/auth/photo";
const photoOf = (id, query = "") => `/api/admin/staff-photos/${id}${query}`;
const WEBP = "image/webp";
const JPEG = "image/jpeg";
const STAFF = "/api/admin/staff";

describe("foto de perfil da equipe", () => {
  let ctx;
  const webp = makeWebp();
  const jpeg = makeJpeg();

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  // Envio binario cru, como o painel faz (o staffApi do teste so envia JSON).
  const upload = (cookie, body, type = WEBP, { origin = ADMIN_ORIGIN } = {}) => {
    let req = request(ctx.app).put(PHOTO);
    if (origin) req = req.set("Origin", origin);
    if (cookie) req = req.set("Cookie", cookie);
    if (type) req = req.set("Content-Type", type);
    return body === undefined ? req : req.send(body);
  };
  const fetchPhoto = (cookie, id, { query = "", headers = {} } = {}) => {
    const req = request(ctx.app).get(photoOf(id, query)).set(headers);
    return cookie ? req.set("Cookie", cookie) : req;
  };
  const stored = (staffId) => prisma.staffPhoto.findUnique({ where: { staffId } });
  const audits = () =>
    prisma.auditLog.findMany({ where: { action: { startsWith: "staff.photo_" } }, orderBy: { createdAt: "asc" } });

  const reception = () => ctx.staff.reception.id;
  const owner = () => ctx.staff.owner.id;

  describe("PUT /auth/photo", () => {
    it("guarda a foto WebP da propria pessoa e devolve a versao", async () => {
      const res = await upload(ctx.cookies.reception, webp);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ data: { photoVersion: expect.stringMatching(/^\d+$/) } });
      const row = await stored(reception());
      expect(row.mimeType).toBe(WEBP);
      expect(row.byteSize).toBe(webp.length);
      expect(Buffer.compare(Buffer.from(row.data), webp)).toBe(0);
      expect(String(row.updatedAt.getTime())).toBe(res.body.data.photoVersion);
    });

    it("aceita JPEG", async () => {
      const res = await upload(ctx.cookies.owner, jpeg, JPEG);

      expect(res.status).toBe(200);
      expect((await stored(owner())).mimeType).toBe(JPEG);
    });

    it("a troca fica numa linha so, com outro conteudo e outra versao (mesmo com o relogio parado)", async () => {
      const first = await upload(ctx.cookies.reception, webp);
      const second = await upload(ctx.cookies.reception, jpeg, JPEG);

      expect(second.status).toBe(200);
      expect(second.body.data.photoVersion).not.toBe(first.body.data.photoVersion);
      expect(await prisma.staffPhoto.count({ where: { staffId: reception() } })).toBe(1);
      const row = await stored(reception());
      expect(row.mimeType).toBe(JPEG);
      expect(row.byteSize).toBe(jpeg.length);
    });

    it("cada pessoa grava so a propria foto: o id nunca vem do pedido", async () => {
      await upload(ctx.cookies.reception, webp);

      expect(await stored(owner())).toBeNull();
      expect(await prisma.staffPhoto.count()).toBe(1);
    });

    it("sem sessao: 401, e nada e gravado", async () => {
      const res = await upload(null, webp);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
      expect(await prisma.staffPhoto.count()).toBe(0);
    });

    it.each([
      ["Origin de outro site", { origin: "https://evil.example" }],
      ["Origin do site do paciente", { origin: "http://localhost:5173" }],
      ["sem Origin", { origin: null }],
    ])("Origin errado e recusado (%s)", async (_name, options) => {
      const res = await upload(ctx.cookies.reception, webp, WEBP, options);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN_ORIGIN");
      expect(await prisma.staffPhoto.count()).toBe(0);
    });

    it("acima de 100 KB: 413 no formato padrao, sem pilha, e nada e gravado", async () => {
      const res = await upload(ctx.cookies.reception, Buffer.alloc(PROFILE_IMAGE_MAX_BYTES + 1, 1));

      expect(res.status).toBe(413);
      expect(res.body).toEqual({ error: { code: "PAYLOAD_TOO_LARGE", message: expect.any(String) } });
      expect(JSON.stringify(res.body)).not.toMatch(/stack|node_modules|\bat \w/);
      expect(await prisma.staffPhoto.count()).toBe(0);
    });

    it("com exatamente 100 KB o corpo passa do limite de tamanho (e cai na validacao da imagem)", async () => {
      const res = await upload(ctx.cookies.reception, Buffer.alloc(PROFILE_IMAGE_MAX_BYTES, 1));

      expect(res.status).toBe(422);
    });

    it.each([
      ["texto", "text/plain", Buffer.from("oi")],
      ["JSON", "application/json", Buffer.from('{"a":1}')],
      ["PNG", "image/png", Buffer.from("89504e470d0a1a0a", "hex")],
      ["binario generico", "application/octet-stream", webp],
      ["formulario", "application/x-www-form-urlencoded", Buffer.from("a=1")],
    ])("tipo errado (%s): 415, e nada e gravado", async (_name, type, body) => {
      const res = await upload(ctx.cookies.reception, body, type);

      expect(res.status).toBe(415);
      expect(res.body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
      expect(await prisma.staffPhoto.count()).toBe(0);
    });

    it("corpo sem Content-Type: 415", async () => {
      const res = await request(ctx.app)
        .put(PHOTO)
        .set("Origin", ADMIN_ORIGIN)
        .set("Cookie", ctx.cookies.reception)
        .set("Content-Type", "")
        .send(webp);

      expect(res.status).toBe(415);
    });

    it.each([
      ["lixo com o tipo certo", Buffer.from("isto nao e uma imagem"), WEBP],
      ["JPEG declarado como WebP", jpeg, WEBP],
      ["WebP declarado como JPEG", webp, JPEG],
      ["tamanho diferente de 256", makeWebp({ width: 300, height: 300 }), WEBP],
      ["JPEG de 512 x 512", makeJpeg({ width: 512, height: 512 }), JPEG],
      ["JPEG com Exif (local da camera)", makeJpeg({ before: [jpegExifSegment()] }), JPEG],
      ["WebP com flag de EXIF", makeWebp({ kind: "extended", flags: 0x08 }), WEBP],
      ["WebP animado", makeWebp({ kind: "extended", flags: 0x02 }), WEBP],
      ["JPEG truncado", jpeg.subarray(0, jpeg.length - 5), JPEG],
    ])("imagem invalida (%s): 422 INVALID_IMAGE, e nada e gravado", async (_name, body, type) => {
      const res = await upload(ctx.cookies.reception, body, type);

      expect(res.status).toBe(422);
      expect(res.body).toEqual({ error: { code: "INVALID_IMAGE", message: expect.any(String) } });
      expect(await prisma.staffPhoto.count()).toBe(0);
      expect(await audits()).toHaveLength(0);
    });

    it("corpo vazio com o tipo certo: 422", async () => {
      const res = await upload(ctx.cookies.reception, undefined);

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("INVALID_IMAGE");
    });

    it("uma foto recusada nao apaga a que ja existia", async () => {
      await upload(ctx.cookies.reception, webp);
      await upload(ctx.cookies.reception, Buffer.from("lixo"), WEBP);

      expect(Buffer.compare(Buffer.from((await stored(reception())).data), webp)).toBe(0);
    });

    it("conta desativada: 401 e nada e gravado", async () => {
      // So a linha da conta e marcada; a sessao ainda existe, e a conta e relida a cada pedido.
      await prisma.staffUser.update({ where: { id: reception() }, data: { disabledAt: new Date() } });

      const res = await upload(ctx.cookies.reception, webp);

      expect(res.status).toBe(401);
      expect(await prisma.staffPhoto.count()).toBe(0);
    });
  });

  // O filtro "corpo so JSON" do painel tem UMA excecao (PUT /auth/photo). Estes testes falham se ela
  // ficar larga (prefixo, qualquer PUT, outro metodo). Rodam sem sessao: o filtro vem antes dela.
  describe("a excecao do filtro de corpo JSON e so desta rota e deste metodo", () => {
    const send = (method, path, type = JPEG) =>
      request(ctx.app)[method](path).set("Origin", ADMIN_ORIGIN).set("Content-Type", type).send(jpeg);

    it.each([
      ["post", "/api/admin/auth/photo"],
      ["patch", "/api/admin/auth/photo"],
      ["put", "/api/admin/auth/password"],
      ["put", "/api/admin/auth/recovery-codes"],
      ["post", "/api/admin/auth/password"],
      ["put", "/api/admin/staff"],
      ["put", "/api/admin/auth/photo/outra"],
      ["put", "/api/admin/auth/photos"],
      ["put", "/api/admin/auth/photo/"],
    ])("%s %s com image/jpeg: 415 do filtro, antes de qualquer rota", async (method, path) => {
      const res = await send(method, path);

      expect(res.status).toBe(415);
      expect(res.body).toEqual({
        error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Envie o corpo como application/json." },
      });
    });

    it("a rota da foto, essa sim, passa do filtro (sem sessao ela responde 401, nao 415)", async () => {
      expect((await send("put", PHOTO)).status).toBe(401);
    });
  });

  describe("DELETE /auth/photo", () => {
    it("remove a foto e devolve versao nula", async () => {
      await upload(ctx.cookies.reception, webp);

      const res = await ctx.asReception.delete(PHOTO);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ data: { photoVersion: null } });
      expect(await stored(reception())).toBeNull();
    });

    it("e idempotente: sem foto tambem responde 200", async () => {
      const first = await ctx.asReception.delete(PHOTO);
      const second = await ctx.asReception.delete(PHOTO);

      expect(first.status).toBe(200);
      expect(second.body).toEqual({ data: { photoVersion: null } });
    });

    it("remove so a propria foto", async () => {
      await upload(ctx.cookies.owner, webp);
      await upload(ctx.cookies.reception, webp);

      await ctx.asReception.delete(PHOTO);

      expect(await stored(owner())).not.toBeNull();
    });

    it("sem sessao: 401", async () => {
      expect((await ctx.anonymous.delete(PHOTO)).status).toBe(401);
    });

    it("Origin errado e recusado, e a foto continua", async () => {
      await upload(ctx.cookies.reception, webp);

      const res = await request(ctx.app)
        .delete(PHOTO)
        .set("Origin", "https://evil.example")
        .set("Cookie", ctx.cookies.reception);

      expect(res.status).toBe(403);
      expect(await stored(reception())).not.toBeNull();
    });
  });

  describe("GET /auth/me e a versao", () => {
    it("traz photoVersion nulo sem foto, a versao depois do envio e uma nova a cada troca", async () => {
      expect((await ctx.asReception.get("/api/admin/auth/me")).body.data.staff.photoVersion).toBeNull();

      const first = (await upload(ctx.cookies.reception, webp)).body.data.photoVersion;
      expect((await ctx.asReception.get("/api/admin/auth/me")).body.data.staff.photoVersion).toBe(first);

      const second = (await upload(ctx.cookies.reception, jpeg, JPEG)).body.data.photoVersion;
      expect(second).not.toBe(first);
      expect((await ctx.asReception.get("/api/admin/auth/me")).body.data.staff.photoVersion).toBe(second);

      await ctx.asReception.delete(PHOTO);
      expect((await ctx.asReception.get("/api/admin/auth/me")).body.data.staff.photoVersion).toBeNull();
    });

    it("a resposta nunca leva o conteudo da foto", async () => {
      await upload(ctx.cookies.reception, webp);

      const res = await ctx.asReception.get("/api/admin/auth/me");

      expect(Object.keys(res.body.data.staff)).not.toContain("data");
      expect(JSON.stringify(res.body)).not.toContain(webp.toString("base64").slice(0, 12));
    });
  });

  describe("GET /staff-photos/:staffId", () => {
    it("a propria pessoa recebe o binario com os cabecalhos de seguranca", async () => {
      await upload(ctx.cookies.reception, webp);

      const res = await fetchPhoto(ctx.cookies.reception, reception()).buffer(true).parse(binary);

      expect(res.status).toBe(200);
      expect(Buffer.compare(res.body, webp)).toBe(0);
      expect(res.headers["content-type"]).toBe(WEBP);
      expect(res.headers["content-length"]).toBe(String(webp.length));
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(res.headers["content-security-policy"]).toBe("default-src 'none'; frame-ancestors 'none'; sandbox");
      expect(res.headers["cross-origin-resource-policy"]).toBe("same-origin");
      expect(res.headers["content-disposition"]).toBe("inline");
    });

    it("devolve o tipo guardado (JPEG)", async () => {
      await upload(ctx.cookies.owner, jpeg, JPEG);

      const res = await fetchPhoto(ctx.cookies.owner, owner());

      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toBe(JPEG);
    });

    it("com a versao certa em ?v=: cache privado e imutavel", async () => {
      const { photoVersion } = (await upload(ctx.cookies.reception, webp)).body.data;

      const res = await fetchPhoto(ctx.cookies.reception, reception(), { query: `?v=${photoVersion}` });

      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("private, max-age=31536000, immutable");
    });

    it("sem versao ou com versao velha: private, no-cache, com ETag; nunca public", async () => {
      const { photoVersion } = (await upload(ctx.cookies.reception, webp)).body.data;

      for (const query of ["", "?v=1", "?v=", `?v=${photoVersion}x`, `?v[]=${photoVersion}`]) {
        const res = await fetchPhoto(ctx.cookies.reception, reception(), { query });
        expect(res.status, query).toBe(200);
        expect(res.headers["cache-control"], query).toBe("private, no-cache");
        expect(res.headers["cache-control"], query).not.toMatch(/public/);
        expect(res.headers.etag, query).toBeTruthy();
      }
    });

    it("a versao muda depois da troca: a versao antiga deixa de ser imutavel", async () => {
      const first = (await upload(ctx.cookies.reception, webp)).body.data.photoVersion;
      const second = (await upload(ctx.cookies.reception, jpeg, JPEG)).body.data.photoVersion;

      const old = await fetchPhoto(ctx.cookies.reception, reception(), { query: `?v=${first}` });
      const current = await fetchPhoto(ctx.cookies.reception, reception(), { query: `?v=${second}` });

      expect(old.headers["cache-control"]).toBe("private, no-cache");
      expect(current.headers["cache-control"]).toBe("private, max-age=31536000, immutable");
    });

    it("If-None-Match com o ETag atual: 304, sem corpo", async () => {
      await upload(ctx.cookies.reception, webp);
      const first = await fetchPhoto(ctx.cookies.reception, reception());

      const again = await fetchPhoto(ctx.cookies.reception, reception(), {
        headers: { "If-None-Match": first.headers.etag },
      });

      expect(again.status).toBe(304);
      expect(again.text ?? "").toBe("");
      expect(again.headers["cache-control"]).toBe("private, no-cache");
    });

    it("o ETag muda quando a foto e trocada: o ETag antigo recebe 200", async () => {
      await upload(ctx.cookies.reception, webp);
      const first = await fetchPhoto(ctx.cookies.reception, reception());
      await upload(ctx.cookies.reception, jpeg, JPEG);

      const again = await fetchPhoto(ctx.cookies.reception, reception(), {
        headers: { "If-None-Match": first.headers.etag },
      });

      expect(again.status).toBe(200);
      expect(again.headers.etag).not.toBe(first.headers.etag);
    });

    it("a proprietaria ve a foto de qualquer pessoa da equipe", async () => {
      await upload(ctx.cookies.reception, webp);

      const res = await fetchPhoto(ctx.cookies.owner, reception());

      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("private, no-cache");
    });

    it("a recepcao pedindo a foto da proprietaria ou de outra pessoa: 404, igual a quem nao existe", async () => {
      await upload(ctx.cookies.owner, webp);
      await upload(ctx.cookies.otherReception, webp);

      const ofOwner = await fetchPhoto(ctx.cookies.reception, owner());
      const ofOther = await fetchPhoto(ctx.cookies.reception, ctx.staff.otherReception.id);
      const ofNobody = await fetchPhoto(ctx.cookies.reception, "3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b");

      for (const res of [ofOwner, ofOther, ofNobody]) {
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe("NOT_FOUND");
      }
      expect(ofOwner.body).toEqual(ofNobody.body);
      expect(ofOwner.headers["content-type"]).toBe(ofNobody.headers["content-type"]);
    });

    it("sem foto: 404, mesmo para a propria pessoa e para a proprietaria", async () => {
      expect((await fetchPhoto(ctx.cookies.reception, reception())).status).toBe(404);
      expect((await fetchPhoto(ctx.cookies.owner, reception())).status).toBe(404);
    });

    it.each(["nao-e-uuid", "123", "00000000-0000-0000-0000-00000000000g", "%27%20OR%201=1"])(
      "id mal formado (%s): 404",
      async (id) => {
        expect((await fetchPhoto(ctx.cookies.owner, id)).status).toBe(404);
        expect((await fetchPhoto(ctx.cookies.reception, id)).status).toBe(404);
      },
    );

    it("sem sessao: 401, e o erro nao leva cabecalho de cache publico", async () => {
      await upload(ctx.cookies.reception, webp);

      const res = await fetchPhoto(null, reception());

      expect(res.status).toBe(401);
      expect(res.headers["cache-control"]).toBe("no-store");
    });

    it("erros ficam com no-store (so o sucesso troca o cache)", async () => {
      const res = await fetchPhoto(ctx.cookies.reception, owner());

      expect(res.status).toBe(404);
      expect(res.headers["cache-control"]).toBe("no-store");
    });

    it("a conta desativada perde o acesso a propria foto (sessao encerrada)", async () => {
      await upload(ctx.cookies.reception, webp);
      await ctx.asOwner.post(`${STAFF}/${reception()}/disable`, { reauthCode: nextCode() });

      expect((await fetchPhoto(ctx.cookies.reception, reception())).status).toBe(401);
    });
  });

  // Cada chamada usa um passo novo do app da proprietaria (a reautenticacao nao repete o passo).
  function nextCode() {
    ctx.clock.advance(30_000);
    return ctx.staff.owner.codeAt(ctx.clock());
  }

  describe("lista da Equipe", () => {
    it("cada pessoa traz photoVersion (a versao ou nulo), sem o conteudo", async () => {
      const { photoVersion } = (await upload(ctx.cookies.reception, webp)).body.data;
      const pending = await seedStaff({ name: "Pendente", email: "pendente@example.com", setup: false });

      const res = await ctx.asOwner.get(STAFF);

      expect(res.status).toBe(200);
      const byId = Object.fromEntries(res.body.data.staff.map((person) => [person.id, person]));
      expect(byId[reception()].photoVersion).toBe(photoVersion);
      expect(byId[owner()].photoVersion).toBeNull();
      expect(byId[ctx.staff.otherReception.id].photoVersion).toBeNull();
      expect(byId[pending.id].photoVersion).toBeNull();
      for (const person of res.body.data.staff) expect(Object.keys(person)).not.toContain("data");
      expect(JSON.stringify(res.body)).not.toContain(webp.toString("base64").slice(0, 12));
    });

    it("le as fotos numa consulta so (sem N+1) e sem a coluna data", async () => {
      await upload(ctx.cookies.reception, webp);
      await upload(ctx.cookies.owner, jpeg, JPEG);
      const spy = vi.spyOn(prisma.staffPhoto, "findMany");

      try {
        const res = await ctx.asOwner.get(STAFF);
        expect(res.status).toBe(200);
        expect(spy).toHaveBeenCalledTimes(1);
        const [query] = spy.mock.calls[0];
        expect(query.select).toEqual({ staffId: true, updatedAt: true });
        expect(query.where.staffId.in).toHaveLength(3);
      } finally {
        spy.mockRestore();
      }
    });

    it("a recepcao continua sem acesso a lista (403)", async () => {
      expect((await ctx.asReception.get(STAFF)).status).toBe(403);
    });
  });

  describe("desativar e redefinir o acesso", () => {
    it("desativar a conta apaga a foto na mesma acao", async () => {
      await upload(ctx.cookies.reception, webp);
      await upload(ctx.cookies.owner, webp);

      const res = await ctx.asOwner.post(`${STAFF}/${reception()}/disable`, { reauthCode: nextCode() });

      expect(res.status).toBe(200);
      expect(res.body.data.staff.photoVersion).toBeNull();
      expect(await stored(reception())).toBeNull();
      expect(await stored(owner())).not.toBeNull();
    });

    it("desativar uma conta sem foto continua funcionando", async () => {
      const res = await ctx.asOwner.post(`${STAFF}/${reception()}/disable`, { reauthCode: nextCode() });

      expect(res.status).toBe(200);
    });

    it("se a reautenticacao falha, a conta nao e desativada e a foto fica", async () => {
      await upload(ctx.cookies.reception, webp);

      const res = await ctx.asOwner.post(`${STAFF}/${reception()}/disable`, { reauthCode: "000000" });

      expect(res.status).toBe(401);
      expect(await stored(reception())).not.toBeNull();
    });

    it("redefinir o acesso NAO apaga a foto, e a resposta traz a versao", async () => {
      const { photoVersion } = (await upload(ctx.cookies.reception, webp)).body.data;

      const res = await ctx.asOwner.post(`${STAFF}/${reception()}/reset-access`, { reauthCode: nextCode() });

      expect(res.status).toBe(200);
      expect(res.body.data.staff.photoVersion).toBe(photoVersion);
      expect(await stored(reception())).not.toBeNull();
    });

    it("convidar traz photoVersion nulo", async () => {
      const res = await ctx.asOwner.post(STAFF, {
        name: "Nova Pessoa",
        email: "nova@example.com",
        reauthCode: nextCode(),
      });

      expect(res.status).toBe(201);
      expect(res.body.data.staff.photoVersion).toBeNull();
    });
  });

  describe("auditoria", () => {
    it("o envio grava staff.photo_updated, com a pessoa como autora e so o tipo e o tamanho", async () => {
      await upload(ctx.cookies.reception, webp);

      const [row, ...rest] = await audits();
      expect(rest).toHaveLength(0);
      expect(row).toMatchObject({
        action: "staff.photo_updated",
        entityType: "staff_user",
        entityId: reception(),
        actorStaffId: reception(),
        ip: null,
      });
      expect(JSON.parse(row.details)).toEqual({ mimeType: WEBP, byteSize: webp.length });
      expect(JSON.stringify(row)).not.toContain(webp.toString("base64").slice(0, 12));
    });

    it("cada troca grava uma linha", async () => {
      await upload(ctx.cookies.reception, webp);
      ctx.clock.advance(1000); // o relogio do teste e parado: separa as linhas para a ordem ser certa
      await upload(ctx.cookies.reception, jpeg, JPEG);

      const rows = await audits();
      expect(rows.map((row) => JSON.parse(row.details).mimeType)).toEqual([WEBP, JPEG]);
    });

    it("remover grava staff.photo_removed so quando havia foto", async () => {
      await ctx.asReception.delete(PHOTO);
      expect(await audits()).toHaveLength(0);

      await upload(ctx.cookies.reception, webp);
      ctx.clock.advance(1000);
      await ctx.asReception.delete(PHOTO);
      await ctx.asReception.delete(PHOTO);

      const rows = await audits();
      expect(rows.map((row) => row.action)).toEqual(["staff.photo_updated", "staff.photo_removed"]);
      expect(rows[1]).toMatchObject({ actorStaffId: reception(), entityId: reception(), details: null });
    });

    it("pedido recusado (401, 403, 413, 415, 422) nao grava auditoria", async () => {
      await upload(null, webp);
      await upload(ctx.cookies.reception, webp, WEBP, { origin: "https://evil.example" });
      await upload(ctx.cookies.reception, Buffer.alloc(PROFILE_IMAGE_MAX_BYTES + 1, 1));
      await upload(ctx.cookies.reception, webp, "text/plain");
      await upload(ctx.cookies.reception, Buffer.from("lixo"));

      expect(await audits()).toHaveLength(0);
    });

    it("a leitura da auditoria pela proprietaria mostra os eventos sem conteudo", async () => {
      await upload(ctx.cookies.reception, webp);

      const day = (offset) => new Date(ctx.clock().getTime() + offset * 86_400_000).toISOString().slice(0, 10);
      const from = day(-1);
      const to = day(1);
      const res = await ctx.asOwner.get(`/api/admin/audit?from=${from}&to=${to}`);

      expect(res.status).toBe(200);
      const event = res.body.data.events.find((item) => item.action === "staff.photo_updated");
      expect(event.details).toEqual({ mimeType: WEBP, byteSize: webp.length });
    });
  });
});

// Le a resposta como Buffer (o supertest so faz isso sozinho para tipos conhecidos).
function binary(res, callback) {
  const chunks = [];
  res.on("data", (chunk) => chunks.push(chunk));
  res.on("end", () => callback(null, Buffer.concat(chunks)));
}
