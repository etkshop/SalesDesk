<?php
// models/Concert.php

class Concert {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance();
    }

    public function list(): array {
        return $this->db->fetchAll("
            SELECT c.*,
                s.name AS setlist_name,
                (SELECT COUNT(*) FROM setlist_songs WHERE setlist_id = c.setlist_id) AS song_count,
                (SELECT COUNT(*) FROM content WHERE concert_id = c.id) AS task_count,
                (SELECT COUNT(*) FROM content WHERE concert_id = c.id AND is_done = 0 AND stage <> 'published') AS pending_task_count
            FROM concerts c
            LEFT JOIN setlists s ON s.id = c.setlist_id
            ORDER BY c.date ASC, c.time ASC, c.id ASC
        ");
    }

    public function add(array $data): int {
        $this->db->query(
    "INSERT INTO concerts
     (name, date, time, soundcheck_time, fee, contacts, comment, setlist_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
        $data['name'],
        $data['date'],
        ($data['time'] ?? '') ?: null,
        ($data['soundcheck_time'] ?? '') ?: null,
        $data['fee'] ?? '',
        $data['contacts'] ?? '',
        $data['comment'] ?? '',
        !empty($data['template_id']) ? (int) $data['template_id'] : null,
        (int) ($data['status'] ?? 0),
    ]
);
        return (int) $this->db->lastInsertId();
    }

    public function update(int $id, array $data): void {
        $this->db->query(
    "UPDATE concerts
     SET name=?, date=?, time=?, soundcheck_time=?,
         fee=?, contacts=?, comment=?, setlist_id=?, status=?
     WHERE id=?",
    [
        $data['name'],
        $data['date'],
        ($data['time'] ?? '') ?: null,
        ($data['soundcheck_time'] ?? '') ?: null,
        $data['fee'] ?? '',
        $data['contacts'] ?? '',
        $data['comment'] ?? '',
        !empty($data['template_id']) ? (int) $data['template_id'] : null,
        (int) ($data['status'] ?? 0),
        $id,
    ]
);
    }

    public function delete(int $id): ?array {
        $concert = $this->db->fetchOne("SELECT name, date, time FROM concerts WHERE id = ?", [$id]);
        if ($concert) {
            $this->db->query("DELETE FROM concerts WHERE id = ?", [$id]);
        }
        return $concert;
    }

    public function getByDate(string $date): array {
        return $this->db->fetchAll("
            SELECT c.*, s.name AS setlist_name,
                (SELECT COUNT(*) FROM setlist_songs WHERE setlist_id = c.setlist_id) AS song_count
            FROM concerts c
            LEFT JOIN setlists s ON s.id = c.setlist_id
            WHERE c.date = ?
        ", [$date]);
    }

    public function getDatesInRange(string $start, string $end): array {
        return $this->db->fetchAll(
            "SELECT DISTINCT date FROM concerts WHERE date BETWEEN ? AND ?",
            [$start, $end]
        );
    }
}