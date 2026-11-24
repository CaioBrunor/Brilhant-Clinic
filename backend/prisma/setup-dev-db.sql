-- Preparacao do banco LOCAL de desenvolvimento (MariaDB do XAMPP ou MySQL).
-- Executar uma unica vez, com um usuario administrador. Nao e uma migration.
-- Substitua __SENHA__ pela senha de DATABASE_URL em backend/.env.
-- Idempotente: nao apaga nada.

CREATE DATABASE IF NOT EXISTS brilhant_clinic
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS brilhant_clinic_test
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS brilhant_clinic_shadow
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'brilhant_app'@'localhost' IDENTIFIED BY '__SENHA__';

-- Acesso restrito aos tres bancos do projeto. ALL e necessario porque o mesmo
-- usuario roda as migrations (DDL); em producao, separar usuario de migration
-- e usuario de runtime.
GRANT ALL PRIVILEGES ON brilhant_clinic.*        TO 'brilhant_app'@'localhost';
GRANT ALL PRIVILEGES ON brilhant_clinic_test.*   TO 'brilhant_app'@'localhost';
GRANT ALL PRIVILEGES ON brilhant_clinic_shadow.* TO 'brilhant_app'@'localhost';
FLUSH PRIVILEGES;
