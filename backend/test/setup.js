// Executado antes de cada arquivo de teste, ANTES de qualquer import de src/.
// Garante que os testes nunca toquem o banco de desenvolvimento.
import { existsSync } from "node:fs";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) {
  throw new Error("TEST_DATABASE_URL nao definida. Veja backend/.env.example.");
}

const databaseName = new URL(testUrl).pathname.slice(1);
if (!databaseName.endsWith("_test")) {
  throw new Error(
    "Abortado: o banco de testes precisa terminar em _test (protecao contra apagar dados reais).",
  );
}

// Nenhum teste pode enviar e-mail de verdade, mesmo que o .env tenha um SMTP configurado: quem
// precisa de remetente injeta um falso em createApp({ mailer }).
for (const name of ["SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"]) {
  delete process.env[name];
}

process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = "test";
process.env.BCRYPT_COST = "4";
process.env.APP_ORIGIN = "http://localhost:5173";
// Chave fixa e descartavel dos testes; nao e a chave do .env.
process.env.AUTH_HMAC_KEY = "dGVzdC1rZXktZG8tYnJpbGhhbnQtY2xpbmljLXNvLXBhcmEtdGVzdGVz";
process.env.ADMIN_ORIGIN = "http://localhost:5174";
// Chave fixa e descartavel dos testes do painel (32 bytes, diferente da AUTH_HMAC_KEY).
process.env.ADMIN_TOTP_KEY = "se0BOB_h-FS4b7r1rHohjWf4rb6wFLg4jl6rhn41t2s";
// Chaveiro da anamnese dos testes: chave fixa e descartavel (e a lista de chaves publicas que a
// producao recusa, src/config/anamnesisKeys.js). Nada de ANAMNESIS_PREVIOUS_KEYS do .env.
process.env.ANAMNESIS_KEY = "4EGwdA3vQ8_eUqvGIB4ED2-dBfq0su5lIMdf0xL5vGw";
process.env.ANAMNESIS_KEY_ID = "k1";
delete process.env.ANAMNESIS_PREVIOUS_KEYS;
// Os scripts de retencao da auditoria nunca podem apontar para o banco de desenvolvimento.
process.env.AUDIT_RETENTION_DATABASE_URL = testUrl;
