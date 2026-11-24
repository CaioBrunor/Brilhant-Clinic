import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { buildConnectionConfig } from "./connection.js";

// Em testes, o ambiente define DATABASE_URL apontando para o banco de testes.
const adapter = new PrismaMariaDb(buildConnectionConfig(process.env));

export const prisma = new PrismaClient({ adapter });
