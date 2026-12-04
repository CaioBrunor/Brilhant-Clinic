import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./database/prisma.js";
import { cleanupExpired } from "./modules/auth/auth.service.js";
import { getDummyHash } from "./utils/dummyHash.js";
import { createLogger } from "./utils/logger.js";

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
const SHUTDOWN_TIMEOUT_MS = 10 * 1000;
const logger = createLogger();

async function runCleanup() {
  try {
    const result = await cleanupExpired();
    logger.info("cleanup", { ...result, ...(await app.locals.staffService.cleanupExpiredStaff()) });
  } catch (error) {
    logger.error("cleanup_failed", { errorName: error?.name, errorCode: error?.code });
  }
}

const app = createApp({ logger });
// Antes de aceitar conexoes: o primeiro login de um e-mail inexistente nao paga a geracao do hash.
await getDummyHash();
const server = app.listen(env.PORT, () => {
  // So um sim/nao: nunca o host, o usuario nem a senha do SMTP.
  logger.info("listening", {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    passwordResetByEmail: Boolean(env.SMTP_HOST),
  });
});

await runCleanup();
// unref: o timer nao impede o processo de encerrar.
setInterval(runCleanup, CLEANUP_INTERVAL_MS).unref();

let shuttingDown = false;

// Para de aceitar conexoes, espera as requisicoes em andamento terminarem (com tempo limite),
// fecha o banco e so entao encerra o processo.
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info("shutting_down", { signal });

  const forced = setTimeout(() => {
    logger.error("shutdown_timeout", { timeoutMs: SHUTDOWN_TIMEOUT_MS });
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forced.unref();

  try {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeIdleConnections();
    });
    // Termina o que ficou para depois da resposta (ex.: e-mail de recuperacao de senha).
    await app.locals.background.idle();
    await prisma.$disconnect();
    process.exit(0);
  } catch (error) {
    logger.error("shutdown_failed", { errorName: error?.name, errorCode: error?.code });
    process.exit(1);
  }
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
