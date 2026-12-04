import bcrypt from "bcrypt";
import { env } from "../../config/env.js";
import {
  generateResetCode,
  hashLoginIdentifier,
  hashResetCode,
  hashResetRequestIdentifier,
  safeEqualHex,
} from "../../utils/crypto.js";
import { AppError } from "../../utils/errors.js";
import { validationError } from "../../utils/validate.js";
import { buildPasswordResetEmail } from "../notifications/passwordResetEmail.js";
import {
  MESSAGES,
  RESET_CODE_MAX_ATTEMPTS,
  RESET_CODE_TTL_MS,
  RESET_CODE_VALIDITY_MINUTES,
  RESET_REQUEST_LIMIT,
  isBlocked,
} from "./auth.policy.js";
import * as repository from "./auth.repository.js";
import { retryAfterSeconds } from "./auth.service.js";
import { isPasswordTooSimilar } from "./auth.validator.js";

// Quando a conta nao existe, a confirmacao faz as mesmas consultas com este "usuario" (um
// UUID v4 nunca e todo zero) e compara contra este hash, para o tempo de resposta e a
// resposta ficarem iguais aos de um codigo errado.
const NO_ACCOUNT_ID = "00000000-0000-0000-0000-000000000000";
const NO_CODE_HASH = "0".repeat(64);

const invalidCode = () => new AppError(400, "INVALID_RESET_CODE", MESSAGES.invalidResetCode);

// `mailer` e null quando o SMTP nao esta configurado; `background` roda trabalho depois da
// resposta (utils/background.js).
export function createPasswordResetService({ mailer, background }) {
  async function deliverCode(user, now) {
    const code = generateResetCode();
    await repository.saveResetCode({
      userId: user.id,
      codeHash: hashResetCode(user.id, code),
      now,
      expiresAt: new Date(now.getTime() + RESET_CODE_TTL_MS),
    });
    await mailer.send({
      to: user.email,
      ...buildPasswordResetEmail({ code, validityMinutes: RESET_CODE_VALIDITY_MINUTES }),
    });
  }

  // Pedido de codigo. A resposta e a mesma com e sem conta e sai antes de qualquer trabalho
  // que dependa de a conta existir: devolve (so para conta existente) uma funcao que gera,
  // grava e envia o codigo, e o controller a chama DEPOIS de responder. Se gravar ou enviar
  // falhar, vai para o log e a resposta, que ja saiu, continua a mesma.
  async function requestReset(email) {
    // Sem SMTP nao ha como entregar o codigo: avisa, igual para qualquer e-mail.
    if (!mailer) throw new AppError(503, "MAIL_UNAVAILABLE", MESSAGES.mailUnavailable);

    const now = new Date();
    // Conta o pedido (exista a conta ou nao) antes de tudo: nao revela quem tem cadastro.
    const attempt = await repository.registerAttempt(
      hashResetRequestIdentifier(email),
      now,
      RESET_REQUEST_LIMIT,
      "RESET_REQUEST",
    );
    if (isBlocked(attempt, RESET_REQUEST_LIMIT)) {
      throw new AppError(429, "TOO_MANY_ATTEMPTS", MESSAGES.tooManyAttempts, {
        headers: { "Retry-After": String(retryAfterSeconds(attempt.lockedUntil, now)) },
      });
    }

    const found = await repository.findPublicUserByEmail(email);
    // Igualdade exata, nao a do banco (mesma defesa do login contra a colacao _ci).
    const user = found?.email === email ? found : undefined;
    if (!user) return undefined;

    return () => background.run("password_reset_delivery_failed", () => deliverCode(user, now));
  }

  // Confirmacao: codigo certo troca a senha. Toda falha de codigo (errado, vencido, ja usado,
  // sem pedido ou e-mail sem conta) e o mesmo 400.
  async function confirmReset({ email, code, password }) {
    const now = new Date();
    const found = await repository.findPublicUserByEmail(email);
    const user = found?.email === email ? found : undefined;
    const userId = user?.id ?? NO_ACCOUNT_ID;

    // Gasta uma tentativa ANTES de comparar (palpites paralelos nao passam do limite) e
    // compara em tempo constante. Sem conta ou sem codigo ativo, as consultas e a comparacao
    // rodam do mesmo jeito, contra valores que nunca coincidem.
    const claimed = await repository.claimResetAttempt(userId, now, RESET_CODE_MAX_ATTEMPTS);
    const matches = safeEqualHex(hashResetCode(userId, code), claimed?.codeHash ?? NO_CODE_HASH);
    if (!claimed || !matches) {
      // Quem gastou a ultima tentativa apaga o codigo. Para os demais, o DELETE nao acerta nada.
      await repository.deleteResetCodeIfExhausted(
        claimed ? userId : NO_ACCOUNT_ID,
        RESET_CODE_MAX_ATTEMPTS,
      );
      throw invalidCode();
    }

    // So aqui, com o codigo ja aceito: antes disso, responder 422 revelaria que a conta existe.
    // O codigo nao e consumido, e a tentativa gasta e devolvida (so palpite errado conta).
    if (isPasswordTooSimilar(password, user)) {
      await repository.refundResetAttempt(userId);
      throw validationError("password", MESSAGES.passwordSimilar);
    }

    const passwordHash = await bcrypt.hash(password, env.BCRYPT_COST);
    const changed = await repository.completePasswordReset({
      userId,
      codeHash: claimed.codeHash,
      passwordHash,
      loginIdentifier: hashLoginIdentifier(email),
      now,
    });
    // Outra requisicao paralela com o mesmo codigo venceu a disputa: uso unico.
    if (!changed) throw invalidCode();
  }

  return { requestReset, confirmReset };
}
