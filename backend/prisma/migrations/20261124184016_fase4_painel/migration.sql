-- AlterTable
ALTER TABLE `appointments` ADD COLUMN `anonymized_at` DATETIME(3) NULL,
    ADD COLUMN `created_by_staff_id` CHAR(36) NULL,
    ADD COLUMN `guest_name` VARCHAR(100) NULL,
    ADD COLUMN `guest_phone` VARCHAR(16) NULL,
    ADD COLUMN `source` ENUM('SITE', 'OFFSITE') NOT NULL DEFAULT 'SITE',
    MODIFY `patient_id` CHAR(36) NULL,
    MODIFY `status` ENUM('REQUESTED', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'PENDING_APPROVAL', 'NO_SHOW', 'DECLINED') NOT NULL DEFAULT 'REQUESTED';

-- AlterTable
ALTER TABLE `login_attempts` ADD COLUMN `scope` ENUM('LOGIN', 'RESET_REQUEST', 'STAFF_LOGIN', 'STAFF_REAUTH', 'STAFF_CODE_FAILURES') NOT NULL DEFAULT 'LOGIN';

-- AlterTable
ALTER TABLE `schedule_blocks` ADD COLUMN `created_by_staff_id` CHAR(36) NULL;

-- CreateTable
CREATE TABLE `staff_users` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `role` ENUM('OWNER', 'RECEPTION') NOT NULL,
    `is_owner` BOOLEAN NULL,
    `failed_logins_since_last_login` INTEGER NOT NULL DEFAULT 0,
    `password_hash` CHAR(60) NULL,
    `totp_secret_enc` VARCHAR(255) NULL,
    `totp_enabled_at` DATETIME(3) NULL,
    `totp_last_step` INTEGER NULL,
    `last_login_at` DATETIME(3) NULL,
    `disabled_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `staff_users_email_key`(`email`),
    UNIQUE INDEX `staff_users_is_owner_key`(`is_owner`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_sessions` (
    `id` CHAR(36) NOT NULL,
    `staff_user_id` CHAR(36) NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_seen_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `staff_sessions_token_hash_key`(`token_hash`),
    INDEX `staff_sessions_staff_user_id_created_at_idx`(`staff_user_id`, `created_at`),
    INDEX `staff_sessions_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_setup_tokens` (
    `staff_user_id` CHAR(36) NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `pending_totp_secret_enc` VARCHAR(255) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_by_staff_id` CHAR(36) NULL,

    UNIQUE INDEX `staff_setup_tokens_token_hash_key`(`token_hash`),
    INDEX `staff_setup_tokens_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`staff_user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `staff_recovery_codes` (
    `id` CHAR(36) NOT NULL,
    `staff_user_id` CHAR(36) NOT NULL,
    `code_hash` CHAR(64) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `staff_recovery_codes_staff_user_id_code_hash_key`(`staff_user_id`, `code_hash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `finance_entries` (
    `id` CHAR(36) NOT NULL,
    `kind` ENUM('INCOME', 'EXPENSE') NOT NULL,
    `amount_cents` INTEGER NOT NULL,
    `occurred_on` DATE NOT NULL,
    `category` VARCHAR(40) NULL,
    `description` VARCHAR(140) NULL,
    `appointment_id` CHAR(36) NULL,
    `marketing` BOOLEAN NOT NULL DEFAULT false,
    `created_by_staff_id` CHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `finance_entries_appointment_id_key`(`appointment_id`),
    INDEX `finance_entries_occurred_on_idx`(`occurred_on`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `appointment_ratings` (
    `appointment_id` CHAR(36) NOT NULL,
    `score` TINYINT UNSIGNED NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `appointment_ratings_created_at_idx`(`created_at`),
    PRIMARY KEY (`appointment_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_items` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `created_by_staff_id` CHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `stock_items_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_events` (
    `id` CHAR(36) NOT NULL,
    `stock_item_id` CHAR(36) NOT NULL,
    `kind` ENUM('RAN_OUT', 'RESTOCKED') NOT NULL,
    `occurred_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_by_staff_id` CHAR(36) NOT NULL,

    INDEX `stock_events_stock_item_id_occurred_at_idx`(`stock_item_id`, `occurred_at`),
    INDEX `stock_events_kind_occurred_at_idx`(`kind`, `occurred_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` CHAR(36) NOT NULL,
    `actor_staff_id` CHAR(36) NULL,
    `action` VARCHAR(48) NOT NULL,
    `entity_type` VARCHAR(32) NOT NULL,
    `entity_id` CHAR(36) NULL,
    `details` VARCHAR(500) NULL,
    `ip` VARCHAR(45) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `audit_logs_created_at_idx`(`created_at`),
    INDEX `audit_logs_entity_type_entity_id_idx`(`entity_type`, `entity_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `appointments_status_starts_at_idx` ON `appointments`(`status`, `starts_at`);

-- CreateIndex
CREATE INDEX `appointments_created_by_staff_id_status_idx` ON `appointments`(`created_by_staff_id`, `status`);

-- AddForeignKey
ALTER TABLE `schedule_blocks` ADD CONSTRAINT `schedule_blocks_created_by_staff_id_fkey` FOREIGN KEY (`created_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_created_by_staff_id_fkey` FOREIGN KEY (`created_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_sessions` ADD CONSTRAINT `staff_sessions_staff_user_id_fkey` FOREIGN KEY (`staff_user_id`) REFERENCES `staff_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_setup_tokens` ADD CONSTRAINT `staff_setup_tokens_staff_user_id_fkey` FOREIGN KEY (`staff_user_id`) REFERENCES `staff_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_setup_tokens` ADD CONSTRAINT `staff_setup_tokens_created_by_staff_id_fkey` FOREIGN KEY (`created_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `staff_recovery_codes` ADD CONSTRAINT `staff_recovery_codes_staff_user_id_fkey` FOREIGN KEY (`staff_user_id`) REFERENCES `staff_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finance_entries` ADD CONSTRAINT `finance_entries_appointment_id_fkey` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finance_entries` ADD CONSTRAINT `finance_entries_created_by_staff_id_fkey` FOREIGN KEY (`created_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `appointment_ratings` ADD CONSTRAINT `appointment_ratings_appointment_id_fkey` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_items` ADD CONSTRAINT `stock_items_created_by_staff_id_fkey` FOREIGN KEY (`created_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_events` ADD CONSTRAINT `stock_events_stock_item_id_fkey` FOREIGN KEY (`stock_item_id`) REFERENCES `stock_items`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_events` ADD CONSTRAINT `stock_events_created_by_staff_id_fkey` FOREIGN KEY (`created_by_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_actor_staff_id_fkey` FOREIGN KEY (`actor_staff_id`) REFERENCES `staff_users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
