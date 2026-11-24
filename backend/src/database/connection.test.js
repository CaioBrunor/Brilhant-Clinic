import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildConnectionConfig } from "./connection.js";

const URL_ = "mysql://usuario:p%40ss@db.example:3307/banco";

describe("buildConnectionConfig", () => {
  it("decompoe a URL e nao usa TLS por padrao (desenvolvimento local)", () => {
    const config = buildConnectionConfig({ DATABASE_URL: URL_ });
    expect(config).toMatchObject({
      host: "db.example",
      port: 3307,
      user: "usuario",
      password: "p@ss",
      database: "banco",
      timezone: "Z",
    });
    expect(config.ssl).toBeUndefined();
  });

  it("DATABASE_SSL=true liga TLS com verificacao do certificado", () => {
    const config = buildConnectionConfig({ DATABASE_URL: URL_, DATABASE_SSL: "true" });
    expect(config.ssl).toEqual({ rejectUnauthorized: true });
  });

  it("DATABASE_SSL_CA_FILE repassa a CA lida do arquivo", () => {
    const dir = mkdtempSync(join(tmpdir(), "ca-"));
    const file = join(dir, "ca.pem");
    writeFileSync(file, "CA-FICTICIA");
    try {
      const config = buildConnectionConfig({
        DATABASE_URL: URL_,
        DATABASE_SSL: "true",
        DATABASE_SSL_CA_FILE: file,
      });
      expect(config.ssl).toEqual({ rejectUnauthorized: true, ca: "CA-FICTICIA" });
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it("rejeita DATABASE_SSL com valor invalido e CA sem TLS", () => {
    expect(() => buildConnectionConfig({ DATABASE_URL: URL_, DATABASE_SSL: "sim" })).toThrow(/DATABASE_SSL/);
    expect(() =>
      buildConnectionConfig({ DATABASE_URL: URL_, DATABASE_SSL_CA_FILE: "x.pem" }),
    ).toThrow(/DATABASE_SSL/);
  });

  it("exige DATABASE_URL", () => {
    expect(() => buildConnectionConfig({})).toThrow(/DATABASE_URL/);
  });
});
