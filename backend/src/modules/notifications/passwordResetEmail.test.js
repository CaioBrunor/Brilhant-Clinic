import { describe, expect, it } from "vitest";
import { PASSWORD_RESET_SUBJECT, buildPasswordResetEmail } from "./passwordResetEmail.js";

describe("buildPasswordResetEmail", () => {
  const mail = buildPasswordResetEmail({ code: "042917", validityMinutes: 15 });

  it("tem o assunto combinado", () => {
    expect(PASSWORD_RESET_SUBJECT).toBe("Código para redefinir sua senha - Brilhant Clinic");
    expect(mail.subject).toBe(PASSWORD_RESET_SUBJECT);
  });

  it("texto e HTML trazem o codigo, a validade, o uso unico e o aviso de ignorar", () => {
    for (const body of [mail.text, mail.html]) {
      expect(body).toContain("042917");
      expect(body).toContain("O código vale por 15 minutos e só pode ser usado uma vez.");
      expect(body).toContain("Se você não pediu a redefinição, ignore este e-mail");
      expect(body).toContain("a sua senha continua a mesma");
    }
  });

  it("nao tem links nem imagens remotas", () => {
    expect(mail.text + mail.html).not.toMatch(/https?:|href=|src=|www\./i);
  });

  it("e HTML em portugues, simples e sem script", () => {
    expect(mail.html).toContain('<html lang="pt-BR">');
    expect(mail.html).not.toMatch(/<script|<img|<a /i);
  });

  it.each([["12345"], ["1234567"], ["12345a"], ['1"><b>'], [""]])(
    "recusa codigo fora do formato (%j), para nunca injetar HTML",
    (code) => {
      expect(() => buildPasswordResetEmail({ code, validityMinutes: 15 })).toThrow();
    },
  );
});
