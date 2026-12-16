import { recordAudit } from "../audit/audit.service.js";
import { clinicDateOf, clinicTimeOf } from "../../utils/clinicTime.js";
import { AppError } from "../../utils/errors.js";
import { recordAad } from "./anamnesis.keyring.js";

// Operacoes de manutencao da anamnese, chamadas so pelos scripts do servidor (troca de chave e
// eliminacao por decisao juridica). Nada aqui imprime nem registra conteudo: so ids e contagens.

const BATCH = 100;

// Troca de chave. Percorre as fichas em lotes; as que ja estao na chave atual ficam como estao. As de
// outro kid sao decifradas com a chave do kid e recifradas com a atual, com o MESMO AAD (nao muda
// versao nem edited_at), por atualizacao condicional do conteudo cifrado antigo: se alguem editou a
// ficha no meio, a troca dela e pulada (e feita na proxima rodada). Com `check`, so conta e confere
// (cada ficha decifra?) e NAO grava. Devolve so contagens e os ids que falharam.
export async function rekeyRecords({ repository, db, keyring, now, check = false }) {
  const result = { total: 0, byKid: {}, rekeyed: 0, alreadyCurrent: 0, skipped: 0, failedIds: [] };
  let afterId = null;

  for (;;) {
    const batch = await repository.listRecordsForRekey(db, { afterId, take: BATCH });
    if (batch.length === 0) break;
    afterId = batch[batch.length - 1].id;

    for (const row of batch) {
      result.total += 1;
      const kid = keyring.kidOf(row.contentEnc) ?? "(sem kid)";
      result.byKid[kid] = (result.byKid[kid] ?? 0) + 1;

      let plain;
      try {
        plain = keyring.decrypt(row.contentEnc, recordAad(row));
      } catch {
        // Chave ausente, ficha adulterada ou AAD que nao confere: so o id vai para a lista.
        result.failedIds.push(row.id);
        continue;
      }
      if (kid === keyring.currentKid) {
        result.alreadyCurrent += 1;
        continue;
      }
      if (check) continue;

      const changed = await repository.swapContentEnc(db, {
        id: row.id,
        oldContentEnc: row.contentEnc,
        newContentEnc: keyring.encrypt(plain, recordAad(row)),
      });
      if (changed === 1) result.rekeyed += 1;
      else result.skipped += 1;
    }
  }

  if (!check && result.rekeyed > 0) {
    await recordAudit(db, {
      action: "anamnesis.records_rekeyed",
      details: { count: result.rekeyed },
      now,
    });
  }
  return result;
}

// Dados para o operador conferir ANTES de apagar: so a data da consulta e o titulo do modelo.
export async function describeRecord(db, id) {
  const row = await db.anamnesisRecord.findUnique({
    where: { id },
    select: { templateTitle: true, appointment: { select: { startsAt: true } } },
  });
  if (!row) throw new AppError(404, "NOT_FOUND", "Ficha não encontrada.");
  return {
    date: clinicDateOf(row.appointment.startsAt),
    time: clinicTimeOf(row.appointment.startsAt),
    templateTitle: row.templateTitle,
  };
}

// Eliminacao de UMA ficha por decisao juridica (D25): apaga a linha inteira e grava a auditoria na
// mesma transacao, so com ids (autor nulo = script).
export function deleteRecord({ db, id, now }) {
  return db.$transaction(async (tx) => {
    const row = await tx.anamnesisRecord.findUnique({ where: { id }, select: { appointmentId: true } });
    if (!row) throw new AppError(404, "NOT_FOUND", "Ficha não encontrada.");
    await tx.anamnesisRecord.delete({ where: { id } });
    await recordAudit(tx, {
      action: "anamnesis.record_deleted",
      entityId: id,
      details: { appointmentId: row.appointmentId },
      now,
    });
    return { appointmentId: row.appointmentId };
  });
}
