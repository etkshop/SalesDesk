<?php
// core/VK.php — отправка уведомлений ВКонтакте

class VK
{
    public static function send(string $text, ?int $randomId = null): bool
    {
        if (!VK_NOTIFY_ENABLED) {
            return false;
        }

        // Telegram использует HTML, VK — обычный текст
        $text = html_entity_decode(
            strip_tags($text),
            ENT_QUOTES | ENT_HTML5,
            'UTF-8'
        );

        $text .= "\n\n🔗 " . SITE_URL;

        $params = [
            'access_token' => VK_ACCESS_TOKEN,
            'v'            => VK_API_VERSION,
            'peer_id'      => VK_PEER_ID,
            'random_id'    => $randomId ?? random_int(1, 2147483647),
            'message'      => $text,
        ];

        $ch = curl_init(
            'https://api.vk.com/method/messages.send'
        );

        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_PROXY          => '',
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_POSTFIELDS     => http_build_query($params),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT        => 10,
            CURLOPT_HTTPHEADER     => [
                'Content-Type: application/x-www-form-urlencoded',
            ],
        ]);

        $result = curl_exec($ch);
        $error = curl_error($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $data = is_string($result)
            ? json_decode($result, true)
            : null;

        $success = $httpCode === 200
            && is_array($data)
            && isset($data['response'])
            && !isset($data['error']);

        if (!$success) {
            error_log(
                'VK notification failed: HTTP ' . $httpCode .
                ' | VK error code: ' . (int)($data['error']['error_code'] ?? 0) .
                ' | transport error: ' . ($error !== '' ? 'yes' : 'no')
            );
        }

        return $success;
    }
}
