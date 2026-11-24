import { AppError } from "../utils/errors.js";

// Requisicao com corpo precisa ser application/json. Impede formularios cross-site
// (text/plain, urlencoded, multipart) de chegarem a rotas que alteram estado.
export function requireJson(req, res, next) {
  const hasBody =
    req.headers["transfer-encoding"] !== undefined || Number(req.headers["content-length"]) > 0;

  if (hasBody && !req.is("application/json")) {
    return next(
      new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Envie o corpo como application/json."),
    );
  }
  next();
}
