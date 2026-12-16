import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/errorHandler.js";
import { noStore } from "./middlewares/noStore.js";
import { createRateLimiters } from "./middlewares/rateLimiters.js";
import { requestId } from "./middlewares/requestId.js";
import { requestLogger } from "./middlewares/requestLogger.js";
import { requireJson, requireJsonExceptPhotoUpload } from "./middlewares/requireJson.js";
import { verifyAdminOrigin, verifyOrigin } from "./middlewares/verifyOrigin.js";
import { createAnamnesisRouter } from "./modules/anamnesis/anamnesis.routes.js";
import { createKeyCheck } from "./modules/anamnesis/anamnesis.keycheck.js";
import { keyringFromEnv } from "./modules/anamnesis/anamnesis.keyring.js";
import * as anamnesisRepository from "./modules/anamnesis/anamnesis.repository.js";
import { createMailer } from "./modules/notifications/mailer.js";
import { createAdminRouter } from "./routes/admin.js";
import { createApiRouter } from "./routes/index.js";
import { createBackgroundTasks } from "./utils/background.js";
import { createLogger, silentLogger } from "./utils/logger.js";

// Cria o app sem chamar listen (o server.js faz isso; os testes usam o Supertest).
// `limits` permite ajustar os limites por IP; `logger` troca o destino dos logs; `now` e o
// relogio da agenda (os testes injetam um fixo); `mailer` e o remetente de e-mail (padrao: o
// SMTP do ambiente, ou null se nao houver; os testes injetam um falso, nunca um SMTP real).
// `app.locals.background` expoe as tarefas pos-resposta para o encerramento e os testes
// esperarem; `app.locals.staffService` expoe a limpeza horaria da equipe ao servidor.
// `anamnesisKeyring` troca o chaveiro da anamnese (padrao: o do ambiente; os testes injetam o seu);
// `app.locals.anamnesisKeyCheck` expoe a verificacao das chaves, que o servidor inicia ao subir.
export function createApp({
  limits,
  logger,
  now = () => new Date(),
  mailer = createMailer(),
  anamnesisKeyring = keyringFromEnv(env),
} = {}) {
  const log = logger ?? (env.NODE_ENV === "test" ? silentLogger : createLogger());
  const limiters = createRateLimiters(limits);
  const background = createBackgroundTasks(log);

  const app = express();
  // Antes do primeiro app.use: /api/Admin, /API/ADMIN etc. nao casam com /api/admin (o painel so
  // atende o caminho exato; o site nao alcanca o painel por variacao de maiusculas).
  app.set("case sensitive routing", true);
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

  // Painel da equipe: cadeia propria, ANTES da do site. Origin estrito e obrigatorio, e o roteador
  // termina no proprio 404 (nunca cai nas rotas do paciente). Sem CORS.
  const admin = createAdminRouter(limiters, { now, background });
  app.locals.staffService = admin.staffService;

  // Anamnese (dado de saude): cadeia PROPRIA, montada ANTES da geral. O express.json de 10 kB da
  // cadeia geral nunca roda aqui: o roteador le o corpo (ate 128 kB) so depois de sessao, permissao e
  // limitador. O roteador termina no proprio 404.
  const anamnesisKeyCheck = createKeyCheck({
    keyring: anamnesisKeyring,
    loadSamples: () => anamnesisRepository.sampleRecordPerKid(),
    logger: log,
  });
  app.locals.anamnesisKeyCheck = anamnesisKeyCheck;
  // Verificacao na subida (uma ficha de amostra por kid). Nos testes ela roda sob demanda, na
  // primeira requisicao da anamnese, para nao tocar no banco ao criar cada app.
  if (env.NODE_ENV !== "test") anamnesisKeyCheck.start();
  app.use(
    "/api/admin/anamnesis",
    limiters.adminApi,
    verifyAdminOrigin,
    requireJson,
    cookieParser(),
    createAnamnesisRouter({
      limiters,
      requireStaff: admin.requireStaff,
      now,
      keyring: anamnesisKeyring,
      keyCheck: anamnesisKeyCheck,
    }),
  );

  app.use(
    "/api/admin",
    limiters.adminApi,
    verifyAdminOrigin,
    requireJsonExceptPhotoUpload,
    express.json({ limit: "10kb", strict: true }),
    cookieParser(),
    admin.router,
  );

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
