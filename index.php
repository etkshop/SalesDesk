<?php
require_once __DIR__.'/config.php';
require_once CORE_PATH.'/Database.php';
require_once CORE_PATH.'/Auth.php';
$currentUser = Auth::requireLogin();
require_once CORE_PATH.'/Migrations.php';
Migrations::run();
header('Cache-Control: no-store, private');
/* index.php — Точка входа. Подключает стили, jQuery, SortableJS и модули. */
$scriptVersion = '3.0.13';
?>
<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="stage-user" content="<?= (int)$currentUser['id'] ?>">
<meta name="csrf-token" content="<?= htmlspecialchars(Auth::csrf(), ENT_QUOTES, 'UTF-8') ?>">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Мой Райдер</title>
<link rel="stylesheet" href="public/style.css?v=<?= $scriptVersion ?>">

<!-- PWA -->
<link rel="manifest" href="public/manifest.json?v=<?= $scriptVersion ?>">
<meta name="theme-color" content="#f4f5f9">
<link rel="apple-touch-icon" href="public/icons/icon-192.png?v=<?= $scriptVersion ?>">
</head>
<body>
<script>try{document.documentElement.dataset.theme=localStorage.getItem('raider-theme')||'system'}catch(e){}</script>
<a class="skip-main312" href="#screen-home" id="skip-main312">К основному содержимому</a>
<div class="profile-bar"><strong class="brand">Мой Райдер</strong><details class="account302"><summary><span class="profile-user"><?=htmlspecialchars($currentUser['username'], ENT_QUOTES, 'UTF-8')?></span>
 <span aria-hidden="true">⌄</span></summary><div class="menu302"><small class="version312">Версия <?=htmlspecialchars($scriptVersion, ENT_QUOTES, 'UTF-8')?></small><label>Оформление<select id="theme-select" aria-label="Тема"><option value="system">Системная</option><option value="light">Светлая</option><option value="dark">Тёмная</option></select></label><?php if($currentUser['role']==='admin'):?><a class="profile-icon" href="/admin.php" title="Пользователи" aria-label="Пользователи"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-4M16 3a4 4 0 0 1 0 8"/></svg><span>Пользователи</span></a><?php endif;?>
<form action="/logout.php" method="post" style="margin:0"><input type="hidden" name="csrf" value="<?=htmlspecialchars(Auth::csrf(), ENT_QUOTES, 'UTF-8')?>"><button class="profile-icon" type="submit" title="Выйти" aria-label="Выйти"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></svg><span>Выйти</span></button></form></div></details>
</div>

<!-- Индикатор pull-to-refresh -->
<div id="pull-refresh-indicator">
    <div class="pull-arrow">↓</div>
    <div class="pull-spinner"></div>
    <div class="pull-text">Потяните для обновления</div>
</div>

<!-- ================= ГЛАВНЫЙ ЭКРАН ================= -->
<section id="screen-home" class="screen active">
    <div class="home-container">
        <h1>Главная</h1><div id="home-overview" aria-live="polite">Загрузка…</div>
        <section id="stage-prepared" hidden><h2>Подготовленные программы</h2><p>Доступны без сети, пока приложение открыто. Не закрывайте и не перезагружайте его перед выступлением.</p><div id="stage-prepared-list"></div></section>

    </div>
</section>

