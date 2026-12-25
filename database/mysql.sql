-- SEO Discover Tool: MySQL/MariaDB schema, import into the existing seodiscovertool database.
-- No passwords or real user data are included. Existing tables are not dropped.
SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    email VARCHAR(254) NOT NULL,
    name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NULL,
    google_sub VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NULL,
    verified TINYINT NOT NULL DEFAULT 0,
    approved TINYINT NOT NULL DEFAULT 0,
    plan VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'free',
    blocked TINYINT NOT NULL DEFAULT 0,
    marketing TINYINT NOT NULL DEFAULT 0,
    created VARCHAR(35) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    verify_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
    verify_until BIGINT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY users_email (email),
    UNIQUE KEY users_google_sub (google_sub),
    KEY users_created (created),
    KEY users_cohort (plan,approved,blocked,verified),
    KEY users_verify (verify_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `usage` (
    user_id BIGINT UNSIGNED NOT NULL,
    day DATE NOT NULL,
    queries BIGINT NOT NULL DEFAULT 0,
    micros BIGINT NOT NULL DEFAULT 0,
    free_micros BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id,day),
    KEY usage_day (day),
    CONSTRAINT sdt_usage_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_limits (
    bucket CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    hits BIGINT NOT NULL,
    expires BIGINT NOT NULL,
    PRIMARY KEY (bucket),
    KEY auth_limits_expires (expires)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pro_interest (
    user_id BIGINT UNSIGNED NOT NULL,
    requested_at VARCHAR(35) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    PRIMARY KEY (user_id),
    CONSTRAINT sdt_pro_interest_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS guest_quota (
    bucket VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    queries BIGINT NOT NULL DEFAULT 0,
    expires BIGINT NOT NULL,
    PRIMARY KEY (bucket),
    KEY guest_quota_expires (expires)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS guest_spend (
    day DATE NOT NULL,
    micros BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS visitors (
    visitor CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    ip VARCHAR(45) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    country CHAR(2) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT '',
    user_id BIGINT UNSIGNED NULL,
    first_seen BIGINT NOT NULL,
    last_seen BIGINT NOT NULL,
    path VARCHAR(200) NOT NULL,
    views BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (visitor),
    KEY visitors_last_seen (last_seen),
    KEY visitors_user_id (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS visitor_days (
    day DATE NOT NULL,
    visitor CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    country CHAR(2) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT '',
    views BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (day,visitor),
    KEY visitor_days_visitor (visitor),
    KEY visitor_days_country (day,country)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_activity (
    user_id BIGINT UNSIGNED NOT NULL,
    last_seen BIGINT NOT NULL,
    PRIMARY KEY (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS schema_migrations (
    migration_key VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    completed_at VARCHAR(35) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    PRIMARY KEY (migration_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Private, shared research cache. No user credentials or raw API tasks are stored.
-- Safe to import repeatedly into seodiscovertool.
CREATE TABLE IF NOT EXISTS search_cache (
    cache_type VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    cache_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    payload MEDIUMBLOB NOT NULL,
    stored_bytes INT UNSIGNED NOT NULL,
    stored_at BIGINT UNSIGNED NOT NULL,
    expires_at BIGINT UNSIGNED NOT NULL,
    last_hit_at BIGINT UNSIGNED NOT NULL DEFAULT 0,
    hits BIGINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (cache_type,cache_key),
    KEY cache_expiry (expires_at),
    KEY cache_stored (stored_at),
    KEY cache_eviction (expires_at,last_hit_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Aggregated tool analytics: no search terms, IP addresses or user identity.
CREATE TABLE IF NOT EXISTS tool_usage_daily (
    day DATE NOT NULL,
    tool VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    plan VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    requests BIGINT UNSIGNED NOT NULL DEFAULT 0,
    provider_calls BIGINT UNSIGNED NOT NULL DEFAULT 0,
    cache_reports BIGINT UNSIGNED NOT NULL DEFAULT 0,
    cache_sections BIGINT UNSIGNED NOT NULL DEFAULT 0,
    errors BIGINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (day,tool,plan)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Paddle Billing: records separated by environment; no card data.
CREATE TABLE IF NOT EXISTS paddle_orders (
    reference CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    environment VARCHAR(8) NOT NULL,
    price_id VARCHAR(32) NOT NULL,
    status VARCHAR(16) NOT NULL,
    transaction_id VARCHAR(32) NULL,
    subscription_id VARCHAR(32) NULL,
    customer_id VARCHAR(32) NULL,
    subscription_status VARCHAR(16) NULL,
    paid_until BIGINT NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    UNIQUE KEY paddle_order_transaction (environment,transaction_id),
    UNIQUE KEY paddle_order_subscription (environment,subscription_id),
    KEY paddle_user (user_id,environment,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS paddle_receipts (
    transaction_id VARCHAR(32) NOT NULL,
    environment VARCHAR(8) NOT NULL,
    order_reference CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    paid_until BIGINT NOT NULL,
    PRIMARY KEY (environment,transaction_id),
    KEY paddle_receipt_order (order_reference)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS paddle_revocations (
    environment VARCHAR(8) NOT NULL,
    transaction_id VARCHAR(32) NOT NULL,
    PRIMARY KEY (environment,transaction_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
