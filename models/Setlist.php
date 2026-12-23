<?php
// models/Setlist.php

class Setlist {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance();
    }

    public function list(): array {
        return $this->db->fetchAll("
            SELECT t.*,
                (SELECT COUNT(*) FROM setlist_songs WHERE setlist_id = t.id) AS song_count,
                (SELECT COUNT(*) FROM concerts WHERE setlist_id = t.id) AS used_in_concerts
            FROM setlists t
            ORDER BY t.id DESC
        ");
    }

    public function add(string $name, array $songs): int {
        $pdo = $this->db->getPdo();
        $pdo->beginTransaction();
        try {
            $this->db->query("INSERT INTO setlists (name) VALUES (?)", [$name]);
            $id = (int) $this->db->lastInsertId();
            $this->saveSongs($id, $songs);
            $pdo->commit();
            return $id;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    public function update(int $id, string $name, array $songs): void {
        $pdo = $this->db->getPdo();
        $pdo->beginTransaction();
        try {
            if (!$this->db->fetchOne("SELECT id FROM setlists WHERE id = ? FOR UPDATE", [$id])) {
                throw new InvalidArgumentException('Сетлист не найден');
            }
            $this->db->query("UPDATE setlists SET name = ? WHERE id = ?", [$name, $id]);
            $this->db->query("DELETE FROM setlist_songs WHERE setlist_id = ?", [$id]);
            $this->saveSongs($id, $songs);
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    public function delete(int $id): bool {
        $used = (int) $this->db->fetchOne(
            "SELECT COUNT(*) as c FROM concerts WHERE setlist_id = ?",
            [$id]
        )['c'];
        if ($used > 0) return false;

        $this->db->query("DELETE FROM setlist_songs WHERE setlist_id = ?", [$id]);
        $this->db->query("DELETE FROM setlists WHERE id = ?", [$id]);
        return true;
    }

    public function getSongs(int $id): array {
        return $this->db->fetchAll("
            SELECT songs.*, setlist_songs.block_num
            FROM setlist_songs
            JOIN songs ON setlist_songs.song_id = songs.id
            WHERE setlist_songs.setlist_id = ?
            ORDER BY setlist_songs.sort_order
        ", [$id]);
    }

    private function saveSongs(int $setlistId, array $songs): void {
        $order = 0;
        foreach ($songs as $item) {
            $this->db->query(
                "INSERT INTO setlist_songs (setlist_id, song_id, block_num, sort_order)
                 VALUES (?, ?, ?, ?)",
                [$setlistId, (int) $item['id'], (int) $item['block'], $order++]
            );
        }
    }
}