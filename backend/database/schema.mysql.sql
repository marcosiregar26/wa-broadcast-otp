CREATE DATABASE IF NOT EXISTS `wa_broadcast_bot`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `wa_broadcast_bot`;

CREATE TABLE IF NOT EXISTS `wa_sessions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `phone_number` VARCHAR(32) NOT NULL UNIQUE,
  `display_name` VARCHAR(120) NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'ready',
  `last_connected_at` BIGINT NOT NULL,
  `created_at` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `groups` (
  `id` VARCHAR(128) PRIMARY KEY,
  `name` VARCHAR(255) NOT NULL,
  `participants_count` INT NOT NULL DEFAULT 0,
  `is_announce_only` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `broadcasts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `session_id` INT NULL,
  `message` TEXT NOT NULL,
  `delay_ms` INT NOT NULL DEFAULT 3000,
  `total_groups` INT NOT NULL DEFAULT 0,
  `success_count` INT NOT NULL DEFAULT 0,
  `failed_count` INT NOT NULL DEFAULT 0,
  `status` VARCHAR(32) NOT NULL DEFAULT 'processing',
  `created_at` BIGINT NOT NULL,
  `completed_at` BIGINT NULL,
  CONSTRAINT `fk_broadcasts_session`
    FOREIGN KEY (`session_id`) REFERENCES `wa_sessions`(`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `broadcast_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `broadcast_id` INT NOT NULL,
  `group_id` VARCHAR(128) NOT NULL,
  `group_name` VARCHAR(255) NOT NULL,
  `status` VARCHAR(32) NOT NULL,
  `error_message` TEXT NULL,
  `sent_at` BIGINT NOT NULL,
  INDEX `idx_broadcast_logs_broadcast_id` (`broadcast_id`),
  CONSTRAINT `fk_logs_broadcast`
    FOREIGN KEY (`broadcast_id`) REFERENCES `broadcasts`(`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_logs_group`
    FOREIGN KEY (`group_id`) REFERENCES `groups`(`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `otp_requests` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `session_id` INT NULL,
  `phone` VARCHAR(32) NOT NULL,
  `code` VARCHAR(16) NULL,
  `message` TEXT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'sent',
  `error_message` TEXT NULL,
  `expires_at` BIGINT NULL,
  `verified_at` BIGINT NULL,
  `created_at` BIGINT NOT NULL,
  INDEX `idx_otp_requests_phone_created` (`phone`, `created_at`),
  CONSTRAINT `fk_otp_session`
    FOREIGN KEY (`session_id`) REFERENCES `wa_sessions`(`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_profiles` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(100) NOT NULL UNIQUE,
  `role` VARCHAR(100) NOT NULL DEFAULT 'Super Admin',
  `email` VARCHAR(190) NOT NULL DEFAULT 'admin@stbhinneka.ac.id',
  `institution` VARCHAR(255) NOT NULL DEFAULT 'Universitas Satya Terra Bhinneka',
  `bio` TEXT NULL,
  `avatar_url` LONGTEXT NULL,
  `created_at` BIGINT NOT NULL,
  `updated_at` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `contacts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `phone` VARCHAR(32) NOT NULL UNIQUE,
  `name` VARCHAR(255) NOT NULL DEFAULT '',
  `created_at` BIGINT NOT NULL,
  `updated_at` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
