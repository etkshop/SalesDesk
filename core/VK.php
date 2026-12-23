<?php
// VK response classification contains only numeric diagnostics; never store the token or request body.
class VK {
    public static function classify(int $httpCode, int $transportCode, $result): array {
        $data = is_string($result) ? json_decode($result,true) : null;
        $vkError = is_array($data) ? (int)($data['error']['error_code'] ?? 0) : 0;
        $status = 'uncertain';
        if ($transportCode === 0 && $httpCode === 200 && is_array($data)) {
            if ($vkError > 0) $status = 'failed';
            elseif (!isset($data['error']) && isset($data['response']) &&
                (is_int($data['response']) || (is_string($data['response']) && ctype_digit($data['response']))) &&
                (int)$data['response'] > 0) $status = 'accepted';
        }
        // Connection/DNS failures occur before delivery. A timeout or an unexpected
        // response is ambiguous: do not automatically send a new message.
        if (in_array($transportCode,[5,6,7],true)) $status = 'failed';
        return ['status'=>$status,'http_code'=>$httpCode,'vk_error'=>$vkError,'transport_code'=>$transportCode];
    }
    public static function deliver(string $text, int $randomId): array {
        if (!VK_NOTIFY_ENABLED || !defined('VK_ACCESS_TOKEN') || VK_ACCESS_TOKEN === '' ||
            !defined('VK_PEER_ID') || !(int)VK_PEER_ID || !function_exists('curl_init')) {
            return ['status'=>'failed','http_code'=>0,'vk_error'=>0,'transport_code'=>-1];
        }
        $text = html_entity_decode(strip_tags($text), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $suffix = "\n\n🔗 " . SITE_URL;
        // Bound by bytes, while preserving valid UTF-8. Leave room for the link.
        $limit = max(0, 3900 - strlen($suffix));
        if (strlen($text) > $limit) {
            $text = substr($text,0,max(0,$limit-4));
            while ($text !== '' && preg_match('//u',$text)!==1) $text=substr($text,0,-1);
            $text .= '…';
        }
        $params = ['access_token'=>VK_ACCESS_TOKEN,'v'=>VK_API_VERSION,'peer_id'=>VK_PEER_ID,
            'random_id'=>$randomId,'message'=>$text.$suffix];
        $ch = curl_init('https://api.vk.com/method/messages.send');
        if (!$ch) return ['status'=>'failed','http_code'=>0,'vk_error'=>0,'transport_code'=>-1];
        try {
            if (!curl_setopt_array($ch, [
                CURLOPT_POST=>true,CURLOPT_PROXY=>'',CURLOPT_SSL_VERIFYPEER=>true,
                CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_POSTFIELDS=>http_build_query($params),
                CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>10,
                CURLOPT_HTTPHEADER=>['Content-Type: application/x-www-form-urlencoded']
            ])) return ['status'=>'failed','http_code'=>0,'vk_error'=>0,'transport_code'=>-1];
            $result = curl_exec($ch);
            return self::classify((int)curl_getinfo($ch,CURLINFO_HTTP_CODE),curl_errno($ch),$result);
        } finally { curl_close($ch); }
    }
    public static function send(string $text, ?int $randomId = null): bool {
        $result = self::deliver($text,$randomId ?? random_int(1,2147483647));
        if ($result['status'] !== 'accepted') error_log('[VK] '.$result['status'].' HTTP '.$result['http_code'].' VK '.$result['vk_error'].' transport '.$result['transport_code']);
        return $result['status'] === 'accepted';
    }
}
