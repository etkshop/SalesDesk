<?php
// Additive, repeatable migrations; never remove existing data.
final class Migrations {
    public static function run(): void {
        $db = Database::getInstance();
        $columns = [
            ['songs','lyrics','MEDIUMTEXT NULL'],
            ['users','stage_mode',"VARCHAR(12) NOT NULL DEFAULT 'chords'"],
            ['users','stage_font','INT NOT NULL DEFAULT 24']
        ];
        foreach ($columns as [$table,$column,$definition]) {
            try {
                $exists = $db->fetchOne('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?', [$table,$column]);
                if (!$exists) {
                    try { $db->query("ALTER TABLE `$table` ADD COLUMN `$column` $definition"); }
                    catch (PDOException $e) { if ((int)($e->errorInfo[1] ?? 0) !== 1060) throw $e; }
                    error_log('[Migration 240] ensured '.$table.'.'.$column);
                }
            } catch (Throwable $e) { error_log('[Migration 240] '.$table.'.'.$column.': '.$e->getMessage()); }
        }
    }
}