<!-- ================= ПЕСНИ ================= -->
<section id="screen-calendar" class="screen"><div id="calendar3"></div></section>
<section id="screen-songs" class="screen"><div class="subnav3"><button type="button" data-screen3="songs" aria-pressed="true">Песни</button><button type="button" data-screen3="setlists" aria-pressed="false">Сетлисты</button></div>
    <div class="toolbar repertoire-toolbar313">
        <div class="search-row313">
            <div class="search-field313"><span id="search-icon313" aria-hidden="true"></span><input type="search" id="search-input" aria-label="Поиск по названию или автору" placeholder="Поиск песен"></div>
            <button type="button" id="filter-toggle313" class="icon-action313" aria-label="Фильтры" aria-expanded="false" aria-controls="filter-panel313" title="Фильтры"><span id="filter-count313" hidden></span></button>
        </div>
        <div class="repertoire-filter-summary"><span id="repertoire-count" role="status" aria-live="polite"></span><button type="button" id="clear-repertoire-filters" hidden>Сбросить</button></div>
        <div id="filter-active313" hidden></div>
        <div id="filter-panel313" hidden>
            <label class="filter-label313">Готовность</label>
            <div class="zone-tabs" role="group" aria-label="Готовность"><button data-zone-filter="" class="active">Все</button><button data-zone-filter="green">Точняки</button><button data-zone-filter="orange">Не точняки</button><button data-zone-filter="red">Новые</button></div>
            <label class="filter-label313">Настроение</label>
            <div class="filter-chips" id="mood-filters" role="group" aria-label="Настроение">
                <button class="chip active" data-mood="">Все</button><button class="chip" data-mood="Медляк">Медляк</button><button class="chip" data-mood="Фон">Фон</button><button class="chip" data-mood="Танцы">Танцы</button><button class="chip" data-mood="Разрыв">Разрыв</button><button class="chip" data-mood="Спец">Спец</button>
            </div>
            <label class="filter-label313" for="ready-filter">Музыкальные материалы</label>
            <select id="ready-filter" aria-label="Музыкальные материалы"><option value="">Все материалы</option><option value="lyrics">Без текста</option><option value="chords">Без аккордов</option><option value="cue">Без шпаргалки</option></select>
        </div>
    </div>
    <p id="repertoire-status" role="status" hidden></p><p id="repertoire-empty" hidden>Ничего не найдено. Измените или сбросьте фильтры.</p><div id="app">
        <?php foreach (['green'=>' Точняки','orange'=>' Не точняки','red'=>' Новые'] as $z=>$title): ?>
        <div class="zone <?= $z ?>">
            <h2 class="zone-header">
                <span><?= $title ?></span>
                <span class="zone-count" id="count-<?= $z ?>">0</span>
            </h2>
            <div class="song-list" id="<?= $z ?>-body"></div>
        </div>
        <?php endforeach; ?>
    </div>
</section>

<!-- ================= СЕТЛИСТЫ ================= -->
<section id="screen-setlists" class="screen"><div class="subnav3"><button type="button" data-screen3="songs" aria-pressed="false">Песни</button><button type="button" data-screen3="setlists" aria-pressed="true">Сетлисты</button></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0"> Мои сетлисты</h2>
        <button id="add-setlist-btn" class="btn-primary" style="background:#6f42c1">+ Создать сетлист</button>
    </div>
    <div id="setlists-templates-container"></div>
</section>

<!-- ================= КОНЦЕРТЫ ================= -->
<section id="screen-concerts" class="screen">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0"> Мои концерты</h2>
        <button id="add-concert-btn" class="btn-primary">+ Добавить концерт</button>
    </div>
    <div class="concert-tabs"><button data-period="future" class="active">Предстоящие</button><button data-period="past">Прошедшие</button></div><div id="setlists-container"></div>
</section>

<!-- ================= КОНТЕНТ ================= -->
<section id="screen-content" class="screen"><h1>Планы</h1><div class="subnav3"><button type="button" data-screen3="content" aria-pressed="true">Контент</button><button type="button" data-screen3="ideas" aria-pressed="false">Идеи</button></div>
<div class="filters302"><select id="content-mode302" aria-label="Период"><option value="upcoming">Предстоящие</option><option value="month">За месяц</option><option value="all">Все задачи</option></select><select id="platform302" aria-label="Площадка"><option value="">Все площадки</option><option value="vk">VK</option><option value="inst">Instagram</option><option value="tg">Telegram</option></select></div>
<div id="content-month302" class="cal3-toolbar" hidden><button id="prev-month" type="button">‹</button><strong id="current-month-year"></strong><button id="next-month" type="button">›</button></div><div id="month-task-list"></div>
</section>

<!-- ================= ИДЕИ ================= -->
<section id="screen-ideas" class="screen"><h1>Планы</h1><div class="subnav3"><button type="button" data-screen3="content" aria-pressed="false">Контент</button><button type="button" data-screen3="ideas" aria-pressed="true">Идеи</button></div>
    <div class="idea-panel">
        <div class="idea-modes" role="group" aria-label="Вид идей">
            <button type="button" data-idea-mode="list" aria-pressed="true">Список</button>
            <button type="button" data-idea-mode="board" aria-pressed="false">Доска</button>
            <button type="button" data-idea-mode="archive" aria-pressed="false">Архив</button>
        </div>
        <div class="filter-chips" id="idea-status-filters">
            <button class="chip active" data-status="">Все статусы</button>
            <button class="chip" data-status="набросок">Набросок</button>
            <button class="chip" data-status="согласовано">Согласовано</button>
            <button class="chip" data-status="в процессе">В процессе</button>
        </div>
        <div class="idea-filters"><select id="idea-category-filter" aria-label="Категория"><option value="">Все категории</option></select><select id="idea-sort" aria-label="Сортировка"><option value="default">По статусу</option><option value="votes">По голосам</option><option value="new">Новые</option></select></div>
    </div>
    <div id="ideas-container"></div>
