<?php
// CLI only. Run hourly via hosting cron.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__.'/config.php';
require_once __DIR__.'/core/Database.php';
require_once __DIR__.'/core/VK.php';
if (!VK_NOTIFY_ENABLED) exit;
$tz = new DateTimeZone('Europe/Moscow');
$today = new DateTimeImmutable('today', $tz);
$db = Database::getInstance();
$lock = 'raider_content_'.substr(hash('sha256', DB_NAME),0,32);
if ((int)($db->fetchOne('SELECT GET_LOCK(?, 0) AS acquired', [$lock])['acquired'] ?? 0) !== 1) exit;
$failed = false;
try {
    foreach ([3, 1] as $days) {
        $date = $today->modify("+$days days")->format('Y-m-d');
        $tasks = $db->fetchAll("SELECT t.*, c.name AS concert_name, c.date AS concert_date FROM content t LEFT JOIN concerts c ON c.id=t.concert_id WHERE t.date=? AND t.is_done=0 AND (t.stage IS NULL OR t.stage<>'published')", [$date]);
        foreach ($tasks as $task) {
            try {
                $key = [(int)$task['id'], $date, $days];
                $row = $db->fetchOne('SELECT random_id,sent_at FROM content_reminders WHERE task_id=? AND due_date=? AND days_before=?', $key);
                if ($row && $row['sent_at']) continue;
                if (!$row) {
                    $random = random_int(1,2147483647);
                    $db->query('INSERT INTO content_reminders (task_id,due_date,days_before,random_id) VALUES (?,?,?,?)', [...$key,$random]);
                } else $random = (int)$row['random_id'];
                $active = $db->fetchOne("SELECT id FROM content WHERE id=? AND date=? AND is_done=0 AND (stage IS NULL OR stage<>'published')", [$key[0],$date]);
                if (!$active) continue;
                $msg = "🔔 Напоминание о контенте\n".($days===1?'Завтра':'Через 3 дня')." — ".date('d.m.Y',strtotime($date));
                if (!empty($task['time'])) $msg .= ' в '.substr($task['time'],0,5);
                $msg .= "\nЗадача: ".$task['topic']."\nПлощадки: ".strtr($task['platform'], ['vk'=>'VK','inst'=>'Instagram','tg'=>'Telegram']);
                if (!empty($task['concert_name'])) $msg .= "\nКонцерт: ".$task['concert_name'].' · '.$task['concert_date'];
                if (VK::send(htmlspecialchars($msg, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'), $random)) {
                    $db->query('UPDATE content_reminders SET sent_at=NOW() WHERE task_id=? AND due_date=? AND days_before=?', $key);
                } else { $failed=true; error_log('[Content reminders] VK failed for task '.$key[0]); }
            } catch (Throwable $e) { $failed=true; error_log('[Content reminders] task failure: '.get_class($e)); }
        }
    }
} finally { $db->query('SELECT RELEASE_LOCK(?)', [$lock]); }
exit($failed ? 1 : 0);
