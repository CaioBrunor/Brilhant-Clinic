import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// O Prisma 7 nao carrega o .env sozinho. Variaveis ja definidas no ambiente
// (por exemplo, no CI) tem prioridade sobre as do arquivo.
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

// PRISMA_DB=test faz os comandos do Prisma (migrate deploy etc.) mirarem o banco de testes.
const url =
  process.env.PRISMA_DB === "test"
    ? process.env.TEST_DATABASE_URL
    : process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url,
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
