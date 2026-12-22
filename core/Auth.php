<?php
declare(strict_types=1);
final class Auth {
    public static function start(): void {
        if (session_status() === PHP_SESSION_ACTIVE) return;
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.cookie_httponly', '1');
        ini_set('session.cookie_secure', '1');
        ini_set('session.cookie_samesite', 'Lax');
        session_name('RAIDERSESSID');
        session_start(['cookie_secure'=>true, 'cookie_httponly'=>true, 'cookie_samesite'=>'Lax']);
    }
    public static function db(): PDO { return Database::getInstance()->getPdo(); }
    public static function user(): ?array {
        self::start();
        $id=(int)($_SESSION['user_id'] ?? 0);
        if (!$id) return null;
        $q=self::db()->prepare('SELECT id, username, role, is_active FROM users WHERE id=? LIMIT 1');
        $q->execute([$id]); $u=$q->fetch(PDO::FETCH_ASSOC);
        if (!$u || !(int)$u['is_active']) { unset($_SESSION['user_id']); return null; }
        return $u;
    }
    public static function requireLogin(bool $api=false): array {
        header('Cache-Control: no-store, private');
        $u=self::user();
        if (!$u) {
            if ($api) { http_response_code(401); header('Content-Type: application/json; charset=utf-8'); echo json_encode(['success'=>false,'error'=>'Требуется вход']); exit; }
            header('Location: /login.php', true, 302); exit;
        }
        header('Cache-Control: no-store, private');
        return $u;
    }
    public static function requireAdmin(): array {
        $u=self::requireLogin();
        if ($u['role'] !== 'admin') { http_response_code(403); exit('Доступ запрещён'); }
        return $u;
    }
    public static function csrf(): string {
        self::start();
        if (empty($_SESSION['csrf'])) $_SESSION['csrf']=bin2hex(random_bytes(32));
        return $_SESSION['csrf'];
    }
    public static function checkCsrf(?string $token): void {
        if (!is_string($token) || !hash_equals(self::csrf(), $token)) {
            http_response_code(403); exit('Неверный CSRF-токен. Обновите страницу.');
        }
    }
    public static function login(string $name, string $password): bool {
        self::start();
        $q=self::db()->prepare('SELECT id,password_hash,is_active FROM users WHERE username=? LIMIT 1');
        $q->execute([$name]); $u=$q->fetch(PDO::FETCH_ASSOC);
        if (!$u || !(int)$u['is_active'] || !password_verify($password, $u['password_hash'])) return false;
        session_regenerate_id(true); $_SESSION['user_id']=(int)$u['id']; $_SESSION['csrf']=bin2hex(random_bytes(32));
        return true;
    }
    public static function logout(): void {
        self::start(); $_SESSION=[];
        if (ini_get('session.use_cookies')) {
            $p=session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires'=>time()-42000, 'path'=>$p['path'], 'domain'=>$p['domain'],
                'secure'=>$p['secure'], 'httponly'=>$p['httponly'], 'samesite'=>$p['samesite'] ?: 'Lax'
            ]);
        }
        session_destroy();
    }
}
