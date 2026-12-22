<?php
require_once __DIR__.'/config.php';
require_once CORE_PATH.'/Database.php';
require_once CORE_PATH.'/Auth.php';
Auth::start();
header('Cache-Control: no-store, private');
if (Auth::user()) { header('Location: /index.php'); exit; }
$error='';
if ($_SERVER['REQUEST_METHOD']==='POST') {
    Auth::checkCsrf($_POST['csrf'] ?? null);
    $username=trim((string)($_POST['username'] ?? ''));
    $password=(string)($_POST['password'] ?? '');
    // Simple session-based delay; for public deployment also enable web-server/IP rate limiting.
    $attempts=(int)($_SESSION['login_attempts'] ?? 0);
    $last=(int)($_SESSION['login_last'] ?? 0);
    if ($attempts >= 5 && time()-$last < 900) {
        http_response_code(429); $error='Слишком много попыток. Повторите через 15 минут.';
    } elseif (Auth::login($username,$password)) {
        $_SESSION['login_attempts']=0; header('Location: /index.php',true,303); exit;
    } else {
        $_SESSION['login_attempts']=$attempts+1;
        $_SESSION['login_last']=time();
        $error='Неверный логин или пароль';
    }
}
function h($s){return htmlspecialchars((string)$s,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
?><!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Вход — Мой Райдер</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f2f5fa;font:16px system-ui,sans-serif;color:#192338}.panel{background:white;border-radius:18px;padding:32px;width:min(92vw,410px);box-shadow:0 10px 40px #1a33501c}h1{margin:0 0 6px}p{color:#607087}label{display:block;margin:18px 0 6px}input{width:100%;padding:12px;border:1px solid #cbd5e1;border-radius:9px;font-size:16px}button{width:100%;margin-top:24px;padding:13px;border:0;border-radius:9px;background:#2563eb;color:white;font-size:16px;cursor:pointer}.error{color:#b91c1c;background:#fee2e2;padding:10px;border-radius:8px}</style></head><body><main class="panel"><h1>🎸 Мой Райдер</h1><p>Вход для участников</p><?php if($error):?><div class="error"><?=h($error)?></div><?php endif;?><form method="post"><input type="hidden" name="csrf" value="<?=h(Auth::csrf())?>"><label for="username">Логин</label><input id="username" name="username" autocomplete="username" required maxlength="64"><label for="password">Пароль</label><input id="password" name="password" type="password" autocomplete="current-password" required><button>Войти</button></form></main><script src="/public/session-recovery.js?v=3.0.3"></script><script>window.addEventListener("pageshow", function(e) { if(e.persisted) location.reload(); });</script></body></html>
