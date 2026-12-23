<?php
// CLI smoke tests, no network and no database required.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__.'/../core/NotificationJournal.php';
function expect($actual,$expected,string $label): void {
    if($actual!==$expected) throw new RuntimeException($label.': '.var_export($actual,true));
}
foreach ([
 [200,0,'{"response":42}','accepted'],
 [200,0,'{"error":{"error_code":6}}','failed'],
 [200,0,'{"response":0}','uncertain'],
 [200,0,'invalid','uncertain'],
 [0,28,false,'uncertain'],
 [0,7,false,'failed'],
 [503,0,'{}','uncertain'],
] as [$http,$transport,$body,$expected]) expect(VK::classify($http,$transport,$body)['status'],$expected,'response classification');
foreach ([
 ['failed',1,200,6,0,true],['failed',3,200,6,0,false],
 ['failed',1,0,0,7,true],['failed',1,200,5,0,false],
 ['uncertain',1,0,0,28,false],['sending',1,0,0,0,false],
 ['accepted',1,200,0,0,false],['pending',0,0,0,0,true],['failed',1,200,10,0,false]
] as [$status,$attempts,$http,$vk,$transport,$expected])
 expect(NotificationJournal::canRetry(['status'=>$status,'attempts'=>$attempts,'http_code'=>$http,'vk_error'=>$vk,'transport_code'=>$transport]),$expected,'retry policy');
echo "16 notification checks passed\n";
