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
