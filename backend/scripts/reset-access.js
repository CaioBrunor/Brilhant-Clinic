// Redefine o acesso de uma conta da equipe (perda do celular e dos codigos de recuperacao) e
// imprime um link novo de primeiro acesso. Tambem e o procedimento de troca da ADMIN_TOTP_KEY
// (rodar para TODAS as contas).
//   npm run admin:reset-access -- --email <e-mail> [--print-link] [--yes]
// Apaga senha, segundo fator, codigos de recuperacao, sessoes e o bloqueio por codigos errados,
// e reativa a conta. Mostra o nome e o perfil e pede confirmacao antes de agir.
import { prisma } from "../src/database/prisma.js";
import { findAccountToReset, resetStaffAccess } from "../src/modules/staff/staff.provisioning.js";
import {
  EXIT,
  UsageError,
  assertCanPrintLink,
  confirm,
  databaseName,
  out,
  parseArgs,
  printInvite,
  reportError,
} from "./cli.js";

const ROLE_LABELS = { OWNER: "proprietaria", RECEPTION: "recepcao" };

async function main() {
  const args = parseArgs(process.argv.slice(2), { values: ["email"], flags: ["print-link", "yes"] });
  if (!args.email) {
    throw new UsageError("Uso: npm run admin:reset-access -- --email <e-mail> [--print-link] [--yes]");
  }
  assertCanPrintLink({ printLink: args["print-link"] });

  const account = await findAccountToReset(args.email);
  out(`Banco: ${databaseName()}`);
  out(`Conta: ${account.name} <${account.email}> (${ROLE_LABELS[account.role] ?? account.role})`);
  await confirm(
    "Isto APAGA a senha, o segundo fator, os codigos de recuperacao e as sessoes dessa conta.",
    { yes: args.yes },
  );

  const result = await resetStaffAccess({ email: account.email });
  out("Acesso redefinido.");
  printInvite(result);
}

let code = EXIT.OK;
try {
  await main();
} catch (error) {
  code = reportError(error);
} finally {
  await prisma.$disconnect();
}
process.exit(code);
