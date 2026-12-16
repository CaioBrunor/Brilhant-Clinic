-- Ampliacao de 2026-12-07 (docs/painel-administrativo.md, secao 17.7). So aditiva: CREATE TABLE,
-- ADD COLUMN nula ou com padrao, indice, chaves estrangeiras e o INSERT de preenchimento no fim.
-- Nenhum dado existente e apagado ou alterado.

-- AlterTable
ALTER TABLE `appointments` ADD COLUMN `face_regions_deferred` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `finance_entries` ADD COLUMN `fixed_expense_id` CHAR(36) NULL,
    ADD COLUMN `fixed_month` DATE NULL;

-- CreateTable
CREATE TABLE `staff_permission_grants` (
    `staff_user_id` CHAR(36) NOT NULL,
    `permission` VARCHAR(40) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`staff_user_id`, `permission`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fixed_expenses` (
    `id` CHAR(36) NOT NULL,
    `category` VARCHAR(40) NOT NULL,
    `description` VARCHAR(140) NULL,
    `amount_cents` INTEGER NOT NULL,
    `day_of_month` TINYINT UNSIGNED NOT NULL,
    `start_month` DATE NOT NULL,
    `end_month` DATE NULL,
    `marketing` BOOLEAN NOT NULL DEFAULT false,
    `created_by_staff_id` CHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `service_face_regions` (
    `service_id` CHAR(36) NOT NULL,
    `region_key` VARCHAR(32) NOT NULL,
    `price_cents` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`service_id`, `region_key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `appointment_face_regions` (
    `appointment_id` CHAR(36) NOT NULL,
    `region_key` VARCHAR(32) NOT NULL,
    `price_cents` INTEGER NULL,

    PRIMARY KEY (`appointment_id`, `region_key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `anamnesis_templates` (
    `id` CHAR(36) NOT NULL,
    `builtin_key` VARCHAR(40) NULL,
    `title` VARCHAR(80) NOT NULL,
    `questions` TEXT NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `reviewed_at` DATETIME(3) NULL,
    `reviewed_by_staff_id` CHAR(36) NULL,
    `created_by_staff_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `anamnesis_templates_builtin_key_key`(`builtin_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `anamnesis_records` (
    `id` CHAR(36) NOT NULL,
    `appointment_id` CHAR(36) NOT NULL,
    `template_id` CHAR(36) NOT NULL,
    `template_title` VARCHAR(80) NOT NULL,
    `content_enc` MEDIUMTEXT NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `created_by_staff_id` CHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `edited_by_staff_id` CHAR(36) NULL,
    `edited_at` DATETIME(3) NULL,

    INDEX `anamnesis_records_template_id_idx`(`template_id`),
    UNIQUE INDEX `anamnesis_records_appointment_id_template_id_key`(`appointment_id`, `template_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `finance_entries_fixed_expense_id_fixed_month_key` ON `finance_entries`(`fixed_expense_id`, `fixed_month`);

-- AddForeignKey
ALTER TABLE `finance_entries` ADD CONSTRAINT `finance_entries_fixed_expense_id_fkey` FOREIGN KEY (`fixed_expense_id`) REFERENCES `fixed_expenses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_permission_grants` ADD CONSTRAINT `staff_permission_grants_staff_user_id_fkey` FOREIGN KEY (`staff_user_id`) REFERENCES `staff_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fixed_expenses` ADD CONSTRAINT `fixed_expenses_created_by_staff_id_fkey` FOREIGN KEY (`created_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_face_regions` ADD CONSTRAINT `service_face_regions_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `appointment_face_regions` ADD CONSTRAINT `appointment_face_regions_appointment_id_fkey` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `anamnesis_templates` ADD CONSTRAINT `anamnesis_templates_reviewed_by_staff_id_fkey` FOREIGN KEY (`reviewed_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `anamnesis_templates` ADD CONSTRAINT `anamnesis_templates_created_by_staff_id_fkey` FOREIGN KEY (`created_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `anamnesis_records` ADD CONSTRAINT `anamnesis_records_appointment_id_fkey` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `anamnesis_records` ADD CONSTRAINT `anamnesis_records_template_id_fkey` FOREIGN KEY (`template_id`) REFERENCES `anamnesis_templates`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `anamnesis_records` ADD CONSTRAINT `anamnesis_records_created_by_staff_id_fkey` FOREIGN KEY (`created_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `anamnesis_records` ADD CONSTRAINT `anamnesis_records_edited_by_staff_id_fkey` FOREIGN KEY (`edited_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Preenchimento (unico dado gravado): cada conta de recepcao que ja existe recebe as seis liberacoes
-- que a recepcao tem hoje, para que nada mude para ninguem. As duas de anamnese ficam desligadas.
-- Os modelos de anamnese NAO entram aqui: sao gravados pelo prisma/seed.js.
INSERT INTO `staff_permission_grants` (`staff_user_id`, `permission`, `created_at`)
SELECT `id`, 'requests.review', CURRENT_TIMESTAMP(3) FROM `staff_users` WHERE `role` = 'RECEPTION';

INSERT INTO `staff_permission_grants` (`staff_user_id`, `permission`, `created_at`)
SELECT `id`, 'offsite.create', CURRENT_TIMESTAMP(3) FROM `staff_users` WHERE `role` = 'RECEPTION';

INSERT INTO `staff_permission_grants` (`staff_user_id`, `permission`, `created_at`)
SELECT `id`, 'outcome.mark', CURRENT_TIMESTAMP(3) FROM `staff_users` WHERE `role` = 'RECEPTION';

INSERT INTO `staff_permission_grants` (`staff_user_id`, `permission`, `created_at`)
SELECT `id`, 'blocks.manage', CURRENT_TIMESTAMP(3) FROM `staff_users` WHERE `role` = 'RECEPTION';

INSERT INTO `staff_permission_grants` (`staff_user_id`, `permission`, `created_at`)
SELECT `id`, 'stock.manage', CURRENT_TIMESTAMP(3) FROM `staff_users` WHERE `role` = 'RECEPTION';

INSERT INTO `staff_permission_grants` (`staff_user_id`, `permission`, `created_at`)
SELECT `id`, 'indicators.view', CURRENT_TIMESTAMP(3) FROM `staff_users` WHERE `role` = 'RECEPTION';
