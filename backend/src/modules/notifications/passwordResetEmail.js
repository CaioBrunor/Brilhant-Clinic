export const PASSWORD_RESET_SUBJECT = "Código para redefinir sua senha - Brilhant Clinic";

// Texto puro + HTML simples, sem links: o paciente digita o codigo no site. O e-mail nao leva
// o nome nem nenhum outro dado pessoal alem do proprio endereco de destino.
export function buildPasswordResetEmail({ code, validityMinutes }) {
  if (!/^\d{6}$/.test(code)) {
    throw new Error("Codigo de recuperacao fora do formato esperado.");
  }

  const text = [
    "Olá,",
    "",
    "Use o código abaixo para redefinir a sua senha na Brilhant Clinic:",
    "",
    code,
    "",
    `O código vale por ${validityMinutes} minutos e só pode ser usado uma vez.`,
    "",
    "Se você não pediu a redefinição, ignore este e-mail: a sua senha continua a mesma.",
    "",
    "Brilhant Clinic",
  ].join("\n");

  const html = [
    '<!doctype html><html lang="pt-BR"><body>',
    "<p>Olá,</p>",
    "<p>Use o código abaixo para redefinir a sua senha na Brilhant Clinic:</p>",
    `<p style="font-family:monospace;font-size:28px;font-weight:bold;letter-spacing:6px">${code}</p>`,
    `<p>O código vale por ${validityMinutes} minutos e só pode ser usado uma vez.</p>`,
    "<p>Se você não pediu a redefinição, ignore este e-mail: a sua senha continua a mesma.</p>",
    "<p>Brilhant Clinic</p>",
    "</body></html>",
  ].join("");

  return { subject: PASSWORD_RESET_SUBJECT, text, html };
}
