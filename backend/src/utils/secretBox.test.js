import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./secretBox.js";

const key = randomBytes(32);
const aad = "11111111-1111-4111-8111-111111111111";
const plain = randomBytes(20);

const parts = (box) => box.split(".");
const rebuild = (p) => p.join(".");

describe("secretBox (AES-256-GCM)", () => {
  it("ida e volta, no formato v1.<iv>.<cifra>.<tag> em base64url", () => {
    const box = encryptSecret(plain, key, aad);
    const [version, iv, cipher, tag] = parts(box);

    expect(version).toBe("v1");
    expect(Buffer.from(iv, "base64url")).toHaveLength(12);
    expect(Buffer.from(cipher, "base64url")).toHaveLength(20);
    expect(Buffer.from(tag, "base64url")).toHaveLength(16);
    expect(box.length).toBeLessThanOrEqual(255);
    expect(decryptSecret(box, key, aad).equals(plain)).toBe(true);
  });

  it("usa um IV novo a cada cifragem", () => {
    expect(encryptSecret(plain, key, aad)).not.toBe(encryptSecret(plain, key, aad));
  });

  it("o texto cifrado nao contem o segredo", () => {
    const box = encryptSecret(plain, key, aad);
    expect(box).not.toContain(plain.toString("base64url"));
  });

  it("falha com a cifra adulterada", () => {
    const p = parts(encryptSecret(plain, key, aad));
    const cipher = Buffer.from(p[2], "base64url");
    cipher[0] ^= 1;
    p[2] = cipher.toString("base64url");
    expect(() => decryptSecret(rebuild(p), key, aad)).toThrow();
  });

  it("falha com a tag adulterada", () => {
    const p = parts(encryptSecret(plain, key, aad));
    const tag = Buffer.from(p[3], "base64url");
    tag[0] ^= 1;
    p[3] = tag.toString("base64url");
    expect(() => decryptSecret(rebuild(p), key, aad)).toThrow();
  });

  it("falha com o AAD de outra conta", () => {
    const box = encryptSecret(plain, key, aad);
    expect(() => decryptSecret(box, key, "22222222-2222-4222-8222-222222222222")).toThrow();
  });

  it("falha com a chave errada", () => {
    const box = encryptSecret(plain, key, aad);
    expect(() => decryptSecret(box, randomBytes(32), aad)).toThrow();
  });

  it("falha se o IV nao tiver 12 bytes", () => {
    const p = parts(encryptSecret(plain, key, aad));
    p[1] = randomBytes(16).toString("base64url");
    expect(() => decryptSecret(rebuild(p), key, aad)).toThrow(/formato/i);
  });

  it("falha se a tag nao tiver 16 bytes (tag curta nao e aceita)", () => {
    const p = parts(encryptSecret(plain, key, aad));
    p[3] = Buffer.from(p[3], "base64url").subarray(0, 8).toString("base64url");
    expect(() => decryptSecret(rebuild(p), key, aad)).toThrow(/formato/i);
  });

  it("falha com versao desconhecida ou numero de partes errado", () => {
    const p = parts(encryptSecret(plain, key, aad));
    expect(() => decryptSecret(rebuild(["v2", ...p.slice(1)]), key, aad)).toThrow(/formato/i);
    expect(() => decryptSecret(p.slice(0, 3).join("."), key, aad)).toThrow(/formato/i);
    expect(() => decryptSecret("", key, aad)).toThrow(/formato/i);
    expect(() => decryptSecret(null, key, aad)).toThrow(/formato/i);
  });

  it("recusa chave que nao tem 32 bytes", () => {
    expect(() => encryptSecret(plain, randomBytes(16), aad)).toThrow();
    expect(() => decryptSecret("v1.a.b.c", randomBytes(16), aad)).toThrow();
  });
});
