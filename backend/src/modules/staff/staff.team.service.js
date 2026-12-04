import { hashStaffCodeFailuresIdentifier } from "../../utils/crypto.js";
import { AppError } from "../../utils/errors.js";
import { recordAudit } from "../audit/audit.service.js";
import { photoVersionFrom, photoVersionsById, toStaff } from "./staff.dto.js";
import { createReceptionIn, resetAccessIn } from "./staff.provisioning.js";
import * as repository from "./staff.repository.js";

const MESSAGES = {
  notFound: "Conta da equipe não encontrada.",
  forbiddenTarget: "Esta conta não pode ser alterada por aqui.",
  emailInUse: "Já existe uma conta da equipe com este e-mail.",
};

const notFound = () => new AppError(404, "NOT_FOUND", MESSAGES.notFound);

// Gestao da equipe pela proprietaria (secao 8.8). Cada acao de escrita pede a REAUTENTICACAO com o
// codigo do app dela (`withReauth`, do service de acesso): o codigo so e gasto se a acao der certo.
// Nao ha criacao nem promocao de proprietaria, troca de perfil nem exclusao de conta pela API.
export function createStaffTeamService({ now, withReauth }) {
  // A conta alvo precisa existir (404) e ser da recepcao e de outra pessoa (403): a propria conta e a
  // proprietaria nao se redefinem nem se desativam pela API (o script no servidor cuida disso).
  async function findTarget(actor, id) {
    const target = await repository.findStaffById(id);
    if (!target) throw notFound();
    if (target.id === actor.id || target.role === "OWNER") {
      throw new AppError(403, "FORBIDDEN", MESSAGES.forbiddenTarget);
    }
    return target;
  }

  const isUniqueViolation = (error) => error?.code === "P2002";

  // A lista, com o estado de cada conta: primeiro acesso concluido em, ultimo acesso, recusas de
  // entrada desde entao e se esta bloqueada por codigos errados (uma consulta so para os bloqueios).
  async function listStaff() {
    const rows = await repository.listStaff();
    const at = now();
    const locks = await repository.findAttempts(rows.map((row) => hashStaffCodeFailuresIdentifier(row.id)));
    // A versao da foto de cada pessoa, numa consulta so e sem o conteudo da imagem.
    const photoVersions = photoVersionsById(await repository.findPhotoVersions(rows.map((row) => row.id)));
    const lockedHashes = new Set(
      locks.filter((lock) => lock.lockedUntil && lock.lockedUntil > at).map((lock) => lock.identifierHash),
    );
    return {
      staff: rows.map((row) =>
        toStaff(row, {
          codeLocked: lockedHashes.has(hashStaffCodeFailuresIdentifier(row.id)),
          photoVersion: photoVersions.get(row.id) ?? null,
        }),
      ),
    };
  }

  // Convida a recepcao: cria a conta sem senha e mostra o link de primeiro acesso UMA vez (o
  // `setupUrl` e montado so de ADMIN_ORIGIN). Quem define a senha e a propria pessoa.
  async function invite({ actor, input }) {
    try {
      const created = await withReauth({
        staffId: actor.id,
        code: input.reauthCode,
        work: (tx) =>
          createReceptionIn(tx, { name: input.name, email: input.email, actorStaffId: actor.id, now: now() }),
      });
      const row = await repository.findStaffById(created.staff.id);
      return { staff: toStaff(row, { photoVersion: null }), setupUrl: created.setupUrl, expiresAt: created.expiresAt };
    } catch (error) {
      // Convites ao mesmo tempo para o mesmo e-mail: a chave unica decide.
      if (isUniqueViolation(error)) throw new AppError(409, "EMAIL_IN_USE", MESSAGES.emailInUse);
      throw error;
    }
  }

  // Redefinir o acesso: apaga senha, segundo fator, codigos, sessoes e o bloqueio por codigos errados,
  // REATIVA a conta se estava desativada e gera um convite novo.
  async function resetAccess({ actor, id, input, ip }) {
    const target = await findTarget(actor, id);
    const created = await withReauth({
      staffId: actor.id,
      code: input.reauthCode,
      work: (tx) =>
        resetAccessIn(tx, { found: target, via: "PANEL", actorStaffId: actor.id, ip, now: now() }),
    });
    const row = await repository.findStaffById(target.id);
    // Redefinir o acesso NAO apaga a foto: a resposta traz a versao dela.
    const photoVersion = photoVersionFrom(await repository.findPhotoVersions([target.id]), target.id);
    return { staff: toStaff(row, { photoVersion }), setupUrl: created.setupUrl, expiresAt: created.expiresAt };
  }

  // Desativar: encerra as sessoes na hora e apaga a foto de perfil (retencao minima, na mesma
  // transacao). A conta fica (a auditoria aponta para ela). Idempotente:
  // desativar quem ja esta desativada responde 200 sem gravar de novo.
  async function disable({ actor, id, input }) {
    const target = await findTarget(actor, id);
    await withReauth({
      staffId: actor.id,
      code: input.reauthCode,
      work: async (tx) => {
        const changed = await repository.disableAccount(tx, target.id, now());
        if (changed) {
          await recordAudit(tx, { action: "staff.disabled", actorStaffId: actor.id, entityId: target.id, now: now() });
        }
      },
    });
    // A foto foi apagada na mesma transacao.
    return { staff: toStaff(await repository.findStaffById(target.id), { photoVersion: null }) };
  }

  return { listStaff, invite, resetAccess, disable };
}
