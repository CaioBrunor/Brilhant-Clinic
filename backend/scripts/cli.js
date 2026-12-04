import { createInterface } from "node:readline/promises";

// Apoio comum dos scripts admin:* (sem console: a saida e process.stdout/stderr).

export const EXIT = { OK: 0, ERROR: 1, USAGE: 2 };

export const out = (text) => process.stdout.write(`${text}\n`);
export const err = (text) => process.stderr.write(`${text}\n`);

// Argumentos "--nome valor" e "--sinalizador". Qualquer argumento fora da lista e erro de uso.
export function parseArgs(argv, { values = [], flags = [] }) {
  const parsed = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const name = arg.startsWith("--") ? arg.slice(2) : null;
    if (name && flags.includes(name)) {
      parsed[name] = true;
    } else if (name && values.includes(name) && argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) {
      parsed[name] = argv[i + 1];
      i += 1;
    } else {
      throw new UsageError(`Argumento invalido: ${arg}`);
    }
  }
  return parsed;
}

export class UsageError extends Error {}

// O link de primeiro acesso so e impresso em terminal interativo ou com --print-link: nunca vai
// parar, por acidente, no log de uma automacao ou de um agendador. Confere ANTES de alterar
// qualquer coisa (o token so existe em claro neste momento; sem imprimir, o link se perderia).
export function assertCanPrintLink({ printLink }) {
  if (printLink || process.stdout.isTTY) return;
  throw new UsageError(
    "A saida nao e um terminal interativo, e o link de primeiro acesso so aparece uma vez. " +
      "Rode num terminal ou use --print-link (cuide para a saida nao ir para um log).",
  );
}

// Confirmacao por quem esta no terminal. Sem terminal, so com --yes.
export async function confirm(question, { yes }) {
  if (yes) return;
  if (!process.stdin.isTTY) {
    throw new UsageError("Sem terminal para confirmar. Use --yes para confirmar sem perguntar.");
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = (await rl.question(`${question} Digite "sim" para continuar: `)).trim().toLowerCase();
    if (answer !== "sim") throw new UsageError("Cancelado. Nada foi alterado.");
  } finally {
    rl.close();
  }
}

// Nome do banco da DATABASE_URL (so o nome: sem usuario, senha nem host).
export function databaseName() {
  try {
    return new URL(process.env.DATABASE_URL).pathname.slice(1) || "(desconhecido)";
  } catch {
    return "(desconhecido)";
  }
}

export function printInvite({ setupUrl, expiresAt }) {
  out("");
  out("Link de primeiro acesso (aparece so desta vez; vale 12 horas e funciona uma vez):");
  out(setupUrl);
  out(`Vence em: ${expiresAt.toISOString()}`);
  out("Envie por um canal privado. Quem tiver o link define a senha e o segundo fator da conta.");
}

// Traduz o erro em mensagem para o operador (sem pilha). Devolve o codigo de saida.
export function reportError(error) {
  if (error instanceof UsageError) {
    err(error.message);
    return EXIT.USAGE;
  }
  if (error?.name === "AppError") {
    err(error.message);
    for (const detail of error.details ?? []) err(`- ${detail.field ?? "dados"}: ${detail.message}`);
    return EXIT.ERROR;
  }
  err(`Falhou: ${error?.name ?? "erro"}${error?.code ? ` (${error.code})` : ""}. Nada mais foi impresso por seguranca.`);
  return EXIT.ERROR;
}
