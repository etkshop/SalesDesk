<?php
require_once __DIR__.'/config.php';
require_once CORE_PATH.'/Database.php';
require_once CORE_PATH.'/Auth.php';
$me=Auth::requireAdmin();
header('Cache-Control: no-store, private');
$db=Auth::db(); $error=''; $ok='';
function h($s){return htmlspecialchars((string)$s,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');}
if ($_SERVER['REQUEST_METHOD']==='POST') {
    Auth::checkCsrf($_POST['csrf'] ?? null);
    $action=(string)($_POST['operation'] ?? ''); $id=(int)($_POST['id'] ?? 0);
    try {
        if ($action==='create') {
            $name=trim((string)($_POST['username'] ?? ''));
            $password=(string)($_POST['password'] ?? '');
            if (!preg_match('/^[a-zA-Z0-9_.-]{3,64}$/D',$name)) throw new RuntimeException('Логин: 3–64 символа, латиница, цифры, _ . -');
            if (strlen($password)<12) throw new RuntimeException('Пароль должен быть не короче 12 символов');
            $count=(int)$db->query('SELECT COUNT(*) FROM users')->fetchColumn();
            if ($count>=6) throw new RuntimeException('Достигнут лимит: 6 аккаунтов');
            $q=$db->prepare("INSERT INTO users (username,password_hash,role,is_active) VALUES (?, ?, 'member', 1)");
            $q->execute([$name,password_hash($password,PASSWORD_DEFAULT)]); $ok='Пользователь создан';
        } elseif ($action==='password') {
            if ($id<=0 || strlen((string)($_POST['password'] ?? ''))<12) throw new RuntimeException('Укажите пользователя и пароль от 12 символов');
            $q=$db->prepare('UPDATE users SET password_hash=? WHERE id=?');
            $q->execute([password_hash((string)$_POST['password'],PASSWORD_DEFAULT),$id]); $ok='Пароль обновлён';
        } elseif ($action==='toggle') {
            if ($id===(int)$me['id']) throw new RuntimeException('Нельзя заблокировать самого себя');
            $q=$db->prepare("UPDATE users SET is_active=1-is_active WHERE id=? AND role='member'");
            $q->execute([$id]); $ok='Статус изменён';
        } elseif ($action==='delete') {
            if ($id===(int)$me['id']) throw new RuntimeException('Нельзя удалить самого себя');
            $q=$db->prepare("DELETE FROM users WHERE id=? AND role='member'");
            $q->execute([$id]); $ok='Пользователь удалён';
        } else throw new RuntimeException('Неизвестная операция');
    } catch (Throwable $e) { $error=$e instanceof PDOException ? 'Ошибка БД (возможно, логин занят)' : $e->getMessage(); }
}
$users=$db->query('SELECT id,username,role,is_active,created_at FROM users ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
$deliveries=[]; $deliveryError='';
try {
    $deliveries=$db->query('SELECT kind,entity_id,status,attempts,http_code,vk_error,transport_code,attempted_at FROM notification_delivery ORDER BY id DESC LIMIT 100')->fetchAll(PDO::FETCH_ASSOC);
} catch (Throwable $e) { $deliveryError='Журнал недоступен. Проверьте применение migration_311.sql.'; }
$deliveryLabels=['accepted'=>'Принято VK','failed'=>'Ошибка','uncertain'=>'Не подтверждено','sending'=>'Не завершено'];
$deliveryKinds=['event'=>'Изменение данных','content_reminder'=>'Напоминание о контенте','concert_reminder'=>'Напоминание о концерте'];
?><!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Пользователи — Мой Райдер</title><style>body{font:16px system-ui,sans-serif;background:#f3f6fa;color:#172238;margin:0}main{max-width:860px;margin:35px auto;padding:0 16px}.card{background:white;padding:20px;border-radius:14px;margin:16px 0;box-shadow:0 3px 15px #0000000a}input{padding:10px;border:1px solid #cbd5e1;border-radius:7px;max-width:100%}button{padding:10px 14px;border:0;border-radius:7px;background:#2563eb;color:white;cursor:pointer}form{display:inline-flex;flex-wrap:wrap;gap:8px;margin:5px 0}table{border-collapse:collapse;width:100%}td,th{text-align:left;border-bottom:1px solid #e2e8f0;padding:12px 5px}a{color:#2563eb}.err{color:#b91c1c}.ok{color:#15803d}@media(max-width:600px){table,tbody,tr,td{display:block}thead{display:none}tr{padding:12px 0;border-bottom:2px solid #ddd}}</style></head><body><main><p><a href="/index.php">← На сайт</a></p><h1>Управление пользователями</h1><p>Максимум 6 аккаунтов, включая администратора. Все участники могут редактировать данные сайта.</p><?php if($error):?><p class="err"><?=h($error)?></p><?php endif;?><?php if($ok):?><p class="ok"><?=h($ok)?></p><?php endif;?><section class="card"><h2>Создать участника</h2><form method="post"><input type="hidden" name="csrf" value="<?=h(Auth::csrf())?>"><input type="hidden" name="operation" value="create"><input name="username" placeholder="Логин" required maxlength="64"><input name="password" type="password" placeholder="Пароль от 12 символов" required minlength="12"><button>Добавить</button></form></section><section class="card"><h2>Учётные записи (<?=count($users)?>/5)</h2><table><thead><tr><th>Логин</th><th>Роль</th><th>Статус</th><th>Управление</th></tr></thead><tbody><?php foreach($users as $u):?><tr><td><?=h($u['username'])?></td><td><?= $u['role']==='admin'?'Администратор':'Участник' ?></td><td><?= $u['is_active']?'Активен':'Отключён' ?></td><td><form method="post"><input type="hidden" name="csrf" value="<?=h(Auth::csrf())?>"><input type="hidden" name="operation" value="password"><input type="hidden" name="id" value="<?= (int)$u['id'] ?>"><input name="password" type="password" placeholder="Новый пароль" minlength="12" required><button>Сменить пароль</button></form><?php if($u['role']!=='admin'):?><form method="post"><input type="hidden" name="csrf" value="<?=h(Auth::csrf())?>"><input type="hidden" name="operation" value="toggle"><input type="hidden" name="id" value="<?=(int)$u['id']?>"><button><?= $u['is_active']?'Отключить':'Включить' ?></button></form><form method="post" onsubmit="return confirm('Удалить пользователя?')"><input type="hidden" name="csrf" value="<?=h(Auth::csrf())?>"><input type="hidden" name="operation" value="delete"><input type="hidden" name="id" value="<?=(int)$u['id']?>"><button>Удалить</button></form><?php endif;?></td></tr><?php endforeach;?></tbody></table></section><section class="card"><h2>Уведомления VK</h2>
<p>Настройка: <?=VK_NOTIFY_ENABLED?'включены':'отключены'?>. Последние 100 записей. «Принято VK» не означает прочтение сообщения. Не подтверждённые попытки автоматически не повторяются.</p>
<?php if($deliveryError):?><p class="err"><?=h($deliveryError)?></p><?php elseif(!$deliveries):?><p>Записей пока нет.</p><?php else:?>
<div style="overflow:auto"><table><thead><tr><th>Время (сервер)</th><th>Тип / ID</th><th>Результат</th><th>Попытки</th><th>Коды HTTP / VK / сеть</th></tr></thead><tbody>
<?php foreach($deliveries as $delivery):?><tr><td><?=h($delivery['attempted_at'])?></td><td><?=h($deliveryKinds[$delivery['kind']] ?? $delivery['kind'])?><?= $delivery['entity_id']!==null?' #'.(int)$delivery['entity_id']:''?></td><td><?=h($deliveryLabels[$delivery['status']] ?? $delivery['status'])?></td><td><?=(int)$delivery['attempts']?></td><td><?=(int)$delivery['http_code']?> / <?=(int)$delivery['vk_error']?> / <?=(int)$delivery['transport_code']?></td></tr><?php endforeach;?>
</tbody></table></div><?php endif;?></section></main></body></html>