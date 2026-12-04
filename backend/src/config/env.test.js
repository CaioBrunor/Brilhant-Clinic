import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.js";

const KEY = Buffer.alloc(32, 7).toString("base64url");
const ADMIN_KEY = Buffer.alloc(32, 9).toString("base64url");
const dev = { NODE_ENV: "development", AUTH_HMAC_KEY: KEY, ADMIN_TOTP_KEY: ADMIN_KEY };
const prod = {
  NODE_ENV: "production",
  AUTH_HMAC_KEY: KEY,
  ADMIN_TOTP_KEY: ADMIN_KEY,
  BCRYPT_COST: "12",
  APP_ORIGIN: "https://clinica.example",
  ADMIN_ORIGIN: "https://painel.clinica.example",
  TRUST_PROXY_HOPS: "1",
};

describe("parseEnv", () => {
  it("aplica os padroes", () => {
    const env = parseEnv(dev);
    expect(env).toMatchObject({
      NODE_ENV: "development",
      PORT: 3000,
      APP_ORIGIN: "http://localhost:5173",
      BCRYPT_COST: 12,
    });
    expect(env.TRUST_PROXY_HOPS).toBeUndefined();
  });

  it("exige NODE_ENV explicito, sem valor padrao", () => {
    expect(() => parseEnv({ AUTH_HMAC_KEY: KEY, ADMIN_TOTP_KEY: ADMIN_KEY })).toThrow(/NODE_ENV/);
  });

  it("exige AUTH_HMAC_KEY", () => {
    expect(() => parseEnv({ NODE_ENV: "development", ADMIN_TOTP_KEY: ADMIN_KEY })).toThrow(
      /AUTH_HMAC_KEY/,
    );
  });

  it("rejeita chave com menos de 32 bytes, sem imprimir o valor", () => {
    const shortKey = Buffer.alloc(31, 9).toString("base64url");
    let message = "";
    try {
      parseEnv({ ...dev, AUTH_HMAC_KEY: shortKey });
    } catch (error) {
      message = error.message;
    }
    expect(message).toMatch(/AUTH_HMAC_KEY/);
    expect(message).not.toContain(shortKey);
  });

  it("rejeita o placeholder do .env.example", () => {
    expect(() =>
      parseEnv({ ...dev, AUTH_HMAC_KEY: "gere-com-o-comando-acima-e-cole-aqui" }),
    ).toThrow(/AUTH_HMAC_KEY/);
  });

  it("aceita BCRYPT_COST a partir de 4 e rejeita menos", () => {
    expect(parseEnv({ ...dev, BCRYPT_COST: "4" }).BCRYPT_COST).toBe(4);
    expect(() => parseEnv({ ...dev, BCRYPT_COST: "3" })).toThrow(/BCRYPT_COST/);
  });

  it("valida PORT, NODE_ENV e normaliza APP_ORIGIN", () => {
    expect(() => parseEnv({ ...dev, PORT: "0" })).toThrow(/PORT/);
    expect(() => parseEnv({ ...dev, NODE_ENV: "staging" })).toThrow(/NODE_ENV/);
    expect(parseEnv({ ...dev, APP_ORIGIN: "https://clinica.example/pagina" }).APP_ORIGIN).toBe(
      "https://clinica.example",
    );
  });

  describe("em producao", () => {
    it("aceita a configuracao completa", () => {
      expect(parseEnv(prod)).toMatchObject({
        NODE_ENV: "production",
        BCRYPT_COST: 12,
        APP_ORIGIN: "https://clinica.example",
        TRUST_PROXY_HOPS: 1,
      });
    });

    it("exige BCRYPT_COST >= 12 (inclusive quando omitido? o padrao ja e 12)", () => {
      expect(() => parseEnv({ ...prod, BCRYPT_COST: "11" })).toThrow(/BCRYPT_COST/);
      const { BCRYPT_COST: _omitted, ...withoutCost } = prod;
      expect(parseEnv(withoutCost).BCRYPT_COST).toBe(12);
    });

    it("exige APP_ORIGIN explicito", () => {
      const { APP_ORIGIN: _omitted, ...withoutOrigin } = prod;
      expect(() => parseEnv(withoutOrigin)).toThrow(/APP_ORIGIN/);
    });

    it("exige APP_ORIGIN com https", () => {
      expect(() => parseEnv({ ...prod, APP_ORIGIN: "http://clinica.example" })).toThrow(/APP_ORIGIN/);
    });

    it("exige TRUST_PROXY_HOPS definido e aceita 0 como 'sem proxy'", () => {
      const { TRUST_PROXY_HOPS: _omitted, ...withoutHops } = prod;
      expect(() => parseEnv(withoutHops)).toThrow(/TRUST_PROXY_HOPS/);
      expect(parseEnv({ ...prod, TRUST_PROXY_HOPS: "0" }).TRUST_PROXY_HOPS).toBe(0);
    });
  });

  it("fora de producao, TRUST_PROXY_HOPS=0 tambem e valido", () => {
    expect(parseEnv({ ...dev, TRUST_PROXY_HOPS: "0" }).TRUST_PROXY_HOPS).toBe(0);
  });

  describe("e-mail (SMTP)", () => {
    const smtp = {
      SMTP_HOST: "smtp.example.test",
      SMTP_USER: "usuario-smtp",
      SMTP_PASS: "senha-smtp-secreta",
      MAIL_FROM: "Brilhant Clinic <no-reply@example.test>",
    };

    function errorMessage(source) {
      try {
        parseEnv(source);
      } catch (error) {
        return error.message;
      }
      return "";
    }

    it("sem nenhuma variavel de e-mail, a recuperacao fica desligada (SMTP_HOST ausente)", () => {
      const env = parseEnv(dev);
      expect(env.SMTP_HOST).toBeUndefined();
      expect(env.SMTP_USER).toBeUndefined();
      expect(env.SMTP_PASS).toBeUndefined();
      expect(env.MAIL_FROM).toBeUndefined();
    });

    it("tambem em producao, sem nenhuma variavel de e-mail e valido (recuperacao desligada)", () => {
      expect(parseEnv(prod).SMTP_HOST).toBeUndefined();
    });

    it("aplica os padroes: porta 587 e STARTTLS (secure falso)", () => {
      expect(parseEnv({ ...dev, ...smtp })).toMatchObject({
        SMTP_HOST: "smtp.example.test",
        SMTP_PORT: 587,
        SMTP_SECURE: false,
        SMTP_USER: "usuario-smtp",
        SMTP_PASS: "senha-smtp-secreta",
        MAIL_FROM: "Brilhant Clinic <no-reply@example.test>",
      });
    });

    it("SMTP_SECURE padrao e verdadeiro so na porta 465, e pode ser definido", () => {
      expect(parseEnv({ ...dev, ...smtp, SMTP_PORT: "465" })).toMatchObject({ SMTP_PORT: 465, SMTP_SECURE: true });
      expect(parseEnv({ ...dev, ...smtp, SMTP_PORT: "2525" }).SMTP_SECURE).toBe(false);
      expect(parseEnv({ ...dev, ...smtp, SMTP_PORT: "465", SMTP_SECURE: "false" }).SMTP_SECURE).toBe(false);
      expect(parseEnv({ ...dev, ...smtp, SMTP_SECURE: "true" }).SMTP_SECURE).toBe(true);
    });

    it("aceita a configuracao completa em producao", () => {
      expect(parseEnv({ ...prod, ...smtp }).SMTP_HOST).toBe("smtp.example.test");
    });

    it.each(["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"])(
      "tudo ou nada: com as outras definidas, falta %s",
      (missing) => {
        const { [missing]: _omitted, ...incomplete } = smtp;
        expect(() => parseEnv({ ...dev, ...incomplete })).toThrow(new RegExp(missing));
      },
    );

    it("so SMTP_PORT ou so SMTP_SECURE definidos tambem exigem o resto", () => {
      expect(() => parseEnv({ ...dev, SMTP_PORT: "587" })).toThrow(/SMTP_HOST/);
      expect(() => parseEnv({ ...dev, SMTP_SECURE: "true" })).toThrow(/SMTP_HOST/);
    });

    it("variavel vazia (ex.: 'SMTP_HOST=') conta como nao definida", () => {
      const blank = { SMTP_HOST: "", SMTP_PORT: "", SMTP_SECURE: "", SMTP_USER: "", SMTP_PASS: "", MAIL_FROM: "" };
      const env = parseEnv({ ...dev, ...blank });
      expect(env.SMTP_HOST).toBeUndefined();
      expect(env.SMTP_PORT).toBe(587);
      expect(() => parseEnv({ ...dev, ...smtp, SMTP_PORT: "" })).not.toThrow();
    });

    it("valida porta e SMTP_SECURE", () => {
      expect(() => parseEnv({ ...dev, ...smtp, SMTP_PORT: "0" })).toThrow(/SMTP_PORT/);
      expect(() => parseEnv({ ...dev, ...smtp, SMTP_PORT: "70000" })).toThrow(/SMTP_PORT/);
      expect(() => parseEnv({ ...dev, ...smtp, SMTP_PORT: "abc" })).toThrow(/SMTP_PORT/);
      expect(() => parseEnv({ ...dev, ...smtp, SMTP_SECURE: "sim" })).toThrow(/SMTP_SECURE/);
    });

    it.each([["sem arroba"], ["Brilhant <a@b.c>\r\nBcc: outro@example.test"], ["a@b.c\nBcc: x@y.z"]])(
      "MAIL_FROM invalido (%j) e rejeitado, sem imprimir o valor",
      (value) => {
        const message = errorMessage({ ...dev, ...smtp, MAIL_FROM: value });
        expect(message).toMatch(/MAIL_FROM/);
        expect(message).not.toContain("sem arroba");
        expect(message).not.toContain("Bcc");
      },
    );

    it("nunca imprime usuario, senha nem host nas mensagens de erro", () => {
      const message = errorMessage({ ...dev, ...smtp, SMTP_PORT: "abc", SMTP_SECURE: "talvez" });

      expect(message).toMatch(/SMTP_PORT/);
      expect(message).not.toContain("senha-smtp-secreta");
      expect(message).not.toContain("usuario-smtp");
      expect(message).not.toContain("smtp.example.test");
    });
  });
  describe("painel administrativo (ADMIN_ORIGIN e ADMIN_TOTP_KEY)", () => {
    function errorMessage(source) {
      try {
        parseEnv(source);
      } catch (error) {
        return error.message;
      }
      return "";
    }

    it("fora de producao, ADMIN_ORIGIN tem padrao http://localhost:5174 e a origem e normalizada", () => {
      expect(parseEnv(dev).ADMIN_ORIGIN).toBe("http://localhost:5174");
      expect(parseEnv({ ...dev, ADMIN_ORIGIN: "https://painel.exemplo.dev/entrar" }).ADMIN_ORIGIN).toBe(
        "https://painel.exemplo.dev",
      );
    });

    it("ADMIN_ORIGIN igual a APP_ORIGIN e recusado em todos os ambientes", () => {
      expect(() => parseEnv({ ...dev, ADMIN_ORIGIN: "http://localhost:5173" })).toThrow(/ADMIN_ORIGIN/);
      expect(() => parseEnv({ ...dev, APP_ORIGIN: "http://localhost:5174" })).toThrow(/ADMIN_ORIGIN/);
      expect(() =>
        parseEnv({ ...dev, APP_ORIGIN: "https://x.example/a", ADMIN_ORIGIN: "https://x.example/b" }),
      ).toThrow(/ADMIN_ORIGIN/);
      expect(() => parseEnv({ ...prod, ADMIN_ORIGIN: "https://clinica.example" })).toThrow(/ADMIN_ORIGIN/);
      expect(() => parseEnv({ ...prod, ADMIN_ORIGIN: "https://clinica.example/painel" })).toThrow(
        /ADMIN_ORIGIN/,
      );
    });

    it("em producao, ADMIN_ORIGIN e obrigatoria e precisa usar https://", () => {
      const { ADMIN_ORIGIN: _omitted, ...withoutOrigin } = prod;
      expect(() => parseEnv(withoutOrigin)).toThrow(/ADMIN_ORIGIN/);
      expect(() => parseEnv({ ...prod, ADMIN_ORIGIN: "http://painel.clinica.example" })).toThrow(
        /ADMIN_ORIGIN/,
      );
      expect(parseEnv(prod).ADMIN_ORIGIN).toBe("https://painel.clinica.example");
    });

    it("ADMIN_TOTP_KEY e obrigatoria em todos os ambientes", () => {
      const { ADMIN_TOTP_KEY: _dev, ...devWithout } = dev;
      const { ADMIN_TOTP_KEY: _prod, ...prodWithout } = prod;
      expect(() => parseEnv(devWithout)).toThrow(/ADMIN_TOTP_KEY/);
      expect(() => parseEnv(prodWithout)).toThrow(/ADMIN_TOTP_KEY/);
    });

    it.each([
      ["31 bytes", Buffer.alloc(31, 9).toString("base64url")],
      ["33 bytes", Buffer.alloc(33, 9).toString("base64url")],
      ["com preenchimento", `${ADMIN_KEY}=`],
      ["base64 comum (com + ou /)", `${ADMIN_KEY.slice(0, 42)}+`],
      ["texto qualquer", "troque-esta-chave"],
    ])("recusa ADMIN_TOTP_KEY com formato errado (%s), sem imprimir o valor", (_label, value) => {
      const message = errorMessage({ ...dev, ADMIN_TOTP_KEY: value });
      expect(message).toMatch(/ADMIN_TOTP_KEY/);
      expect(message).not.toContain(value);
    });

    it("recusa ADMIN_TOTP_KEY igual a AUTH_HMAC_KEY", () => {
      const message = errorMessage({ ...dev, ADMIN_TOTP_KEY: KEY });
      expect(message).toMatch(/ADMIN_TOTP_KEY/);
      expect(message).not.toContain(KEY);
    });

    it("recusa o placeholder do .env.example", () => {
      const example = readFileSync(new URL("../../.env.example", import.meta.url), "utf8");
      const placeholder = example.match(/^ADMIN_TOTP_KEY="([^"]+)"/m)?.[1];
      expect(placeholder).toBeTruthy();
      expect(() => parseEnv({ ...dev, ADMIN_TOTP_KEY: placeholder })).toThrow(/ADMIN_TOTP_KEY/);
    });

    it("aceita 32 bytes em base64url diferentes da AUTH_HMAC_KEY", () => {
      expect(parseEnv(dev).ADMIN_TOTP_KEY).toBe(ADMIN_KEY);
    });
  });
});
