<?php
// models/Content.php

class Content {
    private $db;

    public function __construct() {
        $this->db = Database::getInstance();
    }

    private function extra(array $d): array {
        $stage = $d['stage'] ?? 'planned';
        if (!in_array($stage, ['planned','working','ready','published'], true)) $stage='planned';
        return [$stage, $d['publication_text'] ?? '', $d['materials'] ?? '', $d['checklist'] ?? '', (int)($d['concert_id'] ?? 0) ?: null, (int)($stage==='published')];
    }
    public function monthList(string $start, string $end, string $platform): array {
        return $this->db->fetchAll("SELECT content.*, (SELECT name FROM concerts WHERE concerts.id=content.concert_id) AS concert_name, (SELECT date FROM concerts WHERE concerts.id=content.concert_id) AS concert_date, (SELECT time FROM concerts WHERE concerts.id=content.concert_id) AS concert_time FROM content WHERE date BETWEEN ? AND ? AND (?='' OR FIND_IN_SET(?,platform)) ORDER BY date,time,id", [$start,$end,$platform,$platform]);
    }
    public function getCounts(int $month, int $year, string $platform = ''): array {
        $start = sprintf('%04d-%02d-01', $year, $month);
        $end = date('Y-m-t', strtotime($start));

        $sql = "SELECT date, COUNT(*) as cnt FROM content WHERE date BETWEEN ? AND ? AND is_done = 0";
        $params = [$start, $end];
        if ($platform) {
            $sql .= " AND FIND_IN_SET(?, platform)";
            $params[] = $platform;
        }
        $sql .= " GROUP BY date";

        $rows = $this->db->fetchAll($sql, $params);
        $result = [];
        foreach ($rows as $row) {
            $result[$row['date']] = (int) $row['cnt'];
        }
        return $result;
    }

    public function list(string $date, string $platform = ''): array {
        $sql = "SELECT content.*, (SELECT name FROM concerts WHERE concerts.id=content.concert_id) AS concert_name, (SELECT date FROM concerts WHERE concerts.id=content.concert_id) AS concert_date, (SELECT time FROM concerts WHERE concerts.id=content.concert_id) AS concert_time FROM content WHERE date = ?";
        $params = [$date];
        if ($platform) {
            $sql .= " AND FIND_IN_SET(?, platform)";
            $params[] = $platform;
        }
        return $this->db->fetchAll($sql . " ORDER BY id ASC", $params);
    }

    public function forConcert(int $id): array {
        return $this->db->fetchAll("SELECT content.*, concerts.name AS concert_name,
            concerts.date AS concert_date, concerts.time AS concert_time
            FROM content JOIN concerts ON concerts.id = content.concert_id
            WHERE content.concert_id = ? ORDER BY content.date, content.time, content.id", [$id]);
    }

    // Same concert and unchanged task topic: preserve existing tasks, including edited dates/status.
    public function createConcertTasks(int $id, array $kinds, string $platform): array {
        $labels = ['announcement'=>['Анонс',-3], 'reminder'=>['Напоминание',0], 'report'=>['Фотоотчёт',1]];
        if (!$kinds || array_diff($kinds, array_keys($labels))) {
            throw new InvalidArgumentException('Выберите типовые задачи');
        }
        $pdo = $this->db->getPdo();
        $pdo->beginTransaction();
        try {
            $concert = $this->db->fetchOne("SELECT id,name,date,status FROM concerts WHERE id=? FOR UPDATE", [$id]);
            if (!$concert || (int)$concert['status'] !== 1) {
                throw new InvalidArgumentException('Подтвердите концерт перед созданием типовых задач');
            }
            $created = 0; $skipped = 0;
            foreach (array_unique($kinds) as $kind) {
                [$label,$offset] = $labels[$kind];
                $topic = $label . ': ' . $concert['name'];
                if ($this->db->fetchOne("SELECT id FROM content WHERE concert_id=? AND topic=? LIMIT 1", [$id,$topic])) {
                    $skipped++;
                    continue;
                }
                $date = (new DateTimeImmutable($concert['date']))->modify(sprintf('%+d days',$offset))->format('Y-m-d');
                $this->add(['date'=>$date,'platform'=>$platform,'topic'=>$topic,'type'=>'пост','concert_id'=>$id,'stage'=>'planned']);
                $created++;
            }
            $pdo->commit();
            return ['created'=>$created,'skipped'=>$skipped];
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            throw $e;
        }
    }

    public function add(array $data): int {
        $this->db->query(
            "INSERT INTO content (date, time, platform, topic, type, idea, stage, publication_text, materials, checklist, concert_id, is_done) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [$data['date'], ($data['time'] ?? '') ?: null, $data['platform'], $data['topic'], $data['type'], $data['idea'] ?? '', ...$this->extra($data)]
        );
        return (int) $this->db->lastInsertId();
    }

    public function update(int $id, array $data): void {
        $this->db->query(
            "UPDATE content SET date=?, time=?, platform=?, topic=?, type=?, idea=?, stage=?, publication_text=?, materials=?, checklist=?, concert_id=?, is_done=? WHERE id=?",
            [$data['date'], ($data['time'] ?? '') ?: null, $data['platform'], $data['topic'], $data['type'], $data['idea'] ?? '', ...$this->extra($data), $id]
        );
    }

    public function move(int $id, string $date): void {
        $this->db->query("UPDATE content SET date = ? WHERE id = ?", [$date, $id]);
    }

    public function delete(int $id): void {
        $this->db->query("DELETE FROM content WHERE id = ?", [$id]);
    }

    public function toggleDone(int $id, int $isDone): void {
        $this->db->query("UPDATE content SET is_done = ?, stage = CASE WHEN ?=1 THEN 'published' ELSE 'planned' END WHERE id = ?", [$isDone, $isDone, $id]);
    }

    public function allPending(string $platform = ''): array {
        $sql = "SELECT content.*, (SELECT name FROM concerts WHERE concerts.id=content.concert_id) AS concert_name, (SELECT date FROM concerts WHERE concerts.id=content.concert_id) AS concert_date, (SELECT time FROM concerts WHERE concerts.id=content.concert_id) AS concert_time FROM content WHERE is_done = 0";
        $params = [];
        if ($platform) {
            $sql .= " AND FIND_IN_SET(?, platform)";
            $params[] = $platform;
        }
        return $this->db->fetchAll($sql . " ORDER BY date ASC, time ASC", $params);
    }
}