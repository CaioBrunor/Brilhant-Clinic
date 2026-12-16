// Elimina UMA ficha de anamnese, por decisao juridica (docs/painel-administrativo.md, 17.5, D25). O
// painel nao tem exclusao: so este script, no servidor.
//   npm run admin:anamnesis-delete -- --record <id> [--yes]
// Mostra a data da consulta e o titulo do modelo, pede confirmacao, apaga a linha inteira e grava
// "anamnesis.record_deleted" (so ids; autor nulo = script). Nada de conteudo, nome ou telefone.
import { z } from "zod";
import { prisma } from "../src/database/prisma.js";
import { deleteRecord, describeRecord } from "../src/modules/anamnesis/anamnesis.maintenance.js";
import { EXIT, UsageError, confirm, databaseName, out, parseArgs, reportError } from "./cli.js";

async function main() {
  const args = parseArgs(process.argv.slice(2), { values: ["record"], flags: ["yes"] });
  const parsed = z.uuid().safeParse(args.record);
  if (!parsed.success) {
    throw new UsageError("Uso: npm run admin:anamnesis-delete -- --record <id da ficha> [--yes]");
  }

  const info = await describeRecord(prisma, parsed.data);
  out(`Banco: ${databaseName()}`);
  out(`Ficha: ${info.templateTitle}, consulta de ${info.date} as ${info.time}`);
  await confirm("Isto APAGA a ficha inteira, sem volta (a copia de seguranca do banco nao e tocada).", { yes: args.yes });

  await deleteRecord({ db: prisma, id: parsed.data, now: new Date() });
  out("Ficha apagada e registrada na auditoria.");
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
