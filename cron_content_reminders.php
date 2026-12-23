<?php
// CLI only. Run hourly. --dry-run never sends messages or writes reminder rows.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__.'/config.php';
require_once __DIR__.'/core/Database.php';
require_once __DIR__.'/core/NotificationJournal.php';
$dryRun=in_array('--dry-run',$argv,true);
if (!VK_NOTIFY_ENABLED && !$dryRun) { echo "VK disabled\n"; exit; }
$tz=new DateTimeZone('Europe/Moscow');
$today=new DateTimeImmutable('today',$tz);
$db=Database::getInstance();
// Same lock as previous versions; prevents overlap with legacy cron runs.
$lock='raider_content_'.substr(hash('sha256',DB_NAME),0,32);
if ((int)($db->fetchOne('SELECT GET_LOCK(?, 0) AS acquired',[$lock])['acquired'] ?? 0)!==1) { echo "Already running\n"; exit; }
$failed=false;
$counts=['accepted'=>0,'failed'=>0,'uncertain'=>0,'sending'=>0,'skipped'=>0,'legacy_uncertain'=>0,'candidates'=>0];
function reminderText(string $kind,array $item,string $date,int $days): string {
    $when=$days===0?'Сегодня':($days===1?'Завтра':'Через '.$days.' дня');
    $msg="🔔 ".($kind==='content'?'Напоминание о контенте':'Напоминание о концерте')."\n".$when." — ".date('d.m.Y',strtotime($date));
    if (!empty($item['time'])) $msg.=' в '.substr($item['time'],0,5);
    if ($kind==='content') {
        $msg.="\nЗадача: ".$item['topic']."\nПлощадки: ".strtr($item['platform'],['vk'=>'VK','inst'=>'Instagram','tg'=>'Telegram']);
        if (!empty($item['concert_name'])) $msg.="\nКонцерт: ".$item['concert_name'].' · '.$item['concert_date'];
    } else {
        $msg.="\nКонцерт: ".$item['name'];
        if (!empty($item['soundcheck_time'])) $msg.="\nСаундчек: ".substr($item['soundcheck_time'],0,5);
    }
    return htmlspecialchars($msg,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
}
try {
    // Fail before delivery if the migration has not been installed.
    $db->query('SELECT id FROM notification_delivery LIMIT 0');
    $db->query('SELECT task_id FROM content_reminders LIMIT 0');
    foreach (['content'=>[3,1],'concert'=>[3,1,0]] as $kind=>$offsets) {
        foreach ($offsets as $days) {
            $date=$today->modify("+$days days")->format('Y-m-d');
            $items=$kind==='content'
                ? $db->fetchAll("SELECT t.*,c.name AS concert_name,c.date AS concert_date FROM content t LEFT JOIN concerts c ON c.id=t.concert_id WHERE t.date=? AND t.is_done=0 AND (t.stage IS NULL OR t.stage<>'published')",[$date])
                : $db->fetchAll("SELECT id,name,date,time,soundcheck_time FROM concerts WHERE date=? AND status=1",[$date]);
            foreach ($items as $item) {
                try {
                    $id=(int)$item['id'];
                    $key=$kind.':'.$id.':'.$date.':'.$days;
                    $legacy=$kind==='content'?$db->fetchOne('SELECT random_id,sent_at FROM content_reminders WHERE task_id=? AND due_date=? AND days_before=?',[$id,$date,$days]):null;
                    if ($legacy && $legacy['sent_at']) { $counts['skipped']++; continue; }
                    $row=$db->fetchOne('SELECT status,attempts,http_code,vk_error,transport_code FROM notification_delivery WHERE event_key=?',[$key]);
                    if ($row && !NotificationJournal::canRetry($row)) {
                        // Repair the compatibility marker if VK accepted a previous attempt.
                        if (!$dryRun && $kind==='content' && $row['status']==='accepted') {
                            $db->query('UPDATE content_reminders SET sent_at=COALESCE(sent_at,NOW()) WHERE task_id=? AND due_date=? AND days_before=?',[$id,$date,$days]);
                        }
                        $counts['skipped']++; continue;
                    }
                    // Do not automatically retry pre-upgrade ambiguous deliveries.
                    if (!$row && $legacy && !$legacy['sent_at']) { $counts['legacy_uncertain']++; continue; }
                    $active=$kind==='content'
                        ? $db->fetchOne("SELECT id FROM content WHERE id=? AND date=? AND is_done=0 AND (stage IS NULL OR stage<>'published')",[$id,$date])
                        : $db->fetchOne("SELECT id FROM concerts WHERE id=? AND date=? AND status=1",[$id,$date]);
                    if (!$active) { $counts['skipped']++; continue; }
                    $counts['candidates']++;
                    if ($dryRun) continue;
                    $randomId=$legacy?(int)$legacy['random_id']:null;
                    if ($kind==='content' && !$legacy && !$row) {
                        // Record the old-format marker before sending, preserving historical compatibility.
                        // Both claims are transactional; no network request until they are durable.
                        $randomId=random_int(1,2147483647);
                        $pdo=$db->getPdo();
                        $pdo->beginTransaction();
                        try {
                            $db->query('INSERT INTO content_reminders (task_id,due_date,days_before,random_id) VALUES (?,?,?,?)',[$id,$date,$days,$randomId]);
                            $db->query("INSERT INTO notification_delivery (event_key,kind,entity_id,random_id,status,attempts) VALUES (?,?,?,?,'pending',0)",[$key,'content_reminder',$id,$randomId]);
                            $pdo->commit();
                        } catch (Throwable $e) { if($pdo->inTransaction())$pdo->rollBack(); throw $e; }
                    }
                    $status=NotificationJournal::deliver(reminderText($kind,$item,$date,$days),$kind.'_reminder',$id,$key,$randomId);
                    if ($kind==='content' && $status==='accepted') {
                        $db->query('UPDATE content_reminders SET sent_at=COALESCE(sent_at,NOW()) WHERE task_id=? AND due_date=? AND days_before=?',[$id,$date,$days]);
                    }
                    if (isset($counts[$status])) $counts[$status]++;
                    if ($status!=='accepted') { $failed=true; error_log('[Reminders] '.$key.' '.$status); }
                } catch (Throwable $e) { $failed=true; error_log('[Reminders] candidate error: '.get_class($e)); }
            }
        }
    }
} catch (Throwable $e) {
    $failed=true;
    error_log('[Reminders] Run failed: '.get_class($e));
    echo "Reminder run failed. Check database migration and server log.\n";
} finally { $db->query('SELECT RELEASE_LOCK(?)',[$lock]); }
echo ($dryRun?'DRY RUN ':'').json_encode($counts)."\n";
exit($failed?1:0);
