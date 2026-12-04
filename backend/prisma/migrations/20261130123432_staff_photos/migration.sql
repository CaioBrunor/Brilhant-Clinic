-- CreateTable
CREATE TABLE `staff_photos` (
    `staff_id` CHAR(36) NOT NULL,
    `data` MEDIUMBLOB NOT NULL,
    `mime_type` VARCHAR(20) NOT NULL,
    `byte_size` INTEGER NOT NULL,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`staff_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `staff_photos` ADD CONSTRAINT `staff_photos_staff_id_fkey` FOREIGN KEY (`staff_id`) REFERENCES `staff_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
