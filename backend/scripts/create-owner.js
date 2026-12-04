// Cria a conta da proprietaria e imprime o link de primeiro acesso (uma vez, vale 12 horas).
//   npm run admin:create-owner -- --name "Nome" --email <e-mail> [--print-link] [--yes]
// So existe uma proprietaria (o banco tambem garante). Nao ha rota da API que crie proprietaria.
import { prisma } from "../src/database/prisma.js";
import { createOwnerAccount } from "../src/modules/staff/staff.provisioning.js";
import { parseAccountInput } from "../src/modules/staff/staff.validator.js";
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

async function main() {
  const args = parseArgs(process.argv.slice(2), {
    values: ["name", "email"],
    flags: ["print-link", "yes"],
  });
  if (!args.name || !args.email) {
    throw new UsageError('Uso: npm run admin:create-owner -- --name "Nome" --email <e-mail> [--print-link] [--yes]');
  }
  assertCanPrintLink({ printLink: args["print-link"] });
  const account = parseAccountInput({ name: args.name, email: args.email });

  out(`Banco: ${databaseName()}`);
  out(`Criar a proprietaria: ${account.name} <${account.email}>`);
  await confirm("A conta nasce sem senha: quem abrir o link define a senha e o segundo fator.", {
    yes: args.yes,
  });

  const result = await createOwnerAccount(account);
  out("Proprietaria criada.");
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
