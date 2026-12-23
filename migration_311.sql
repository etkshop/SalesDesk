-- Repeatable additive migration. Existing reminder history is preserved.
CREATE TABLE IF NOT EXISTS content_reminders (
 task_id BIGINT NOT NULL,
 due_date DATE NOT NULL,
 days_before TINYINT UNSIGNED NOT NULL,
 random_id INT NOT NULL,
 sent_at DATETIME NULL,
 PRIMARY KEY (task_id, due_date, days_before),
 UNIQUE KEY (random_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notification_delivery (
 id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
 event_key VARCHAR(120) CHARACTER SET ascii COLLATE ascii_bin NULL,
 kind VARCHAR(32) CHARACTER SET ascii NOT NULL,
 entity_id BIGINT NULL,
 random_id INT NOT NULL,
 status VARCHAR(16) CHARACTER SET ascii NOT NULL DEFAULT 'sending',
 attempts INT UNSIGNED NOT NULL DEFAULT 1,
 http_code SMALLINT UNSIGNED NOT NULL DEFAULT 0,
 vk_error INT NOT NULL DEFAULT 0,
 transport_code INT NOT NULL DEFAULT 0,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 attempted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 accepted_at DATETIME NULL,
 PRIMARY KEY (id),
 UNIQUE KEY event_key (event_key),
 KEY attempted_at (attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
