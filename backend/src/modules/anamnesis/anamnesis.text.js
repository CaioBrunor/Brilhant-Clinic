// Limpeza de texto livre da anamnese (titulos, enunciados, opcoes e respostas): normaliza para NFC e tira os caracteres
// de direcao de texto (U+202A a U+202E, U+2066 a U+2069, mais as marcas U+200E, U+200F e U+061C) e os
// de largura zero (U+200B a U+200D, U+2060, U+FEFF): sozinhos, eles invertem a ordem do texto na tela
// e na impressao ou escondem conteudo. Nunca ecoa o texto em erro.
const INVISIBLE = /[\u202A-\u202E\u2066-\u2069\u200B-\u200F\u061C\u2060\uFEFF]/gu;

// Controle fora a quebra de linha: C0 (menos \n), DEL e C1.
const hasControl = (text, allowNewline) =>
  [...text].some((char) => {
    const code = char.codePointAt(0);
    if (code === 0x0a) return !allowNewline;
    return code <= 0x1f || (code >= 0x7f && code <= 0x9f);
  });

// Devolve o texto limpo, null (vazio depois de limpar) ou false (nao e texto, ou tem caractere de
// controle). `multiline` aceita quebra de linha (\r\n e \r viram \n).
export function cleanText(value, { multiline = false } = {}) {
  if (typeof value !== "string") return false;
  let text = value.replace(INVISIBLE, "").normalize("NFC");
  if (multiline) text = text.replace(/\r\n?/g, "\n");
  if (hasControl(text, multiline)) return false;
  text = text.trim();
  return text === "" ? null : text;
}

// Chave de comparacao: sem acento, sem diferenca de maiusculas, espacos unicos.
export const foldForCompare = (value) =>
  value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
