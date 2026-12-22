<?php
require_once __DIR__.'/config.php';
require_once CORE_PATH.'/Database.php';
require_once CORE_PATH.'/Auth.php';
Auth::requireLogin();
if ($_SERVER['REQUEST_METHOD']!=='POST') { http_response_code(405); exit('Method not allowed'); }
Auth::checkCsrf($_POST['csrf'] ?? null);
Auth::logout();
header('Cache-Control: no-store, private, max-age=0');
header('Pragma: no-cache');
header('Location: /login.php',true,303); exit;
