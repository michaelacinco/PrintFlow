-- MySQL 8.0.16+ schema for the current PrintFlow application.
-- This is an optional relational schema; the running website continues to use MongoDB.
-- No user or business records are inserted by this script.

CREATE DATABASE IF NOT EXISTS `printflow`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE `printflow`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` varchar(64) NOT NULL,
  `name` varchar(80) NOT NULL,
  `email` varchar(254) NOT NULL,
  `username` varchar(30) NOT NULL,
  `phone` varchar(30) NOT NULL DEFAULT '',
  `password_hash` varchar(255) NOT NULL,
  `role` enum('admin', 'staff', 'customer') NOT NULL,
  `verified` tinyint(1) NOT NULL DEFAULT 0,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `font_size` tinyint unsigned NOT NULL DEFAULT 16,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  UNIQUE KEY `uq_users_username` (`username`),
  KEY `idx_users_role_active` (`role`, `active`),
  CONSTRAINT `chk_users_verified` CHECK (`verified` IN (0, 1)),
  CONSTRAINT `chk_users_active` CHECK (`active` IN (0, 1)),
  CONSTRAINT `chk_users_font_size` CHECK (`font_size` IN (14, 16, 18, 20))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `customers` (
  `id` varchar(64) NOT NULL,
  `name` varchar(120) NOT NULL,
  `contact` varchar(254) NOT NULL,
  `phone` varchar(30) DEFAULT NULL,
  `orders` int NOT NULL DEFAULT 0,
  `last_order_label` varchar(50) DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'Active',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_customers_contact` (`contact`),
  KEY `idx_customers_name` (`name`),
  KEY `idx_customers_status` (`status`),
  CONSTRAINT `chk_customers_orders` CHECK (`orders` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `inventory` (
  `id` varchar(64) NOT NULL,
  `name` varchar(120) NOT NULL,
  `category` varchar(80) DEFAULT NULL,
  `stock` decimal(12,2) NOT NULL DEFAULT 0.00,
  `capacity` decimal(12,2) NOT NULL,
  `unit` varchar(30) DEFAULT NULL,
  `unit_cost` decimal(12,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `idx_inventory_name` (`name`),
  KEY `idx_inventory_category` (`category`),
  CONSTRAINT `chk_inventory_stock` CHECK (`stock` >= 0),
  CONSTRAINT `chk_inventory_capacity` CHECK (`capacity` > 0),
  CONSTRAINT `chk_inventory_unit_cost` CHECK (`unit_cost` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `rates` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `price` decimal(12,2) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rates_name` (`name`),
  CONSTRAINT `chk_rates_price` CHECK (`price` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- The current UI has one business-settings object; service rates live in `rates`.
CREATE TABLE IF NOT EXISTS `settings` (
  `id` tinyint unsigned NOT NULL DEFAULT 1,
  `business_name` varchar(160) NOT NULL,
  `owner` varchar(120) NOT NULL,
  `currency` varchar(80) NOT NULL,
  `timezone` varchar(80) NOT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `chk_settings_singleton` CHECK (`id` = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `orders` (
  `id` varchar(32) NOT NULL,
  `customer` varchar(120) NOT NULL,
  `customer_email` varchar(254) DEFAULT NULL,
  `item` text NOT NULL,
  `due` date DEFAULT NULL,
  `status` varchar(30) NOT NULL DEFAULT 'Pending',
  `amount` decimal(12,2) NOT NULL DEFAULT 0.00,
  `stock_id` varchar(64) DEFAULT NULL,
  `quantity` int NOT NULL DEFAULT 1,
  `payment_method` enum('Cash', 'GCash') NOT NULL DEFAULT 'Cash',
  `payment_status` enum('Unpaid', 'Paid') NOT NULL DEFAULT 'Unpaid',
  `file_id` varchar(32) DEFAULT NULL,
  `file_name` varchar(255) DEFAULT NULL,
  `file_type` varchar(100) DEFAULT NULL,
  `file_size` bigint DEFAULT NULL,
  `completed_at` date DEFAULT NULL,
  `paid_at` date DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_orders_customer_email` (`customer_email`),
  KEY `idx_orders_status` (`status`),
  KEY `idx_orders_due` (`due`),
  KEY `idx_orders_stock_id` (`stock_id`),
  CONSTRAINT `fk_orders_inventory`
    FOREIGN KEY (`stock_id`) REFERENCES `inventory` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_orders_amount` CHECK (`amount` >= 0),
  CONSTRAINT `chk_orders_quantity` CHECK (`quantity` > 0),
  CONSTRAINT `chk_orders_file_size` CHECK (`file_size` IS NULL OR `file_size` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `sales` (
  `id` varchar(64) NOT NULL,
  `name` varchar(255) NOT NULL,
  `sale_date` date NOT NULL,
  `amount` decimal(12,2) NOT NULL DEFAULT 0.00,
  `type` enum('Sale', 'Waste') NOT NULL DEFAULT 'Sale',
  `order_id` varchar(32) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_sales_sale_date` (`sale_date`),
  KEY `idx_sales_order_id` (`order_id`),
  KEY `idx_sales_type` (`type`),
  CONSTRAINT `fk_sales_order`
    FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT `chk_sales_amount` CHECK (`amount` >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- MongoDB's nested actor/target fields are flattened into relational columns.
CREATE TABLE IF NOT EXISTS `activity_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `actor_id` varchar(64) DEFAULT NULL,
  `actor_email` varchar(254) DEFAULT NULL,
  `actor_role` varchar(20) DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `target_id` varchar(64) DEFAULT NULL,
  `target_email` varchar(254) DEFAULT NULL,
  `changed_fields` json DEFAULT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_activity_actor_id` (`actor_id`),
  KEY `idx_activity_target_id` (`target_id`),
  KEY `idx_activity_created_at` (`created_at`),
  KEY `idx_activity_action` (`action`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
