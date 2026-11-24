// Normaliza telefones brasileiros (fixo ou celular) para E.164, ex.: "+5583988081231".
// Devolve null quando o valor nao e um telefone brasileiro valido.

// DDD (2 digitos, sem zero) + celular (9 e mais 8 digitos) ou fixo (2 a 5 e mais 7 digitos).
const NATIONAL_PATTERN = /^[1-9][1-9](?:9\d{8}|[2-5]\d{7})$/;

export function normalizePhoneBR(input) {
  if (typeof input !== "string") return null;

  const text = input.trim();
  // So aceita digitos e a pontuacao comum; o "+" so e valido no inicio.
  if (!/^\+?[\d\s().-]+$/.test(text)) return null;

  let digits = text.replace(/\D/g, "");

  if (text.startsWith("+")) {
    if (!digits.startsWith("55")) return null;
    digits = digits.slice(2);
  } else if (
    (digits.length === 12 || digits.length === 13) &&
    digits.startsWith("55")
  ) {
    digits = digits.slice(2);
  }

  // Zero de discagem interurbana antes do DDD (ex.: 083...). Nenhum DDD comeca com 0.
  if (digits.startsWith("0")) digits = digits.slice(1);

  return NATIONAL_PATTERN.test(digits) ? `+55${digits}` : null;
}
