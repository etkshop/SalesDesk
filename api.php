<?php
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);
ini_set('error_log', __DIR__ . '/php_errors.log');
// api.php — тонкий роутер. Вся логика в моделях.

require_once __DIR__ . '/config.php';
require_once CORE_PATH . '/Database.php';
require_once CORE_PATH . '/Auth.php';
Auth::requireLogin(true);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['success'=>false,'error'=>'Method not allowed']);
    exit;
}
// Accept CSRF token from the standard POST field or a same-origin AJAX header.
$csrfPost = $_POST['csrf_token'] ?? null;
$csrfHeader = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
$csrfValid = (is_string($csrfPost) && hash_equals(Auth::csrf(), $csrfPost))
    || (is_string($csrfHeader) && hash_equals(Auth::csrf(), $csrfHeader));
if (!$csrfValid) {
    error_log('[CSRF] rejected: post=' . (is_string($csrfPost) ? 'present' : 'missing')
        . ', header=' . (is_string($csrfHeader) ? 'present' : 'missing')
        . ', session=' . (isset($_COOKIE[session_name()]) ? 'cookie-present' : 'cookie-missing'));
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['success'=>false,'error'=>'CSRF check failed']);
    exit;
}

require_once CORE_PATH . '/Database.php';
require_once CORE_PATH . '/Router.php';
require_once CORE_PATH . '/VK.php';
require_once CORE_PATH . '/Notifier.php';
require_once MODELS_PATH . '/Song.php';
require_once MODELS_PATH . '/Setlist.php';
require_once MODELS_PATH . '/Concert.php';
require_once MODELS_PATH . '/Content.php';
require_once MODELS_PATH . '/Idea.php';

header('Content-Type: application/json; charset=utf-8');
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

$router = new Router();
$song = new Song();
$setlist = new Setlist();
$concert = new Concert();
$content = new Content();
$idea = new Idea();

