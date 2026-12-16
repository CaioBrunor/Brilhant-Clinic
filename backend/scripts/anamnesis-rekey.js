// Troca da chave de cifra da anamnese (docs/painel-administrativo.md, 17.5).
//   npm run admin:anamnesis-rekey -- --check     so conta as fichas por kid e confere se decifram
//   npm run admin:anamnesis-rekey                recifra, com a chave atual, as fichas de outro kid
// Procedimento: gere a chave nova, ponha-a em ANAMNESIS_KEY com um kid novo, mova a antiga para
// ANAMNESIS_PREVIOUS_KEYS, rode --check e depois sem --check. A chave antiga so sai do ambiente
// quando nao houver mais copia de seguranca do banco cifrada com ela. Imprime SO contagens e, se
// houver, os ids das fichas que falharam: nunca conteudo, titulo nem chave.
import { env } from "../src/config/env.js";
import { prisma } from "../src/database/prisma.js";
import { keyringFromEnv } from "../src/modules/anamnesis/anamnesis.keyring.js";
import { rekeyRecords } from "../src/modules/anamnesis/anamnesis.maintenance.js";
import * as repository from "../src/modules/anamnesis/anamnesis.repository.js";
import { EXIT, databaseName, out, parseArgs, reportError } from "./cli.js";

async function main() {
  const args = parseArgs(process.argv.slice(2), { flags: ["check"] });
  const keyring = keyringFromEnv(env);
  out(`Banco: ${databaseName()}`);
  out(`Chave atual: ${keyring.currentKid}${args.check ? " (modo --check: nada sera gravado)" : ""}`);

  const result = await rekeyRecords({ repository, db: prisma, keyring, now: new Date(), check: Boolean(args.check) });

  out(`Fichas: ${result.total}`);
  for (const [kid, count] of Object.entries(result.byKid).sort()) out(`  ${kid}: ${count}`);
  out(`Ja na chave atual: ${result.alreadyCurrent}`);
  if (!args.check) {
    out(`Recifradas agora: ${result.rekeyed}`);
    if (result.skipped > 0) out(`Puladas (alteradas durante a troca; rode de novo): ${result.skipped}`);
  }
  if (result.failedIds.length > 0) {
    out(`NAO decifraram (${result.failedIds.length}): chave ausente, ficha adulterada ou dado corrompido. Ids:`);
    for (const id of result.failedIds) out(`  ${id}`);
    return EXIT.ERROR;
  }
  return EXIT.OK;
}

let code = EXIT.OK;
try {
  code = await main();
} catch (error) {
  code = reportError(error);
} finally {
  await prisma.$disconnect();
}
process.exit(code);
