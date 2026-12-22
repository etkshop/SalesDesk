<?php
// Telegram notifications are permanently disabled.
final class Telegram {
    public static function send(string $text): bool { return false; }
}
