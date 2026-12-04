import { readFileSync } from "node:fs";

// Mesmo conjunto do padrao do MySQL 8 (todos aceitos pelo MariaDB). O modo estrito e o que importa
// aqui; o ONLY_FULL_GROUP_BY pega cedo consultas de agregacao que o MySQL 8 recusaria.
export const SQL_MODE = [
  "ONLY_FULL_GROUP_BY",
  "STRICT_TRANS_TABLES",
  "NO_ZERO_IN_DATE",
  "NO_ZERO_DATE",
  "ERROR_FOR_DIVISION_BY_ZERO",
  "NO_ENGINE_SUBSTITUTION",
].join(",");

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
    // Cada conexao do pool: fuso UTC e modo estrito de SQL. O MariaDB do XAMPP vem sem modo
    // estrito (corta texto longo e troca numero fora da faixa em silencio); o MySQL 8 de producao
    // da erro. Ligar na sessao faz o desenvolvimento e os testes se comportarem como a producao,
    // sem mexer na configuracao do servidor (my.ini).
    initSql: `SET time_zone = '+00:00', sql_mode = '${SQL_MODE}'`,
  };

  if (useSsl) {
    config.ssl = { rejectUnauthorized: true };
    if (caFile) config.ssl.ca = readFileSync(caFile, "utf8");
  }
  return config;
}
