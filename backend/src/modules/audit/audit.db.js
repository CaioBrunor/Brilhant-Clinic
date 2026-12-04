import { prisma } from "../../database/prisma.js";

// Cliente da aplicacao, so para a LEITURA da auditoria (GET /api/admin/audit). Fica fora do
// repository porque o script de retencao importa o repository/service SEM a conexao da aplicacao
// (ele usa o usuario de banco proprio, AUDIT_RETENTION_DATABASE_URL).
export const auditReadDb = prisma;
