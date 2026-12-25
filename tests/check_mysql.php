<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
// Setup runs this script through stdin as www-data, while root reads the private checkout.
$source=getenv('SDT_CHECK_WEBROOT')?:__DIR__.'/../src';
require $source.'/auth.php';
require $source.'/analytics.php';
require $source.'/search-cache.php';
require $source.'/tool-usage.php';
try{
    $db=accountDb();
    if(!databaseIsMysql($db)||$db!==analyticsDb()||$db->query('SELECT DATABASE()')->fetchColumn()!=='seodiscovertool')throw new RuntimeException('Wrong database');
    foreach(['users','usage','auth_limits','pro_interest','guest_quota','guest_spend','visitors','visitor_days','user_activity','schema_migrations','search_cache','tool_usage_daily','paddle_orders','paddle_receipts','paddle_revocations'] as $table)$db->query('SELECT 1 FROM `'.$table.'` LIMIT 1')->closeCursor();
    analyticsUserRows($db,1,'all',time());
    $owner=analyticsOwnerId($db);
    if($owner>0){$q=$db->prepare('SELECT * FROM users WHERE id=?');$q->execute([$owner]);publicAccount($q->fetch());}
    // Verify native MySQL BLOB binding, hit accounting and update privileges without keeping test data.
    $db->beginTransaction();
    try{
        $key=hash('sha256','cache-smoke:'.bin2hex(random_bytes(16)));$now=time();
        $data=['ok'=>true,'items'=>[['keyword'=>'sample']],'source'=>'labs','total'=>1];
        if(!searchCacheWriteDb($db,'keywords',$key,$data,$now,SEARCH_CACHE_STANDARD_TTL))throw new RuntimeException('Cache write');
        $entry=searchCacheReadDb($db,'keywords',$key,SEARCH_CACHE_STANDARD_TTL,$now);
        if(!$entry||$entry['data']!==searchCacheClean('keywords',$data))throw new RuntimeException('Cache read');
        $toolDay='2000-01-01';$q=$db->prepare("SELECT requests FROM tool_usage_daily WHERE day=? AND tool='ideas' AND plan='guest'");$q->execute([$toolDay]);$before=(int)$q->fetchColumn();
        toolUsageRecord($db,'ideas','guest',$toolDay,1);
        $q->execute([$toolDay]);if((int)$q->fetchColumn()!==$before+1)throw new RuntimeException('Tool counters');
        $q=$db->prepare('SELECT hits FROM search_cache WHERE cache_type=? AND cache_key=?');$q->execute(['keywords',$key]);if((int)$q->fetchColumn()!==1)throw new RuntimeException('Cache hits');
    }finally{if($db->inTransaction())$db->rollBack();}
    echo "PASS: cuentas, cuotas, panel y caché comprimido usando MySQL con el usuario de la aplicación\n";
}catch(Throwable $e){fwrite(STDERR,"MySQL no pasó la comprobación de lectura. Revisa permisos y extensiones PHP.\n");exit(1);}
