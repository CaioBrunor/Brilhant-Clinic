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

// Painel: o envio da foto de perfil (PUT /api/admin/auth/photo, relativo ao ponto de montagem) e o
// UNICO corpo que nao e JSON (binario cru, image/webp ou image/jpeg). A propria rota confere o
// tipo e recusa o resto com 415; qualquer outro caminho continua exigindo JSON.
export function requireJsonExceptPhotoUpload(req, res, next) {
  if (req.method === "PUT" && req.path === "/auth/photo") return next();
  requireJson(req, res, next);
}
