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
