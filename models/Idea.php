<?php
// models/Idea.php

class Idea {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance();
    }

    public function list(): array {
        return $this->db->fetchAll("
            SELECT ideas.*, (SELECT username FROM users WHERE users.id=ideas.author_id) AS author, (SELECT COUNT(*) FROM idea_votes WHERE idea_id=ideas.id) AS votes, EXISTS(SELECT 1 FROM idea_votes WHERE idea_id=ideas.id AND user_id=" . (int)Auth::user()['id'] . ") AS voted FROM ideas
            ORDER BY FIELD(status,'набросок','согласовано','в процессе','реализована'),
                     FIELD(importance,'важная','средняя'),
                     sort_order ASC, id DESC
        ");
    }

    public function add(array $data): int {
        $this->db->query(
            "INSERT INTO ideas (title, importance, status, date, `text`, category, links, author_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [$data['title'], $data['importance'] ?? 'средняя', $data['status'] ?? 'набросок', ($data['date'] ?? '') ?: null, $data['text'] ?? '', $data['category'] ?? 'Разное', $data['links'] ?? '', (int)Auth::user()['id']]
        );
        return (int) $this->db->lastInsertId();
    }

    public function update(int $id, array $data): void {
        $this->db->query(
            "UPDATE ideas SET title=?, importance=?, status=?, date=?, `text`=?, category=?, links=? WHERE id=?",
            [$data['title'], $data['importance'] ?? 'средняя', $data['status'] ?? 'набросок', ($data['date'] ?? '') ?: null, $data['text'] ?? '', $data['category'] ?? 'Разное', $data['links'] ?? '', $id]
        );
    }

    public function vote(int $id, bool $on): void {
        $uid=(int)Auth::user()['id'];
        if ($on) $this->db->query('INSERT IGNORE INTO idea_votes (idea_id,user_id) SELECT id,? FROM ideas WHERE id=?', [$uid,$id]);
        else $this->db->query('DELETE FROM idea_votes WHERE idea_id=? AND user_id=?', [$id,$uid]);
    }
    public function delete(int $id): void {
        $this->db->query("DELETE FROM idea_votes WHERE idea_id = ?", [$id]);
        $this->db->query("DELETE FROM ideas WHERE id = ?", [$id]);
    }

    public function getByDate(string $date): array {
        return $this->db->fetchAll(
            "SELECT * FROM ideas WHERE date = ? ORDER BY importance='важная' DESC, id ASC",
            [$date]
        );
    }

    public function getDatesInRange(string $start, string $end): array {
        return $this->db->fetchAll(
            "SELECT DISTINCT date FROM ideas WHERE date BETWEEN ? AND ? AND date IS NOT NULL",
            [$start, $end]
        );
    }
}