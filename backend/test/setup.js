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
