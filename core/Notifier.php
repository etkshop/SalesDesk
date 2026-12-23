<?php
require_once __DIR__.'/NotificationJournal.php';
class Notifier {
    public static function send(string $message, string $kind='event', ?int $entityId=null): void {
        if (!VK_NOTIFY_ENABLED) return;
        try {
            $status=NotificationJournal::deliver($message,$kind,$entityId);
            if ($status!=='accepted') error_log('[Notifier] VK status: '.$status);
        } catch (Throwable $e) {
            // Do not fall back to a second send: the first may already have reached VK.
            error_log('[Notifier] Journal unavailable or delivery not recorded: '.get_class($e));
        }
    }
}
