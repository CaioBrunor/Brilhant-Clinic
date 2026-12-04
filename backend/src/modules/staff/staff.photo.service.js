import { z } from "zod";
import { AppError } from "../../utils/errors.js";
import { inspectProfileImage } from "../../utils/profileImage.js";
import { recordAudit } from "../audit/audit.service.js";
import { photoVersionOf } from "./staff.dto.js";
import { hasPermission } from "./staff.permissions.js";
import { MESSAGES } from "./staff.policy.js";
import * as repository from "./staff.repository.js";

const IMAGE_MESSAGES = {
  BAD_FORMAT: "O arquivo não é uma foto válida. Envie uma foto WebP ou JPEG.",
  WRONG_SIZE: "A foto precisa ter 256 por 256 pixels.",
  HAS_METADATA: "A foto tem dados extras ou animação. Escolha outra foto.",
};

const notFound = () => new AppError(404, "NOT_FOUND", "Recurso não encontrado.");
const isUuid = (value) => z.uuid().safeParse(value).success;

// Foto de perfil da equipe (docs/painel-administrativo.md). Cada pessoa cuida SO da propria foto:
// o id vem sempre da sessao, nunca do pedido. Quem pode VER a foto de outra pessoa e quem tem a
// permissao de ver a equipe (staff.manage); para os demais ela "nao existe" (404), para nao
// revelar contas.
export function createStaffPhotoService({ now }) {
  // Envia ou troca a foto. Confere o binario de novo (o navegador nao e confiavel). Tudo numa
  // transacao com a linha da pessoa travada: serializa com a desativacao da conta, que apaga a foto.
  async function setPhoto({ staffId, mimeType, data }) {
    const inspection = inspectProfileImage(data, mimeType);
    if (!inspection.ok) throw new AppError(422, "INVALID_IMAGE", IMAGE_MESSAGES[inspection.reason]);

    const at = now();
    const updatedAt = await repository.runStaffTransaction(staffId, async (tx) => {
      const person = await repository.readLoginState(tx, staffId);
      // Conta desativada entre a sessao e aqui: nao guarda foto de conta sem acesso.
      if (!person || person.disabledAt) return null;

      // A versao e o instante da gravacao; nunca igual ou menor que a anterior (relogio parado ou
      // duas trocas no mesmo milissegundo), para a URL nova nunca repetir a velha.
      const previous = await repository.findPhotoUpdatedAt(tx, staffId);
      const next = new Date(Math.max(at.getTime(), previous ? previous.updatedAt.getTime() + 1 : 0));

      await repository.upsertStaffPhoto(tx, { staffId, data, mimeType, updatedAt: next });
      await recordAudit(tx, {
        action: "staff.photo_updated",
        actorStaffId: staffId,
        entityId: staffId,
        details: { mimeType, byteSize: data.length },
        now: at,
      });
      return next;
    });

    if (!updatedAt) throw new AppError(401, "UNAUTHENTICATED", MESSAGES.unauthenticated);
    return { photoVersion: photoVersionOf(updatedAt) };
  }

  // Idempotente: sem foto, responde igual e nao grava auditoria.
  async function removePhoto({ staffId }) {
    const at = now();
    await repository.runStaffTransaction(staffId, async (tx) => {
      if (await repository.deleteStaffPhoto(tx, staffId)) {
        await recordAudit(tx, {
          action: "staff.photo_removed",
          actorStaffId: staffId,
          entityId: staffId,
          now: at,
        });
      }
      return true;
    });
    return { photoVersion: null };
  }

  // A foto de `staffId` para `viewer` ({ id, role } da sessao), ou 404.
  async function getPhoto({ viewer, staffId }) {
    const allowed = viewer.id === staffId || hasPermission(viewer.role, "staff.manage");
    if (!allowed || !isUuid(staffId)) throw notFound();

    const photo = await repository.findStaffPhoto(staffId);
    if (!photo) throw notFound();
    return {
      data: Buffer.from(photo.data),
      mimeType: photo.mimeType,
      photoVersion: photoVersionOf(photo.updatedAt),
    };
  }

  return { setPhoto, removePhoto, getPhoto };
}
