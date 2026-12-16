-- Estoque com quantidade, 2026-12-13 (docs/painel-administrativo.md, secao 18.2). So aditiva: ADD COLUMN
-- nula ou com padrao, o MODIFY do enum stock_events.kind que so ACRESCENTA valores no fim (INITIAL,
-- CONSUMPTION, CORRECTION; os existentes e a ordem nao mudam), um CREATE TABLE, um indice unico e
-- chaves estrangeiras. Nenhum dado e apagado ou alterado: os produtos que ja existem ficam com
-- quantity 0, unit 'unidade', sem valor e quantity_known = false (a tela mostra "Conferir
-- quantidade"), e os registros RAN_OUT e RESTOCKED antigos ficam como historico, sem quantidade.

-- AlterTable
ALTER TABLE `stock_events` ADD COLUMN `appointment_id` CHAR(36) NULL,
    ADD COLUMN `balance_after` INTEGER NULL,
    ADD COLUMN `quantity_delta` INTEGER NULL,
    ADD COLUMN `reason` VARCHAR(16) NULL,
    ADD COLUMN `service_id` CHAR(36) NULL,
    ADD COLUMN `shortfall` INTEGER NULL,
    MODIFY `kind` ENUM('RAN_OUT', 'RESTOCKED', 'INITIAL', 'CONSUMPTION', 'CORRECTION') NOT NULL;

-- AlterTable
ALTER TABLE `stock_items` ADD COLUMN `quantity` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `quantity_known` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `unit` VARCHAR(16) NOT NULL DEFAULT 'unidade',
    ADD COLUMN `unit_price_cents` INTEGER NULL;

-- CreateTable
CREATE TABLE `service_stock_usages` (
    `service_id` CHAR(36) NOT NULL,
    `stock_item_id` CHAR(36) NOT NULL,
    `per_appointment` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `service_stock_usages_stock_item_id_idx`(`stock_item_id`),
    PRIMARY KEY (`service_id`, `stock_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `stock_events_appointment_id_stock_item_id_key` ON `stock_events`(`appointment_id`, `stock_item_id`);

-- AddForeignKey
ALTER TABLE `stock_events` ADD CONSTRAINT `stock_events_appointment_id_fkey` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_events` ADD CONSTRAINT `stock_events_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_stock_usages` ADD CONSTRAINT `service_stock_usages_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `service_stock_usages` ADD CONSTRAINT `service_stock_usages_stock_item_id_fkey` FOREIGN KEY (`stock_item_id`) REFERENCES `stock_items`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
