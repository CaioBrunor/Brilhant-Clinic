import { hashStaffCodeFailuresIdentifier } from "../../utils/crypto.js";
import { AppError } from "../../utils/errors.js";
import { recordAudit } from "../audit/audit.service.js";
import { photoVersionFrom, photoVersionsById, toStaff } from "./staff.dto.js";
import { GRANTABLE_PERMISSIONS, grantedPermissionsOf } from "./staff.permissions.js";
import { createReceptionIn, resetAccessIn, revokeAnamnesisGrantsIn } from "./staff.provisioning.js";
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
    // Liberacoes de todos de uma vez (uma consulta so): a proprietaria sai com `null` (conjunto fixo).
    const grants = await repository.findGrantsByStaff(rows.map((row) => row.id));
    const lockedHashes = new Set(
      locks.filter((lock) => lock.lockedUntil && lock.lockedUntil > at).map((lock) => lock.identifierHash),
    );
    return {
      staff: rows.map((row) =>
        toStaff(row, {
          codeLocked: lockedHashes.has(hashStaffCodeFailuresIdentifier(row.id)),
          photoVersion: photoVersions.get(row.id) ?? null,
          permissions: row.role === "OWNER" ? null : grantedPermissionsOf(grants.get(row.id) ?? []),
        }),
      ),
    };
  }

  // As liberaveis ligadas de uma pessoa da recepcao, lidas agora (a proprietaria nao tem lista).
  const currentPermissions = async (db, staffId) =>
    grantedPermissionsOf(await repository.findGrants(db, staffId));

  // O estado de agora, para abrir a folha de permissoes. Alvo: 404 / 403 como nas demais acoes.
  async function getPermissions({ actor, id }) {
    const target = await findTarget(actor, id);
    return { staffId: target.id, permissions: await currentPermissions(repository.defaultDb, target.id) };
  }

  // Salva o conjunto INTEIRO de liberacoes. A lista e o alvo ja foram conferidos (422 / 404 / 403)
  // quando o codigo do app e gasto. Dentro da transacao: trava a linha do alvo, le as liberacoes
  // ATUAIS so depois da trava (dois salvamentos seguidos veem um ao outro), apaga as revogadas,
  // insere as novas e audita a diferenca. Sem diferenca: 200 sem auditoria.
  async function setPermissions({ actor, id, input }) {
    const target = await findTarget(actor, id);
    const wanted = new Set(input.permissions);

    await withReauth({
      staffId: actor.id,
      code: input.reauthCode,
      work: async (tx) => {
        if (!(await repository.lockStaff(tx, target.id))) throw notFound();
        // O que esta GRAVADO (e liberavel): a diferenca parte da tabela, nao da lista efetiva, para
        // uma linha torta (fill sem view, por exemplo) nao causar insercao duplicada.
        const current = new Set(
          (await repository.findGrants(tx, target.id)).filter((id) => GRANTABLE_PERMISSIONS.includes(id)),
        );
        const granted = input.permissions.filter((permission) => !current.has(permission)).sort();
        const revoked = [...current].filter((permission) => !wanted.has(permission)).sort();
        if (granted.length === 0 && revoked.length === 0) return;

        await repository.deleteGrants(tx, target.id, revoked);
        await repository.createGrants(tx, target.id, granted);
        await recordAudit(tx, {
          action: "staff.permissions_changed",
          actorStaffId: actor.id,
          entityId: target.id,
          details: { granted, revoked },
          now: now(),
        });
      },
    });

    return { staff: await staffView(target.id) };
  }

  // A pessoa como a lista a mostra (foto e liberacoes incluidas), lida de novo apos uma acao.
  async function staffView(staffId) {
    const row = await repository.findStaffById(staffId);
    const photoVersion = photoVersionFrom(await repository.findPhotoVersions([staffId]), staffId);
    return toStaff(row, {
      photoVersion,
      permissions: row.role === "OWNER" ? null : await currentPermissions(repository.defaultDb, staffId),
    });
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
      return { staff: await staffView(created.staff.id), setupUrl: created.setupUrl, expiresAt: created.expiresAt };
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
    // Redefinir o acesso NAO apaga a foto: a resposta traz a versao dela (e as liberacoes que restaram).
    return { staff: await staffView(target.id), setupUrl: created.setupUrl, expiresAt: created.expiresAt };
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
        // Dado de saude nao sobrevive a desativar: sai `anamnesis.view`/`fill`; as outras ficam.
        await revokeAnamnesisGrantsIn(tx, { staffId: target.id, actorStaffId: actor.id, now: now() });
      },
    });
    // A foto foi apagada na mesma transacao.
    return { staff: await staffView(target.id) };
  }

  return { listStaff, getPermissions, setPermissions, invite, resetAccess, disable };
}
