import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/errorHandler.js";
import { noStore } from "./middlewares/noStore.js";
import { createRateLimiters } from "./middlewares/rateLimiters.js";
import { requestId } from "./middlewares/requestId.js";
import { requestLogger } from "./middlewares/requestLogger.js";
import { requireJson } from "./middlewares/requireJson.js";
import { verifyOrigin } from "./middlewares/verifyOrigin.js";
import { createMailer } from "./modules/notifications/mailer.js";
import { createApiRouter } from "./routes/index.js";
import { createBackgroundTasks } from "./utils/background.js";
import { createLogger, silentLogger } from "./utils/logger.js";

// Cria o app sem chamar listen (o server.js faz isso; os testes usam o Supertest).
// `limits` permite ajustar os limites por IP; `logger` troca o destino dos logs; `now` e o
// relogio da agenda (os testes injetam um fixo); `mailer` e o remetente de e-mail (padrao: o
// SMTP do ambiente, ou null se nao houver; os testes injetam um falso, nunca um SMTP real).
// `app.locals.background` expoe as tarefas pos-resposta para o encerramento e os testes
// esperarem.
export function createApp({ limits, logger, now = () => new Date(), mailer = createMailer() } = {}) {
  const log = logger ?? (env.NODE_ENV === "test" ? silentLogger : createLogger());
  const limiters = createRateLimiters(limits);
  const background = createBackgroundTasks(log);

  const app = express();
  app.disable("x-powered-by");
  app.locals.background = background;
  // Em producao: numero exato de proxies na frente da API, nunca "true".
  if (env.TRUST_PROXY_HOPS) app.set("trust proxy", env.TRUST_PROXY_HOPS);

  app.use(requestId);
  app.use(requestLogger(log));
  app.use(
    helmet({
      // A API nao serve HTML: nada pode ser carregado nem embutido em quadros.
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
      },
      // HSTS so em producao (HTTPS); sem preload e sem includeSubDomains.
      strictTransportSecurity:
        env.NODE_ENV === "production" ? { maxAge: 15552000, includeSubDomains: false } : false,
    }),
  );
  app.use(noStore);

  // Ordem importa: limite geral -> origem (CSRF) -> content-type -> corpo -> cookies.
  app.use(
    "/api",
    limiters.api,
    verifyOrigin,
    requireJson,
    express.json({ limit: "10kb", strict: true }),
    cookieParser(),
    createApiRouter(limiters, { now, mailer, background }),
  );

  app.use(notFound);
  app.use(errorHandler(log));

  return app;
}
