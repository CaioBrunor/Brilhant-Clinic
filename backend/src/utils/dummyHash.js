import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { env } from "../config/env.js";

// Hash ficticio, com o mesmo custo dos hashes reais: o login de uma conta que nao existe (ou nao
// pode entrar) compara a senha com ele e gasta o mesmo tempo de bcrypt que o de uma conta real.
//
// E gerado no primeiro uso, nunca na importacao: um bcrypt.hash solto que ainda estiver rodando
// quando o Vitest encerra o worker no fim de um arquivo derruba o processo inteiro no Windows
// (0xC0000409). O servidor chama getDummyHash() ao iniciar, para o primeiro login de um e-mail
// inexistente nao demorar mais que os outros.
let pending;

export function getDummyHash() {
  pending ??= bcrypt.hash(randomBytes(16).toString("hex"), env.BCRYPT_COST);
  return pending;
}
