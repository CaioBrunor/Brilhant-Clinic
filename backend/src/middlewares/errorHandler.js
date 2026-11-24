import { AppError } from "../utils/errors.js";

export function notFound(req, res, next) {
  next(new AppError(404, "NOT_FOUND", "Recurso não encontrado."));
}

// Erros do body-parser (JSON malformado, corpo grande demais).
const BODY_PARSER_ERRORS = {
  "entity.parse.failed": () => new AppError(400, "INVALID_JSON", "JSON inválido."),
  "entity.too.large": () =>
    new AppError(413, "PAYLOAD_TOO_LARGE", "Corpo da requisição grande demais."),
  "encoding.unsupported": () =>
    new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Codificação não suportada."),
};

// Qualquer outro erro 4xx "exposto" de bibliotecas (ex.: charset nao suportado no body-parser)
// mantem o status, com codigo e mensagem genericos; nunca a mensagem original.
function clientError(err) {
  const status = err?.status ?? err?.statusCode;
  if (err?.expose === true && Number.isInteger(status) && status >= 400 && status < 500) {
    return new AppError(status, "BAD_REQUEST", "Requisição inválida.");
  }
  return undefined;
}

// Banco ocupado: a transacao nao comecou a tempo (P2028) ou houve conflito de escrita ou
// deadlock (P2034). Nao e erro do sistema: o cliente pode tentar de novo em instantes.
const BUSY_PRISMA_CODES = new Set(["P2028", "P2034"]);

function busyError(err) {
  if (!BUSY_PRISMA_CODES.has(err?.code)) return undefined;
  return new AppError(503, "SERVICE_BUSY", "Sistema ocupado. Tente novamente em instantes.", {
    headers: { "Retry-After": "5" },
  });
}

// Tratador central. Resposta: { error: { code, message, details? } }.
// Stack, erros do Prisma e SQL vao so para o log do servidor.
export function errorHandler(logger) {
  // O Express identifica o tratador de erros pelos 4 parametros.
  return (err, req, res, next) => {
    if (res.headersSent) return next(err);

    const appError =
      err instanceof AppError
        ? err
        : (BODY_PARSER_ERRORS[err?.type]?.() ?? clientError(err) ?? busyError(err));

    if (!appError) {
      // So o nome, o codigo e os frames da pilha: a mensagem de erros de banco pode
      // conter dados pessoais.
      const frames = String(err?.stack ?? "")
        .split("\n")
        .filter((line) => line.trimStart().startsWith("at "))
        .slice(0, 8);
      logger.error("unhandled_error", {
        requestId: res.locals.requestId,
        errorName: err?.name,
        errorCode: err?.code,
        frames,
      });
      return res.status(500).json({
        error: { code: "INTERNAL_ERROR", message: "Erro interno. Tente novamente mais tarde." },
      });
    }

    for (const [name, value] of Object.entries(appError.headers ?? {})) {
      res.setHeader(name, value);
    }
    const body = { code: appError.code, message: appError.message };
    if (appError.details) body.details = appError.details;
    res.status(appError.status).json({ error: body });
  };
}
