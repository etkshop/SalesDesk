CREATE TABLE IF NOT EXISTS content_reminders (
 task_id BIGINT NOT NULL,
 due_date DATE NOT NULL,
 days_before TINYINT UNSIGNED NOT NULL,
 random_id INT NOT NULL,
 sent_at DATETIME NULL,
 PRIMARY KEY (task_id, due_date, days_before),
 UNIQUE KEY (random_id)
) ENGINE=InnoDB;
