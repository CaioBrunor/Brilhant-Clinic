import { readFileSync } from "node:fs";

// Monta a configuracao do adaptador MariaDB a partir do ambiente. O Prisma nao le a URL do
// adaptador sozinho, entao ela e decomposta aqui, e TLS e repassado explicitamente.
//
//   DATABASE_SSL=true            liga TLS com verificacao do certificado do servidor
//   DATABASE_SSL_CA_FILE=<caminho>  CA (PEM) opcional, para servidores com CA propria
//
// Desligado por padrao: o banco local de desenvolvimento nao usa TLS.
export function buildConnectionConfig(environment) {
  const databaseUrl = environment.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL nao definida. Veja backend/.env.example.");
  }

  const sslFlag = environment.DATABASE_SSL;
  if (sslFlag !== undefined && sslFlag !== "true" && sslFlag !== "false") {
    throw new Error('DATABASE_SSL deve ser "true" ou "false".');
  }
  const useSsl = sslFlag === "true";
  const caFile = environment.DATABASE_SSL_CA_FILE;
  if (caFile && !useSsl) {
    throw new Error("DATABASE_SSL_CA_FILE exige DATABASE_SSL=true.");
  }

  const url = new URL(databaseUrl);
  const config = {
    host: url.hostname,
    port: Number(url.port) || 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.slice(1),
    connectionLimit: 10,
    // Datas sao gravadas e lidas em UTC. A apresentacao em America/Fortaleza
    // e feita fora do banco (ver docs/banco-de-dados.md).
    timezone: "Z",
    initSql: "SET time_zone = '+00:00'",
  };

  if (useSsl) {
    config.ssl = { rejectUnauthorized: true };
    if (caFile) config.ssl.ca = readFileSync(caFile, "utf8");
  }
  return config;
}
