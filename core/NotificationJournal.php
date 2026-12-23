<?php
require_once __DIR__.'/VK.php';
final class NotificationJournal {
    // All reminder calls must hold the shared cron lock. Immediate events have no event key.
    public static function canRetry(array $row): bool {
        if ($row['status']==='pending' && (int)$row['attempts']===0) return true;
        return $row['status'] === 'failed' && (int)$row['attempts'] < 3 &&
            (in_array((int)$row['transport_code'],[5,6,7],true) ||
                ((int)$row['http_code']===200 && in_array((int)$row['vk_error'],[6,9,29],true)));
    }
    public static function deliver(string $message, string $kind, ?int $entityId=null, ?string $eventKey=null, ?int $randomId=null): string {
        if (!VK_NOTIFY_ENABLED) return 'disabled';
        $db=Database::getInstance();
        $row=$eventKey===null?null:$db->fetchOne('SELECT * FROM notification_delivery WHERE event_key=?',[$eventKey]);
        if ($row) {
            if (!self::canRetry($row)) return $row['status'];
            // Keep the original random_id for retries.
            $randomId=(int)$row['random_id'];
            $id=(int)$row['id'];
            $db->query("UPDATE notification_delivery SET status='sending',attempts=attempts+1,attempted_at=NOW() WHERE id=?",[$id]);
        } else {
            $randomId=$randomId ?? random_int(1,2147483647);
            $db->query("INSERT INTO notification_delivery (event_key,kind,entity_id,random_id,status) VALUES (?,?,?,?,'sending')",
                [$eventKey,$kind,$entityId,$randomId]);
            $id=(int)$db->lastInsertId();
        }
        // A crash after claiming an attempt leaves 'sending': this is uncertain, not retried.
        try { $result=VK::deliver($message,$randomId); }
        catch (Throwable $e) { $result=['status'=>'uncertain','http_code'=>0,'vk_error'=>0,'transport_code'=>0]; }
        $db->query("UPDATE notification_delivery SET status=?,http_code=?,vk_error=?,transport_code=?,accepted_at=CASE WHEN ?='accepted' THEN NOW() ELSE NULL END WHERE id=?",
            [$result['status'],$result['http_code'],$result['vk_error'],$result['transport_code'],$result['status'],$id]);
        return $result['status'];
    }
}