</section>

<!-- ================= FAB ================= -->
<button type="button" id="fab-add" title="Добавить" aria-label="Добавить">+</button>

<!-- ================= МОДАЛКИ ================= -->
<!-- Песня -->
<div id="modal" class="modal">
    <div class="modal-content">
        <span class="close">×</span>
        <h3 id="modal-title">Добавить песню</h3>
        <form id="song-form">
            <input type="hidden" id="edit-id">
            <input type="hidden" id="form-zone">
            <label>Автор<input type="text" id="form-author"></label>
            <label>Название*<input type="text" id="form-name" required></label>
            <div class="song-form-pair"><label>BPM<input type="number" id="form-bpm" min="0"></label>
            <label>Тональность<input type="text" id="form-key"></label></div>
            <label>Настроение
                <select id="form-mood">
                    <option value="">— выберите —</option>
                    <option>Медляк</option><option>Фон</option>
                    <option>Танцы</option><option>Разрыв</option><option>Спец</option>
                </select>
            </label>
            <label>Аккорды<textarea id="form-chords" rows="4" placeholder="Куплет: Am – F – C – G"></textarea></label>
            <div id="new-song-materials" hidden>
                <label>Текст песни<textarea id="form-lyrics" rows="5" placeholder="Текст песни (необязательно)"></textarea></label>
                <label>Шпаргалка<textarea id="form-cue" rows="4" placeholder="Паузы, вступления, финал…"></textarea></label>
            </div>
            <label>Комментарий<textarea id="form-comment" rows="3"></textarea></label>
            <div class="modal-form-actions">
                <button type="button" class="btn-cancel-modal">Отмена</button>
                <button type="submit">Сохранить</button>
            </div>
        </form>
    </div>
</div>

<div id="chordsModal" class="modal" role="dialog" aria-modal="true" aria-labelledby="chords-title">
    <div class="modal-content">
        <button type="button" class="close-chords btn-cancel-modal" aria-label="Закрыть">×</button>
        <h3 id="chords-title">Аккорды</h3>
        <p id="chords-song-name"></p>
        <p id="chords-song-meta"></p>
        <form id="quick-chords-form">
            <label>Аккорды<textarea id="quick-chords" rows="6" placeholder="Куплет:&#10;Припев:&#10;Бридж:"></textarea></label>
            <div class="modal-form-actions"><button type="button" class="btn-cancel-modal">Отмена</button><button type="submit">Сохранить</button></div>
        </form>
    </div>
</div>

<!-- Выбор зоны -->
<div id="zonePickerModal" class="modal">
    <div class="modal-content">
        <span class="close-zone-picker">×</span>
        <h3>Куда добавить?</h3>
        <button class="zone-pick-btn green-pick" data-zone="green"> Точняки</button>
        <button class="zone-pick-btn orange-pick" data-zone="orange"> Не точняки</button>
        <button class="zone-pick-btn red-pick" data-zone="red"> Новые</button>
    </div>
</div>

<div id="lyricsModal" class="modal" role="dialog" aria-modal="true" aria-labelledby="lyrics-title"><div class="modal-content"><button type="button" id="lyrics-close" class="btn-cancel-modal" aria-label="Закрыть">×</button><h3 id="lyrics-title"></h3><form id="lyrics-form"><div class="cue-tabs"><button type="button" data-lyrics-tag="Куплет">Куплет</button><button type="button" data-lyrics-tag="Припев">Припев</button><button type="button" data-lyrics-tag="Бридж">Бридж</button><button type="button" data-lyrics-tag="Проигрыш">Проигрыш</button><button type="button" data-lyrics-tag="Финал">Финал</button></div><label>Текст песни<textarea id="lyrics-text" rows="10" style="max-height:45vh;overflow:auto" ></textarea></label><button type="submit" class="ui-primary">Сохранить</button></form></div></div>
<div id="cueModal" class="modal" role="dialog" aria-modal="true" aria-labelledby="cue-title">
<div class="modal-content cue-modal">
<button type="button" class="close-cue btn-cancel-modal" aria-label="Закрыть">×</button><h3 id="cue-title">Шпаргалка</h3>
<strong id="cue-song"></strong><p id="cue-meta"></p>
<form id="cue-form">
<div class="cue-tabs"><button type="button" id="cue-edit" aria-pressed="true">Редактор</button><button type="button" id="cue-preview" aria-pressed="false">На сцене</button></div>
<div id="cue-editor"><label>Музыкальные указания<textarea id="cue-text" rows="7" placeholder="Перед припевом — пауза 1 такт"></textarea></label>
<div class="cue-tabs"><button type="button" id="cue-newline">Новая строка</button><button type="button" id="cue-undo">Отменить вставку</button></div>
<label>Быстрый ввод<select id="cue-group"></select></label><div id="cue-tags" class="cue-tags"></div>
<label>Шаблоны<select id="cue-template"><option value="">Выбрать шаблон…</option></select></label>
</div><div id="cue-preview-box" hidden></div>
<div class="modal-form-actions"><button type="button" class="btn-cancel-modal">Отмена</button><button type="submit">Сохранить</button></div>
</form></div></div>

