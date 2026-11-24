import { describe, expect, it } from "vitest";
import { sessionCookieName, sessionCookieOptions } from "./auth.cookie.js";

describe("cookie de sessao", () => {
  it("em producao: __Host-sid, Secure, HttpOnly, SameSite=Lax, Path=/ e sem Domain", () => {
    expect(sessionCookieName(true)).toBe("__Host-sid");
    const options = sessionCookieOptions(true);
    expect(options).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
    expect(options).not.toHaveProperty("domain");
  });

  it("em desenvolvimento: sid, sem Secure (HTTP em localhost)", () => {
    expect(sessionCookieName(false)).toBe("sid");
    expect(sessionCookieOptions(false).secure).toBe(false);
    expect(sessionCookieOptions(false).httpOnly).toBe(true);
  });
});
