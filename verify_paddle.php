<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require '/var/www/seodiscovertool/auth.php';
try{
    $db=accountDb();$c=paddleConfig('sandbox');
    if(!$c||!databaseIsMysql($db))throw new RuntimeException('Sandbox configuration or MySQL unavailable');
    $q=$db->query("SELECT * FROM paddle_orders WHERE environment='sandbox' ORDER BY created_at DESC LIMIT 5");
    foreach($q->fetchAll() as $order){
        try{$v=paddleReconcileOrder($db,$c,$order);echo 'Sandbox: '.$v['state'].'; paid_until='.$v['paid_until'].'; subscription_status='.($v['subscription_status']??'not recorded').PHP_EOL;}
        catch(Throwable $e){echo 'Sandbox confirmation failed: '.$e->getMessage().PHP_EOL;}
    }
    $q=$db->prepare("SELECT COUNT(*) FROM paddle_orders WHERE environment='sandbox' AND status='completed' AND paid_until>?");$q->execute([time()]);
    if((int)$q->fetchColumn()<1){fwrite(STDERR,"No currently confirmed sandbox payment. Check Paddle Events > Notifications and retry.\n");exit(1);}
    echo "PASS: sandbox payment recorded by the backend; no live charge.\n";
}catch(Throwable $e){fwrite(STDERR,"Sandbox verification failed. Check configuration.\n");exit(1);}