<!-- Шаблон сетлиста -->
<div id="setlistTemplateModal" class="modal">
    <div class="modal-content">
        <span class="close-template">×</span>
        <h3 id="template-modal-title">Новый сетлист</h3>
        <form id="template-form">
            <input type="hidden" id="template-id">
            <label>Название*<input type="text" id="template-name" required></label>
            <div id="template-blocks-container"></div>
            <button id="add-block-btn" type="button" class="add-song-to-block">+ Добавить блок</button>
            <div class="modal-form-actions">
                <button type="button" class="btn-cancel-modal">Отмена</button>
                <button type="submit">Сохранить</button>
            </div>
        </form>
    </div>
</div>

<!-- Концерт -->
<div id="setlistModal" class="modal">
    <div class="modal-content">
        <span class="close-setlist">×</span>
        <h3 id="setlist-modal-title">Новый концерт</h3>
        <form id="setlist-form">
            <input type="hidden" id="setlist-id">
            <label>Название*<input type="text" id="setlist-name" required></label>
            <div class="form-grid-2">
                <label>Дата<input type="date" id="setlist-date" required></label>
                <label>Начало<input type="time" id="setlist-time"></label>
                <label>Саунд-чек<input type="time" id="setlist-soundcheck-time"></label>
                <label>Гонорар<input type="text" id="setlist-fee"></label>
            </div>
            <label>Контакты организаторов<textarea id="setlist-contacts" rows="2"></textarea></label>
			 <label>
    Комментарий
    <textarea
        id="setlist-comment"
        rows="3"
        placeholder="Адрес площадки, пожелания организатора, другая информация..."
    ></textarea>
</label>
            <label>Статус
                <select id="setlist-status">
                    <option value="0"> На согласовании</option>
                    <option value="1"> Подтверждён</option>
                </select>
            </label>
            <label>Сетлист
                <select id="concert-base-setlist">
                    <option value="">— Без сетлиста —</option>
                    <option value="__new__">+ Создать новый сетлист…</option>
                </select>
            </label>
            <button type="button" id="open-concert-setlist" class="add-song-to-block" style="display:none"> Открыть сетлист</button>
            <div class="modal-form-actions">
                <button type="button" class="btn-cancel-modal">Отмена</button>
                <button type="submit">Сохранить концерт</button>
            </div>
        </form>
    </div>
</div>

<!-- Выбор песен -->
<div id="editConcertSongsModal" class="modal">
    <div class="modal-content">
        <span class="close-edit-songs">×</span>
        <h3 id="song-picker-title">Выберите песни</h3>
        <input type="text" id="song-picker-search" placeholder=" Поиск…" style="width:100%;padding:10px 12px;margin-bottom:10px;border:1px solid #d1d5db;border-radius:8px;font-family:inherit;font-size:.95rem;">
        <p id="song-picker-count" role="status" aria-live="polite">Выбрано песен: 0</p>
        <div id="edit-concert-songs-list" style="max-height:60vh;overflow-y:auto"></div>
        <div class="modal-form-actions">
            <button type="button" class="btn-cancel-modal">Отмена</button>
            <button id="save-edited-songs" class="add-song-to-block" style="background:#28a745;color:#fff;border:none">Применить изменения</button>
        </div>
    </div>
</div>

<!-- Контент -->
<div id="contentModal" class="modal">
    <div class="modal-content">
        <span class="close-content">×</span>
        <h3 id="content-modal-title">Добавить контент</h3>
        <form id="content-form">
            <input type="hidden" id="content-id">
            <div class="form-grid-2">
                <label>Дата<input type="date" id="content-date" required></label>
                <label>Время<input type="time" id="content-time"></label>
            </div>
            <label>Площадка
                <select id="content-platform" multiple size="3" required>
                    <option value="vk">VK</option>
                    <option value="inst">Instagram</option>
                    <option value="tg">Telegram</option>
                </select>
            </label>
            <label>Тема*<input type="text" id="content-topic" required></label>
            <label>Тип
                <select id="content-type">
                    <option value="пост">Пост</option>
                    <option value="reels">Reels</option>
                    <option value="stories">Stories</option>
                    <option value="text">Текст</option>
                </select>
            </label>
            <label>Идея<textarea id="content-idea" rows="3"></textarea></label>
