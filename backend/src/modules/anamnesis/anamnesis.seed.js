import { BUILTIN_TEMPLATES } from "./anamnesis.builtin.js";
import { serializeQuestions, titleSchema } from "./anamnesis.questions.js";

// Grava os modelos prontos (idempotente pela builtin_key). `db` = prisma (o seed) ou o cliente de teste.
//  - nao existe: cria EM USO e PROVISORIO (sem revisao), versao 1;
//  - igual ao que ja esta no banco: nao mexe em nada (nem versao, nem revisao, nem "em uso");
//  - texto mudou no codigo: sobe a versao e zera a revisao (texto novo, revisao nova), sem mexer em
//    "em uso" (se a proprietaria ocultou, continua oculto).
// Devolve { created, updated, unchanged } (contagens, sem texto).
export async function syncBuiltinTemplates(db) {
  const result = { created: 0, updated: 0, unchanged: 0 };

  for (const template of BUILTIN_TEMPLATES) {
    const title = titleSchema.parse(template.title);
    const questions = serializeQuestions(template.questions);
    const current = await db.anamnesisTemplate.findUnique({ where: { builtinKey: template.builtinKey } });

    if (!current) {
      await db.anamnesisTemplate.create({ data: { builtinKey: template.builtinKey, title, questions } });
      result.created += 1;
    } else if (current.title !== title || current.questions !== questions) {
      await db.anamnesisTemplate.update({
        where: { id: current.id },
        data: { title, questions, version: { increment: 1 }, reviewedAt: null, reviewedByStaffId: null },
      });
      result.updated += 1;
    } else {
      result.unchanged += 1;
    }
  }
  return result;
}
