<?php
class Notifier {
    public static function send(string $message): void {
        try {
            if (VK_NOTIFY_ENABLED && !VK::send($message)) {
                error_log('[Notifier] VK delivery failed');
            }
        } catch (Throwable $e) {
            error_log('[Notifier] VK delivery exception: ' . get_class($e));
        }
    }
}
