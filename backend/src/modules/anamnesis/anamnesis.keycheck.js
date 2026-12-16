import { AppError } from "../../utils/errors.js";
import { recordAad } from "./anamnesis.keyring.js";

// Verificacao das chaves na subida (17.5): decifra UMA ficha de amostra por kid presente no banco.
// Se alguma falhar (chave errada, ausente do ambiente ou ficha adulterada), as rotas da anamnese
// respondem 503 ANAMNESIS_UNAVAILABLE ate a correcao e o resto do painel funciona. O log diz so o kid
// e o NOME do erro. Sem ficha no banco, nao ha o que verificar.
//
// `ready()` roda a verificacao uma vez e guarda o resultado; se o proprio banco falhar (a consulta
// nao rodou), nada e guardado e a proxima chamada tenta de novo.
export function createKeyCheck({ keyring, loadSamples, logger }) {
  let pending = null;

  async function verify() {
    const samples = await loadSamples();
    let healthy = true;
    for (const sample of samples) {
      const kid = keyring.kidOf(sample.contentEnc);
      try {
        keyring.decrypt(sample.contentEnc, recordAad(sample));
      } catch (error) {
        healthy = false;
        logger.error("anamnesis_key_check_failed", { kid, errorName: error?.name });
      }
    }
    return healthy;
  }

  function ready() {
    pending ??= verify().catch((error) => {
      pending = null;
      throw error;
    });
    return pending;
  }

  // Inicia a verificacao ao subir o servidor, sem esperar. O erro do banco aqui nao derruba nada:
  // a primeira requisicao tenta de novo.
  function start() {
    ready().catch((error) => {
      logger.error("anamnesis_key_check_unavailable", { errorName: error?.name });
    });
  }

  // Middleware: 503 enquanto a verificacao nao passou.
  async function requireHealthyKeys(req, res, next) {
    try {
      if (!(await ready())) {
        return next(
          new AppError(503, "ANAMNESIS_UNAVAILABLE", "A anamnese está indisponível no momento. Avise o suporte."),
        );
      }
      next();
    } catch (error) {
      next(error);
    }
  }

  return { ready, start, requireHealthyKeys };
}
