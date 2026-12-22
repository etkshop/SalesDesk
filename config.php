<?php
// Credentials are provided by the environment or an untracked local configuration.
$local = is_file(__DIR__ . '/config.local.php') ? require __DIR__ . '/config.local.php' : [];
if (!is_array($local)) {
    throw new RuntimeException('Invalid local configuration');
}
$setting = static function (string $key, $default = '') use ($local) {
    $value = getenv($key);
    return $value !== false ? $value : ($local[$key] ?? $default);
};
$flag = static function (string $key) use ($setting): bool {
    return filter_var($setting($key, false), FILTER_VALIDATE_BOOLEAN);
};
define('DB_HOST', $setting('DB_HOST', 'localhost'));
define('DB_NAME', $setting('DB_NAME'));
define('DB_USER', $setting('DB_USER'));
define('DB_PASS', $setting('DB_PASS'));
define('TG_BOT_TOKEN', $setting('TG_BOT_TOKEN'));
define('TG_CHAT_ID', $setting('TG_CHAT_ID'));
define('TG_NOTIFY_ENABLED', $flag('TG_NOTIFY_ENABLED'));
define('TG_PROXY_URL', $setting('TG_PROXY_URL'));
define('TG_PROXY_SECRET', $setting('TG_PROXY_SECRET'));
define('VK_NOTIFY_ENABLED', $flag('VK_NOTIFY_ENABLED'));
define('VK_ACCESS_TOKEN', $setting('VK_ACCESS_TOKEN'));
define('VK_PEER_ID', (int) $setting('VK_PEER_ID', 0));
define('VK_API_VERSION', $setting('VK_API_VERSION', '5.199'));
define('SITE_URL', $setting('SITE_URL'));
define('SITE_NAME', $setting('SITE_NAME', 'Мой Райдер'));
define('BASE_PATH', __DIR__);
define('CORE_PATH', BASE_PATH . '/core');
define('MODELS_PATH', BASE_PATH . '/models');
unset($local, $setting, $flag);
