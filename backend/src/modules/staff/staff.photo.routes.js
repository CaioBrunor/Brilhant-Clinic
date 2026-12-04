import express, { Router } from "express";
import { AppError } from "../../utils/errors.js";
import { PROFILE_IMAGE_MAX_BYTES, PROFILE_IMAGE_TYPES } from "../../utils/profileImage.js";
import { sendData } from "../../utils/response.js";
import { requirePermission } from "./staff.middleware.js";
import { createStaffPhotoService } from "./staff.photo.service.js";

const ONE_YEAR_SECONDS = 31536000;

// So o tipo do Content-Type, sem parametros e em minusculas.
const mediaTypeOf = (req) => (req.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase();

// 415 antes de ler o corpo: so WebP e JPEG.
function requireImageType(req, res, next) {
  if (!PROFILE_IMAGE_TYPES.includes(mediaTypeOf(req))) {
    return next(
      new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Envie a foto como image/webp ou image/jpeg."),
    );
  }
  next();
}

// Le o corpo cru (Buffer) so nesta rota, com o limite de 100 KB. O limite estourado vira o 413 do
// formato padrao, com mensagem propria.
const rawBody = express.raw({ type: PROFILE_IMAGE_TYPES, limit: PROFILE_IMAGE_MAX_BYTES });
function readPhotoBody(req, res, next) {
  rawBody(req, res, (error) => {
    if (error?.type === "entity.too.large") {
      return next(new AppError(413, "PAYLOAD_TOO_LARGE", "A foto passa de 100 KB."));
    }
    next(error);
  });
}

// Foto de perfil, sob /api/admin. A foto e da propria pessoa (account.self): enviar, trocar e
// remover. Ver a de outra pessoa e so da proprietaria (service.getPhoto decide).
export function createStaffPhotoRouter({ limiters, requireStaff, now }) {
  const router = Router({ caseSensitive: true });
  const service = createStaffPhotoService({ now });
  // Mesma cadeia das outras escritas da conta: sessao -> permissao -> limite de escrita.
  const protectedWrite = [requireStaff(), requirePermission("account.self"), limiters.adminWrite];

  router.put("/auth/photo", protectedWrite, requireImageType, readPhotoBody, async (req, res) => {
    // Sem corpo (ou nao lido) = nao e imagem: o service recusa com INVALID_IMAGE.
    const result = await service.setPhoto({
      staffId: req.staff.id,
      mimeType: mediaTypeOf(req),
      data: req.body,
    });
    sendData(res, result);
  });

  router.delete("/auth/photo", protectedWrite, async (req, res) => {
    sendData(res, await service.removePhoto({ staffId: req.staff.id }));
  });

  router.get(
    "/staff-photos/:staffId",
    requireStaff(),
    requirePermission("account.self"),
    async (req, res) => {
      const photo = await service.getPhoto({ viewer: req.staff, staffId: req.params.staffId });

      // Sobrescreve o no-store global so aqui. `?v=` igual a versao atual = a URL e imutavel
      // (a troca gera outra versao); sem ele, o navegador revalida com o ETag. Sempre privado.
      const isCurrentVersion = typeof req.query.v === "string" && req.query.v === photo.photoVersion;
      res.set({
        "Content-Type": photo.mimeType,
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Cache-Control": isCurrentVersion
          ? `private, max-age=${ONE_YEAR_SECONDS}, immutable`
          : "private, no-cache",
        ETag: `"staff-photo-${photo.photoVersion}"`,
      });
      // O send responde 304 sozinho quando o If-None-Match bate com o ETag.
      res.send(photo.data);
    },
  );

  return router;
}
