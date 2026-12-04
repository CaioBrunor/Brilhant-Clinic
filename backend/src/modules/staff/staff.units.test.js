import { describe, expect, it } from "vitest";
import { staffCookieName, staffCookieOptions } from "./staff.cookie.js";
import { RECOVERY_CODE_COUNT } from "./staff.policy.js";
import {
  formatRecoveryCode,
  generateRecoveryCodes,
  normalizeRecoveryCode,
} from "./staff.recoveryCodes.js";

describe("cookie do painel", () => {
  it("em producao: __Host-admin_sid, Secure, HttpOnly, SameSite=Strict, Path=/ e sem Domain", () => {
    expect(staffCookieName(true)).toBe("__Host-admin_sid");
    const options = staffCookieOptions(true);
    expect(options).toEqual({ httpOnly: true, secure: true, sameSite: "strict", path: "/" });
    expect(options).not.toHaveProperty("domain");
    expect(options).not.toHaveProperty("maxAge");
  });

  it("em desenvolvimento: admin_sid; o Secure depende do esquema de ADMIN_ORIGIN (tunel https)", () => {
    expect(staffCookieName(false)).toBe("admin_sid");
    expect(staffCookieOptions(false).secure).toBe(false);
    expect(staffCookieOptions(true).secure).toBe(true);
    // Neste ambiente de teste ADMIN_ORIGIN e http://localhost:5174.
    expect(staffCookieOptions().secure).toBe(false);
  });

  it("nunca usa o nome do cookie do paciente", () => {
    expect(staffCookieName(false)).not.toBe("sid");
    expect(staffCookieName(true)).not.toBe("__Host-sid");
  });
});

describe("codigos de recuperacao", () => {
  it("gera 10 codigos de 10 caracteres de um alfabeto sem ambiguidade, todos diferentes", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(RECOVERY_CODE_COUNT);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{10}$/);
  });

  it("mostra como XXXXX-XXXXX e normaliza maiusculas, hifen e espacos", () => {
    expect(formatRecoveryCode("ABCDEFGHJK")).toBe("ABCDE-FGHJK");
    for (const typed of ["ABCDE-FGHJK", "abcde-fghjk", " abcdefghjk ", "ABCDE FGHJK"]) {
      expect(normalizeRecoveryCode(typed)).toBe("ABCDEFGHJK");
    }
  });

  it("recusa o que nao tem o formato (inclusive o codigo de 6 digitos do app)", () => {
    for (const bad of ["123456", "ABCDE", "ABCDEFGHJKL", "ABCDE-FGHJ0", "ABCDE-FGHJI", "", undefined, null, 12]) {
      expect(normalizeRecoveryCode(bad)).toBeNull();
    }
  });
});
