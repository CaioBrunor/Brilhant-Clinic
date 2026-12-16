import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { TEST_ANAMNESIS_KEY } from "../../config/anamnesisKeys.js";
import { env } from "../../config/env.js";
import { AnamnesisKeyError, createKeyring, keyringFromEnv, recordAad } from "./anamnesis.keyring.js";

const aad = recordAad({ id: "r1", appointmentId: "a1", templateId: "t1", version: 1 });
const k1 = randomBytes(32);
const k2 = randomBytes(32);

describe("chaveiro da anamnese", () => {
  it("cifra com a chave atual, prefixa o kid e decifra de volta", () => {
    const ring = createKeyring({ currentKid: "k1", keys: new Map([["k1", k1]]) });
    const box = ring.encrypt("conteudo", aad);

    expect(box.startsWith("k1.v1.")).toBe(true);
    expect(box.split(".")).toHaveLength(5);
    expect(ring.kidOf(box)).toBe("k1");
    expect(ring.decrypt(box, aad)).toBe("conteudo");
    expect(box).not.toContain("conteudo");
  });

  it("o AAD precisa ser o mesmo: outra ficha, consulta, modelo ou versao nao decifra", () => {
    const ring = createKeyring({ currentKid: "k1", keys: new Map([["k1", k1]]) });
    const box = ring.encrypt("conteudo", aad);

    for (const other of [
      { id: "r2", appointmentId: "a1", templateId: "t1", version: 1 },
      { id: "r1", appointmentId: "a2", templateId: "t1", version: 1 },
      { id: "r1", appointmentId: "a1", templateId: "t2", version: 1 },
      { id: "r1", appointmentId: "a1", templateId: "t1", version: 2 },
    ]) {
      expect(() => ring.decrypt(box, recordAad(other))).toThrow();
    }
  });

  it("chave errada ou conteudo adulterado nao decifra", () => {
    const ring = createKeyring({ currentKid: "k1", keys: new Map([["k1", k1]]) });
    const wrong = createKeyring({ currentKid: "k1", keys: new Map([["k1", k2]]) });
    const box = ring.encrypt("conteudo", aad);

    expect(() => wrong.decrypt(box, aad)).toThrow();
    const parts = box.split(".");
    parts[3] = Buffer.from("adulterado").toString("base64url");
    expect(() => ring.decrypt(parts.join("."), aad)).toThrow();
    expect(() => ring.decrypt("lixo", aad)).toThrow(AnamnesisKeyError);
    expect(() => ring.decrypt(undefined, aad)).toThrow(AnamnesisKeyError);
  });

  it("le uma ficha de chave anterior pelo kid e grava sempre com a atual", () => {
    const old = createKeyring({ currentKid: "k1", keys: new Map([["k1", k1]]) });
    const box = old.encrypt("antigo", aad);

    const ring = createKeyring({ currentKid: "k2", keys: new Map([["k2", k2], ["k1", k1]]) });
    expect(ring.decrypt(box, aad)).toBe("antigo");
    expect(ring.encrypt("novo", aad).startsWith("k2.")).toBe(true);
  });

  it("kid desconhecido e erro de chave", () => {
    const old = createKeyring({ currentKid: "k1", keys: new Map([["k1", k1]]) });
    const box = old.encrypt("x", aad);
    const ring = createKeyring({ currentKid: "k2", keys: new Map([["k2", k2]]) });

    expect(() => ring.decrypt(box, aad)).toThrow(AnamnesisKeyError);
    expect(() => ring.decrypt(box.replace(/^k1/, "constructor"), aad)).toThrow(AnamnesisKeyError);
  });

  it("o chaveiro do ambiente de teste usa a chave fixa de test/setup.js", () => {
    expect(env.ANAMNESIS_KEY).toBe(TEST_ANAMNESIS_KEY);
    const ring = keyringFromEnv(env);
    expect(ring.currentKid).toBe("k1");
    expect(ring.decrypt(ring.encrypt("ok", aad), aad)).toBe("ok");
  });
});
