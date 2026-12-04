import { describe, expect, it } from "vitest";
import { createVerifyOrigin, verifyOrigin } from "./verifyOrigin.js";

// Executa o middleware com uma requisicao falsa e devolve o erro passado a next (ou undefined).
function run(middleware, { method = "POST", headers = {} } = {}) {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  const req = { method, get: (name) => lower[name.toLowerCase()] };
  let result;
  middleware(req, {}, (error) => {
    result = error;
  });
  return result;
}

const ADMIN = "https://painel.example";
const strict = createVerifyOrigin({
  allowedOrigin: ADMIN,
  allowMissingOrigin: false,
  rejectCrossSiteFetch: true,
});
const lenient = createVerifyOrigin({ allowedOrigin: "https://site.example", allowMissingOrigin: true });

describe("createVerifyOrigin: painel (estrito)", () => {
  it("aceita o Origin do painel", () => {
    expect(run(strict, { headers: { Origin: ADMIN } })).toBeUndefined();
    expect(run(strict, { headers: { Origin: ADMIN, "Sec-Fetch-Site": "same-origin" } })).toBeUndefined();
  });

  it("403 sem Origin, mesmo com Sec-Fetch-Site same-origin ou none", () => {
    for (const site of [undefined, "same-origin", "none"]) {
      const error = run(strict, { headers: site ? { "Sec-Fetch-Site": site } : {} });
      expect(error?.status).toBe(403);
      expect(error?.code).toBe("FORBIDDEN_ORIGIN");
    }
  });

  it("403 com Origin: null e com Origin de outro site (inclusive o do site)", () => {
    expect(run(strict, { headers: { Origin: "null" } })?.status).toBe(403);
    expect(run(strict, { headers: { Origin: "http://localhost:5173" } })?.status).toBe(403);
    expect(run(strict, { headers: { Origin: `${ADMIN}.evil.example` } })?.status).toBe(403);
  });

  it("403 se Sec-Fetch-Site vier e nao for same-origin, mesmo com o Origin certo", () => {
    for (const site of ["cross-site", "same-site", "none"]) {
      expect(run(strict, { headers: { Origin: ADMIN, "Sec-Fetch-Site": site } })?.status).toBe(403);
    }
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"])("vale para %s", (method) => {
    expect(run(strict, { method })?.status).toBe(403);
  });

  it.each(["GET", "HEAD", "OPTIONS"])("nao exige nada em %s", (method) => {
    expect(run(strict, { method })).toBeUndefined();
  });
});

describe("createVerifyOrigin: site (comportamento da fase 2)", () => {
  it("sem Origin, passa so com same-origin ou none", () => {
    expect(run(lenient, { headers: { "Sec-Fetch-Site": "same-origin" } })).toBeUndefined();
    expect(run(lenient, { headers: { "Sec-Fetch-Site": "none" } })).toBeUndefined();
    expect(run(lenient, { headers: {} })?.status).toBe(403);
    expect(run(lenient, { headers: { "Sec-Fetch-Site": "cross-site" } })?.status).toBe(403);
  });

  it("com Origin, so o do site; o do painel e recusado", () => {
    expect(run(lenient, { headers: { Origin: "https://site.example" } })).toBeUndefined();
    expect(run(lenient, { headers: { Origin: ADMIN } })?.status).toBe(403);
  });

  it("o verifyOrigin padrao usa APP_ORIGIN", () => {
    expect(run(verifyOrigin, { headers: { Origin: "http://localhost:5173" } })).toBeUndefined();
    expect(run(verifyOrigin, { headers: { Origin: "http://localhost:5174" } })?.status).toBe(403);
  });
});
