<?php
// models/Song.php

class Song {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance();
    }

    public function list(): array {
        return $this->db->fetchAll("SELECT * FROM songs ORDER BY zone, sort_order ASC, name ASC");
    }

    public function add(array $data): int {
        $zone = $data['zone'];
        $maxOrder = (int) $this->db->fetchOne(
            "SELECT MAX(sort_order) as m FROM songs WHERE zone = ?",
            [$zone]
        )['m'] ?? 0;

        $this->db->query(
            "INSERT INTO songs (author, name, bpm, `key`, mood, zone, sort_order, comment, chords, lyrics, cue)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                $data['author'] ?? '',
                $data['name'],
                (int) ($data['bpm'] ?? 0),
                $data['key'] ?? '',
                $data['mood'] ?? '',
                $zone,
                $maxOrder + 1,
                $data['comment'] ?? '',
                $data['chords'] ?? '',
                $data['lyrics'] ?? '',
                $data['cue'] ?? '',
            ]
        );
        return (int) $this->db->lastInsertId();
    }

    public function update(int $id, array $data): ?array {
        $old = $this->db->fetchOne("SELECT * FROM songs WHERE id = ?", [$id]);
        if (!$old) return null;

        $this->db->query(
            "UPDATE songs SET author=?, name=?, bpm=?, `key`=?, mood=?, comment=?, chords=? WHERE id=?",
            [
                $data['author'] ?? '',
                $data['name'],
                (int) ($data['bpm'] ?? 0),
                $data['key'] ?? '',
                $data['mood'] ?? '',
                $data['comment'] ?? '',
                $data['chords'] ?? ($old['chords'] ?? ''),
                $id,
            ]
        );
        return $old;
    }

    public function delete(int $id): void {
        $this->db->query("DELETE FROM songs WHERE id = ?", [$id]);
    }

    public function reorder(string $zone, array $ids): void {
        foreach ($ids as $order => $id) {
            $this->db->query(
                "UPDATE songs SET sort_order = ? WHERE id = ? AND zone = ?",
                [$order, (int) $id, $zone]
            );
        }
    }

    public function moveZone(int $id, string $zone): void {
        $this->db->query("UPDATE songs SET zone = ? WHERE id = ?", [$zone, $id]);
    }
}