<label>Статус<select id="content-stage"><option value="planned">Запланировано</option><option value="working">В работе</option><option value="ready">Готово к публикации</option><option value="published">Опубликовано</option></select></label>
<label>Концерт<select id="content-concert"><option value="">Без привязки</option></select></label>
<label>Текст публикации<textarea id="content-publication" rows="4"></textarea></label><label>Ссылки на материалы<textarea id="content-materials" rows="2"></textarea></label><label>Чек-лист (один пункт на строку; [x] — выполнен)<textarea id="content-checklist" rows="4"></textarea></label>
            <div class="modal-form-actions">
                <button type="button" class="btn-cancel-modal">Отмена</button>
                <button type="submit">Сохранить</button>
            </div>
        </form>
    </div>
</div>

<!-- Идея -->
<div id="ideaModal" class="modal">
    <div class="modal-content">
        <span class="close-idea">×</span>
        <h3 id="idea-modal-title">Новая идея</h3>
        <form id="idea-form">
            <input type="hidden" id="idea-id">
            <label>Название*<input type="text" id="idea-title" required></label>
            <div class="form-grid-2">
                <label>Важность
                    <select id="idea-importance">
                        <option value="средняя">Средняя</option>
                        <option value="важная"> Важная</option>
                    </select>
                </label>
                <label>Статус
                    <select id="idea-status">
                        <option value="набросок"> Набросок</option>
                        <option value="согласовано"> Согласовано</option>
                        <option value="в процессе">В процессе</option>
                        <option value="реализована"> Реализована</option>
                    </select>
                </label>
            </div>
            <label>
                <span style="display:flex;align-items:center;gap:8px">
                    Назначить дату
                    <input type="date" id="idea-date" style="flex:1">
                    <button type="button" id="idea-clear-date" style="background:#dc3545;color:#fff;border:none;border-radius:6px;padding:4px 10px;font-size:.8rem;cursor:pointer">✕</button>
                </span>
            </label>
            <label>Категория<select id="idea-category"></select></label><label>Ссылки<textarea id="idea-links" rows="2"></textarea></label><label>Текст заметки<textarea id="idea-text" rows="6"></textarea></label>
            <div class="modal-form-actions">
                <button type="button" class="btn-cancel-modal">Отмена</button>
                <button type="submit">Сохранить</button>
            </div>
        </form>
    </div>
</div>

<!-- ================= НИЖНЯЯ НАВИГАЦИЯ ================= -->
<nav class="bottom-nav">
<a href="#" class="nav-item" data-target="home"><span class="nav-icon" aria-hidden="true"></span><span class="nav-label">Главная</span></a>
<a href="#" class="nav-item" data-target="calendar"><span class="nav-icon" aria-hidden="true"></span><span class="nav-label">Календарь</span></a>
<a href="#" class="nav-item" data-target="songs"><span class="nav-icon" aria-hidden="true"></span><span class="nav-label">Репертуар</span></a>
<a href="#" class="nav-item" data-target="concerts"><span class="nav-icon" aria-hidden="true"></span><span class="nav-label">Концерты</span></a>
<a href="#" class="nav-item" data-target="content"><span class="nav-icon" aria-hidden="true"></span><span class="nav-label">Планы</span></a>

</nav>

<!-- Индикатор офлайн -->
<div id="connection-status"> Нет подключения к интернету. Доступны только данные, уже загруженные в открытом приложении.</div>

<!-- jQuery + Sortable -->
<script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/sortablejs@1.15.0/Sortable.min.js"></script>

<!-- Модули приложения -->
<div id="rider-toast" role="status" aria-live="polite" aria-atomic="true"></div>
<div id="startup-error" hidden style="position:fixed;inset:0;z-index:99999;background:#fff;color:#192338;padding:32px;font:16px system-ui">Не удалось запустить приложение. Проверьте соединение.<p><a href="/index.php">Повторить загрузку</a> · <a href="/login.php">Вход</a></p></div>
<script type="module">
import('./public/app.js?v=<?= $scriptVersion ?>').catch(function() { document.getElementById('startup-error').hidden = false; });
</script>

<script src="/public/session-recovery.js?v=3.0.3"></script>
<script>window.addEventListener('pageshow', function(e) { if (e.persisted) location.reload(); });</script>
</body>
</html>