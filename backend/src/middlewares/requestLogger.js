// Registra metodo, rota (o padrao, sem parametros reais), status, duracao e requestId.
// O userId e o staffId sao opacos (uuid). Sem corpo, cookie, e-mail, telefone, token ou IP.
export function requestLogger(logger) {
  return (req, res, next) => {
    const startedAt = process.hrtime.bigint();
    res.on("finish", () => {
      logger.info("request", {
        requestId: res.locals.requestId,
        method: req.method,
        route: req.route ? `${req.baseUrl}${req.route.path}` : "(sem rota)",
        status: res.statusCode,
        durationMs: Number(process.hrtime.bigint() - startedAt) / 1e6,
        userId: req.auth?.user.id,
        staffId: req.staff?.id,
      });
    });
    next();
  };
}
