// Apaga os registros de auditoria (e o IP deles) alem do prazo de 12 meses (D10).
//   npm run admin:audit-retention
// Em producao roda agendado (cron ou equivalente) com um usuario de banco proprio, que so pode
// SELECT e DELETE em audit_logs: AUDIT_RETENTION_DATABASE_URL. A aplicacao nunca apaga auditoria.
// No desenvolvimento local, a URL pode ser igual a DATABASE_URL.
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";
import { buildConnectionConfig } from "../src/database/connection.js";
import { purgeExpiredAudit } from "../src/modules/audit/audit.service.js";
import { EXIT, UsageError, out, reportError } from "./cli.js";

async function main() {
  const url = process.env.AUDIT_RETENTION_DATABASE_URL;
  if (!url) {
    throw new UsageError("AUDIT_RETENTION_DATABASE_URL nao definida. Veja backend/.env.example.");
  }
  // Conexao propria, com o usuario da retencao: nunca a conexao da aplicacao.
  const client = new PrismaClient({
    adapter: new PrismaMariaDb(buildConnectionConfig({ ...process.env, DATABASE_URL: url })),
  });
  try {
    const removed = await purgeExpiredAudit(client, new Date());
    out(`Auditoria vencida apagada: ${removed} registro(s).`);
  } finally {
    await client.$disconnect();
  }
}

let code = EXIT.OK;
try {
  await main();
} catch (error) {
  code = reportError(error);
}
process.exit(code);