// Форматирование текста аккордов для уведомлений VK.
function chordsNotificationBody(string $chords): string {
    $body = trim($chords) === '' ? 'Аккорды удалены' : $chords;
    if (preg_match('/^.{3000}/us', $body, $match) && $match[0] !== $body) {
        $body = $match[0] . "\n… Полный текст на сайте";
    }
    return htmlspecialchars($body, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

// Compact dashboard: do not transfer the full repertoire to count songs.
$router->add('home_overview', function() {
    $today = $_POST['today'] ?? '';
    if (!is_string($today) || !preg_match('/^\d{4}-\d{2}-\d{2}$/D',$today)) {
        echo json_encode(['success'=>false,'error'=>'Некорректная дата']); return;
    }
    [$year,$month,$day]=array_map('intval',explode('-',$today));
    if (!checkdate($month,$day,$year)) {
        echo json_encode(['success'=>false,'error'=>'Некорректная дата']); return;
    }
    $db=Database::getInstance();
    $counts=$db->fetchOne("SELECT
        (SELECT COUNT(*) FROM songs) AS songs,
        (SELECT COUNT(*) FROM setlists) AS setlists,
        (SELECT COUNT(*) FROM concerts WHERE date>=?) AS concerts,
        (SELECT COUNT(*) FROM content WHERE is_done=0 AND (stage IS NULL OR stage<>'published')) AS tasks",[$today]);
    $concerts=$db->fetchAll("SELECT c.id,c.name,c.date,c.time,c.soundcheck_time,c.status,c.fee,c.contacts,c.comment,c.setlist_id,s.name AS setlist_name
        FROM concerts c LEFT JOIN setlists s ON s.id=c.setlist_id WHERE c.date>=?
        ORDER BY c.date,c.time,c.id LIMIT 5",[$today]);
    $tasks=$db->fetchAll("SELECT id,topic,date,time FROM content WHERE is_done=0 AND (stage IS NULL OR stage<>'published')
        ORDER BY date,time,id LIMIT 5");
    echo json_encode(['success'=>true,'counts'=>$counts,'concerts'=>$concerts,'tasks'=>$tasks]);
});

// ===== ПЕСНИ =====
$router->add('list', fn() => print json_encode($song->list()));

$router->add('add', function() use ($song) {
    $name = $_POST['name'] ?? null;
    $zone = $_POST['zone'] ?? null;
    if (!is_string($name) || trim($name) === '' || !in_array($zone, ['green','orange','red'], true)) {
        echo json_encode(['success'=>false,'error'=>'Укажите название и готовность песни']); return;
    }
    foreach (['chords','lyrics','cue'] as $field) {
        if (isset($_POST[$field]) && (!is_string($_POST[$field]) || strlen($_POST[$field]) > 65535)) {
            echo json_encode(['success'=>false,'error'=>'Некорректный или слишком длинный музыкальный материал']); return;
        }
    }
    $id = $song->add($_POST);
    echo json_encode(['success' => true, 'id' => $id]);
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
    Notifier::send(
        "🎵 <b>Добавлена новая песня!</b>\n" .
        "📌 <b>" . htmlspecialchars($_POST['name']) . "</b>\n" .
        (!empty($_POST['author']) ? "👤 Автор: " . htmlspecialchars($_POST['author']) . "\n" : '') .
        (!empty($_POST['bpm']) && (int)$_POST['bpm'] > 0 ? "🥁 BPM: <code>{$_POST['bpm']}</code>\n" : '') .
        (!empty($_POST['key']) ? "🎼 Тональность: <code>" . htmlspecialchars($_POST['key']) . "</code>\n" : '') .
        (!empty($_POST['mood']) ? "🎭 Настроение: " . htmlspecialchars($_POST['mood']) . "\n" : '')
    );
});

$router->add('edit', function() use ($song) {
    $id = (int) $_POST['id'];
    $old = $song->update($id, $_POST);
    echo json_encode(['success' => true]);
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
    if (!$old) return;

    $changes = [];
    if ((string)$old['name'] !== (string)$_POST['name']) $changes[] = 'название';
    if ((string)$old['author'] !== (string)($_POST['author'] ?? '')) $changes[] = 'автор';
    if ((int)$old['bpm'] !== (int)($_POST['bpm'] ?? 0)) $changes[] = 'BPM';
    if ((string)$old['key'] !== (string)($_POST['key'] ?? '')) $changes[] = 'тональность';
    if ((string)$old['mood'] !== (string)($_POST['mood'] ?? '')) $changes[] = 'настроение';
    if ((string)$old['comment'] !== (string)($_POST['comment'] ?? '')) $changes[] = 'комментарий';
    if (isset($_POST['chords']) && (string)($old['chords'] ?? '') !== (string)$_POST['chords']) $changes[] = 'аккорды';

    if (!empty($changes)) {
        Notifier::send(
            "✏️ <b>Изменена песня</b>\n" .
            "📌 <b>" . htmlspecialchars($_POST['name']) . "</b>\n\n" .
            "🔄 Изменено: <i>" . implode(', ', $changes) . "</i>" .
            (in_array('аккорды', $changes, true) ? "\n\n" . chordsNotificationBody((string)$_POST['chords']) : '')
        );
    }
});

// Быстрое редактирование: остальные поля песни не перезаписываются.
$router->add('edit_chords', function() {
    $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    $chords = $_POST['chords'] ?? null;
    if (!$id || $id < 1 || !is_string($chords) || strlen($chords) > 65535) {
        echo json_encode(['success'=>false, 'error'=>'Некорректные аккорды']);
        return;
    }
    $db = Database::getInstance();
    $old = $db->fetchOne("SELECT id, name, author, chords FROM songs WHERE id = ?", [$id]);
    if (!$old) { echo json_encode(['success'=>false, 'error'=>'Песня не найдена']); return; }
    $db->query("UPDATE songs SET chords = ? WHERE id = ?", [$chords, $id]);
    echo json_encode(['success'=>true]);
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
    if ((string)($old['chords'] ?? '') !== $chords) {
        $title = empty($old['author']) ? $old['name'] : $old['author'] . ' — ' . $old['name'];
        Notifier::send("✏️ <b>Изменена песня</b>\n📌 <b>" . htmlspecialchars($title, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . "</b>\n\nИзменено: аккорды\n\n" . chordsNotificationBody($chords));
    }
});

$router->add('delete', function() use ($song) {
    $song->delete((int)$_POST['id']);
    echo json_encode(['success' => true]);
});
$router->add('reorder', function() use ($song) {
    $song->reorder($_POST['zone'], explode(',', $_POST['ids']));
    echo json_encode(['success' => true]);
});
$router->add('move_zone_only', function() use ($song) {
    $song->moveZone((int)$_POST['id'], $_POST['zone']);
    echo json_encode(['success' => true]);
});

$router->add('edit_lyrics', function() {
    $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    $lyrics = $_POST['lyrics'] ?? null;
    if (!$id || $id < 1 || !is_string($lyrics) || strlen($lyrics) > 65535) { echo json_encode(['success'=>false,'error'=>'Некорректный текст']); return; }
    $db = Database::getInstance();
    if (!$db->fetchOne('SELECT id FROM songs WHERE id=?', [$id])) { echo json_encode(['success'=>false,'error'=>'Песня не найдена']); return; }
    $db->query('UPDATE songs SET lyrics=? WHERE id=?', [$lyrics,$id]);
    echo json_encode(['success'=>true]);
});
$router->add('stage_preferences', function() {
    $u = Auth::user(); $db = Database::getInstance();
    if (isset($_POST['mode'])) {
        $mode = $_POST['mode']; $size = (int)($_POST['size'] ?? 24);
        if (!in_array($mode,['lyrics','chords','cue'],true) || $size<16 || $size>48) { echo json_encode(['success'=>false,'error'=>'Некорректные настройки']); return; }
        $db->query('UPDATE users SET stage_mode=?, stage_font=? WHERE id=?',[$mode,$size,$u['id']]);
    }
    echo json_encode($db->fetchOne('SELECT stage_mode, stage_font FROM users WHERE id=?',[$u['id']]));
});
$router->add('edit_cue', function() {
    $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
    $cue = $_POST['cue'] ?? null;
    if (!$id || $id < 1 || !is_string($cue) || strlen($cue) > 65535) {
        echo json_encode(['success'=>false,'error'=>'Некорректная шпаргалка']); return;
    }
    $db = Database::getInstance();
    $old = $db->fetchOne("SELECT id, name, author, cue FROM songs WHERE id = ?", [$id]);
    if (!$old) {
        echo json_encode(['success'=>false,'error'=>'Песня не найдена']); return;
    }
    if ((string)($old['cue'] ?? '') === $cue) {
        echo json_encode(['success'=>true]); return;
    }
    $db->query("UPDATE songs SET cue = ? WHERE id = ?", [$cue, $id]);
    echo json_encode(['success'=>true]);
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
    $title = trim(($old['author'] ?? '') . ' — ' . $old['name'], " ");
    if (empty($old['author'])) $title = $old['name'];
    $body = trim($cue) === '' ? 'Шпаргалка удалена' : $cue;
    // Keep the VK message below its length limit, including the site link.
    if (preg_match('/^.{3000}/us', $body, $match) && $match[0] !== $body) {
        $body = $match[0] . "\n… Полный текст на сайте";
    }
    Notifier::send("✏️ <b>Изменена песня</b>\n📌 <b>" .
        htmlspecialchars($title, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') .
        "</b>\n\nИзменено: шпаргалка\n\n" .
        htmlspecialchars($body, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'));
});

// ===== СЕТЛИСТЫ =====
$router->add('list_templates', fn() => print json_encode($setlist->list()));

// Validate the full payload before any database mutation.
$parseSetlist = static function (): array {
    $name = $_POST['name'] ?? null;
    $raw = $_POST['song_ids'] ?? null;
    if (!is_string($name) || trim($name) === '' || !is_string($raw)) {
        throw new InvalidArgumentException('Укажите название и состав сетлиста');
    }
    $songs = json_decode($raw);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($songs)) {
        throw new InvalidArgumentException('Некорректный список песен');
    }
    $result = [];
    foreach ($songs as $item) {
        if (!is_object($item) || !isset($item->id, $item->block)
            || !is_int($item->id) || $item->id < 1
            || !is_int($item->block) || $item->block < 1 || $item->block > 1000) {
            throw new InvalidArgumentException('Некорректная песня или номер блока');
        }
        $result[] = ['id' => $item->id, 'block' => $item->block];
    }
    return [trim($name), $result];
};
$setlistError = static function (InvalidArgumentException $e): void {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
};

$router->add('add_template', function() use ($setlist, $parseSetlist, $setlistError) {
    try {
        [$name, $songs] = $parseSetlist();
        $id = $setlist->add($name, $songs);
        echo json_encode(['success' => true, 'id' => $id]);
    } catch (InvalidArgumentException $e) {
        $setlistError($e);
    }
});

$router->add('get_template_songs', fn() => print json_encode(['success' => true, 'songs' => $setlist->getSongs((int)$_POST['id'])]));

$router->add('update_template', function() use ($setlist, $parseSetlist, $setlistError) {
    try {
        $id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($id === false) throw new InvalidArgumentException('Некорректный ID сетлиста');
        [$name, $songs] = $parseSetlist();
        $setlist->update($id, $name, $songs);
        echo json_encode(['success' => true]);
    } catch (InvalidArgumentException $e) {
        $setlistError($e);
    }
});

$router->add('delete_template', function() use ($setlist) {
    $ok = $setlist->delete((int)$_POST['id']);
    if (!$ok) {
        echo json_encode(['success' => false, 'error' => 'Сетлист используется в концертах']);
        exit;
    }
    echo json_encode(['success' => true]);
});

// ===== КОНЦЕРТЫ =====
$validateConcert = static function (array $data): ?string {
    $name = $data['name'] ?? null;
    $date = $data['date'] ?? null;
    if (!is_string($name) || trim($name) === '' || !is_string($date) || !preg_match('/^\d{4}-\d{2}-\d{2}$/D',$date)) return 'Укажите название и дату концерта';
    [$y,$m,$d] = array_map('intval',explode('-',$date));
    if (!checkdate($m,$d,$y)) return 'Некорректная дата концерта';
    foreach (['time','soundcheck_time'] as $field) {
        $value = $data[$field] ?? '';
        if (!is_string($value) || ($value !== '' && !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/D',$value))) return 'Некорректное время концерта';
    }
    foreach (['fee','contacts','comment'] as $field) {
        if (isset($data[$field]) && !is_string($data[$field])) return 'Некорректные данные концерта';
    }
    if (!in_array($data['status'] ?? '0',['0','1',0,1],true)) return 'Некорректный статус концерта';
    $template = $data['template_id'] ?? '';
    if ($template !== '' && $template !== null) {
        $id = filter_var($template,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
        if (!$id || !Database::getInstance()->fetchOne("SELECT id FROM setlists WHERE id=?",[$id])) return 'Сетлист не найден';
    }
    return null;
};
$router->add('list_concerts', fn() => print json_encode($concert->list()));

$router->add('add_concert', function() use ($concert, $validateConcert) {
    if ($error = $validateConcert($_POST)) { echo json_encode(['success'=>false,'error'=>$error]); return; }
    $id = $concert->add($_POST);
    echo json_encode(['success' => true, 'id' => $id]);
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();

    $dateRu = date('d.m.Y', strtotime($_POST['date']));
    $timeStr = !empty($_POST['time']) ? substr($_POST['time'], 0, 5) : '—';
    $scStr = !empty($_POST['soundcheck_time']) ? "🎧 Саунд-чек: " . substr($_POST['soundcheck_time'], 0, 5) . "\n" : '';
    $feeStr = !empty($_POST['fee']) ? "💰 Гонорар: " . htmlspecialchars($_POST['fee']) . "\n" : '';
    $statusEmoji = ((int)($_POST['status'] ?? 0) === 1) ? '✅ Подтверждён' : '🕓 На согласовании';

    Notifier::send(
        "🎤 <b>Новый концерт добавлен!</b>\n" .
        "📌 <b>" . htmlspecialchars($_POST['name']) . "</b>\n" .
        "📅 Дата: <code>$dateRu</code>\n" .
        "🕒 Начало: <code>$timeStr</code>\n" .
        $scStr . $feeStr .
        "📊 Статус: $statusEmoji"
    );
});

$router->add('update_concert', function() use ($concert, $validateConcert) {
    $id = (int) ($_POST['id'] ?? 0);

    if ($id <= 0) {
        http_response_code(400);
        echo json_encode([
            'success' => false,
            'error' => 'Некорректный ID концерта'
        ]);
        return;
    }

    if ($error = $validateConcert($_POST)) { echo json_encode(['success'=>false,'error'=>$error]); return; }
    if (!Database::getInstance()->fetchOne("SELECT id FROM concerts WHERE id=?",[$id])) { echo json_encode(['success'=>false,'error'=>'Концерт не найден']); return; }
    $concert->update($id, $_POST);

    echo json_encode(['success' => true]);
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();

    $esc = static fn($v) => htmlspecialchars((string)$v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $date = !empty($_POST['date']) ? date('d.m.Y', strtotime($_POST['date'])) : '—';
    $time = !empty($_POST['time']) ? substr($_POST['time'], 0, 5) : '—';
    $soundcheck = !empty($_POST['soundcheck_time']) ? substr($_POST['soundcheck_time'], 0, 5) : '—';
    $status = ((int)($_POST['status'] ?? 0) === 1) ? '✅ Подтверждён' : '🕓 На согласовании';
    $message = "✏️ <b>Концерт обновлён!</b>\n" .
        "🎤 <b>" . $esc($_POST['name'] ?? '') . "</b>\n" .
        "📅 Дата: <code>{$date}</code>\n" .
        "🕒 Начало: <code>{$time}</code>\n" .
        "🎧 Саунд-чек: <code>{$soundcheck}</code>\n" .
        "📊 Статус: {$status}\n";
    foreach (['fee'=>'💰 Гонорар', 'contacts'=>'📞 Контакты', 'comment'=>'📝 Комментарий'] as $field=>$label) {
        if (!empty($_POST[$field])) $message .= $label . ': ' . $esc($_POST[$field]) . "\n";
    }
    try { Notifier::send($message,'concert_updated',$id); }
    catch (Throwable $e) { error_log('[update_concert] Notification error: '.$e->getMessage()); }
});

$router->add('delete_concert', function() use ($concert) {
    $c = $concert->delete((int)$_POST['id']);
    echo json_encode(['success' => true]);
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
    if ($c) {
        $dateRu = $c['date'] ? date('d.m.Y', strtotime($c['date'])) : '—';
        $timeStr = $c['time'] ? substr($c['time'], 0, 5) : '—';
        Notifier::send(
            "🗑️ <b>Концерт удалён</b>\n" .
            "📌 <b>" . htmlspecialchars($c['name']) . "</b>\n" .
            "📅 Дата: <code>$dateRu</code>\n" .
            "🕒 Начало: <code>$timeStr</code>"
        );
    }
});

// ===== КОНТЕНТ =====
$router->add('concert_content', function() use ($content) {
    $id = filter_var($_POST['concert_id'] ?? null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
    if (!$id) { echo json_encode(['success'=>false,'error'=>'Некорректный концерт']); return; }
    echo json_encode(['success'=>true,'items'=>$content->forConcert($id)]);
});
$router->add('create_concert_tasks', function() use ($content) {
    $id = filter_var($_POST['concert_id'] ?? null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
    $raw = $_POST['kinds'] ?? null;
    $kinds = is_string($raw) ? json_decode($raw,true) : null;
    $platform = $_POST['platform'] ?? null;
    if (!$id || !is_array($kinds) || !$kinds || count($kinds)>3 ||
        count(array_filter($kinds,'is_string')) !== count($kinds) ||
        !is_string($platform) || !$platform || array_diff(explode(',',$platform),['vk','inst','tg'])) {
        echo json_encode(['success'=>false,'error'=>'Выберите задачи и площадки']); return;
    }
    try {
        echo json_encode(['success'=>true] + $content->createConcertTasks($id,$kinds,implode(',',array_unique(explode(',',$platform)))));
    } catch (InvalidArgumentException $e) {
        echo json_encode(['success'=>false,'error'=>$e->getMessage()]);
    }
});
$router->add('get_content_counts', function() use ($content, $idea, $concert) {
    $month = (int) ($_POST['month'] ?? date('n'));
    $year = (int) ($_POST['year'] ?? date('Y'));
    $platform = $_POST['platform'] ?? '';
    $start = sprintf('%04d-%02d-01', $year, $month);
    $end = date('Y-m-t', strtotime($start));

    echo json_encode([
        'content' => $content->getCounts($month, $year, $platform),
        'concerts' => array_column($concert->getDatesInRange($start, $end), 'date'),
        'ideas' => array_column($idea->getDatesInRange($start, $end), 'date'),
    ]);
});

$router->add('get_content', fn() => print json_encode($content->list($_POST['date'] ?? '', $_POST['platform'] ?? '')));
$router->add('add_content', function() use ($content) {
    echo json_encode(['success' => true, 'id' => $content->add($_POST)]);
});
$router->add('edit_content', function() use ($content) {
    $content->update((int)$_POST['id'], $_POST);
    echo json_encode(['success' => true]);
});
$router->add('move_content', function() use ($content) {
    $content->move((int)$_POST['id'], $_POST['date']);
    echo json_encode(['success' => true]);
});
$router->add('delete_content', function() use ($content) {
    $content->delete((int)$_POST['id']);
    echo json_encode(['success' => true]);
});
$router->add('toggle_content_done', function() use ($content) {
    $content->toggleDone((int)$_POST['id'], (int)$_POST['is_done']);
    echo json_encode(['success' => true]);
});
$router->add('get_all_pending_content', fn() => print json_encode($content->allPending($_POST['platform'] ?? '')));
$router->add('get_concerts_by_date', fn() => print json_encode($concert->getByDate($_POST['date'] ?? '')));

// ===== ИДЕИ =====
$router->add('list_ideas', fn() => print json_encode($idea->list()));
$router->add('add_idea', function() use ($idea) {
    $id=$idea->add($_POST);
    echo json_encode(['success'=>true,'id'=>$id]);
    if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
    Notifier::send('Новая идея: '.htmlspecialchars($_POST['title'], ENT_QUOTES, 'UTF-8'),'idea_added',$id); 
});
$router->add('edit_idea', function() use ($idea) {
    $idea->update((int)$_POST['id'], $_POST);
    echo json_encode(['success' => true]);
});
$router->add('delete_idea', function() use ($idea) {
    $idea->delete((int)$_POST['id']);
    echo json_encode(['success' => true]);
});
$router->add('get_ideas_by_date', fn() => print json_encode($idea->getByDate($_POST['date'] ?? '')));

$router->add('vote_idea', function() use ($idea) { $idea->vote((int)$_POST['id'], !empty($_POST['on'])); echo json_encode(['success'=>true]); });
$router->add('month_content', fn() => print json_encode($content->monthList($_POST['start'], $_POST['end'], $_POST['platform'] ?? '')));
// ===== ДИСПЕТЧЕР =====
$action = $_POST['action'] ?? '';
$router->dispatch($action);