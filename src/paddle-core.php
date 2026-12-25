<?php
declare(strict_types=1);
// Paddle Billing. Server-only configuration; never expose API keys or webhook secrets.
const PADDLE_MONTHLY_CENTS=1799;
function paddleConfig(?string $environment=null): ?array {
    // Existing sandbox notifications retain their own credentials after launch.
    $environment??=is_file(SEO_CONFIG.'/paddle-live.enabled')?'live':'sandbox';
    if(!in_array($environment,['sandbox','live'],true))return null;
    $file=SEO_CONFIG.($environment==='live'?'/paddle-live.json':'/paddle.json');
    if(!is_file($file))return null;
    $c=json_decode((string)@file_get_contents($file),true);
    if(!is_array($c)||($c['environment']??null)!==$environment||
       !paddleId($c['price_id']??null,'pri')||
       !is_string($c['api_key']??null)||!str_starts_with($c['api_key'],$c['environment']==='sandbox'?'pdl_sdbx_apikey_':'pdl_live_apikey_')||
       !is_string($c['client_token']??null)||!str_starts_with($c['client_token'],$c['environment']==='sandbox'?'test_':'live_')||
       !is_string($c['webhook_secret']??null)||strlen($c['webhook_secret'])<16||
       ($c['environment']==='sandbox'&&!filter_var($c['tester_email']??'',FILTER_VALIDATE_EMAIL)))
        throw new RuntimeException('Invalid billing configuration');
    return $c;
}
function paddleId(mixed $id,string $prefix): bool {
    return is_string($id)&&preg_match('/^'.preg_quote($prefix,'/').'_[a-z0-9]{26}$/D',$id)===1;
}
function paddleEligible(array $c, array $user): bool {
    if(empty($user['verified'])||!empty($user['blocked']))return false;
    if($c['environment']==='sandbox')return strcasecmp($user['email'],$c['tester_email'])===0;
    return roleFor($user)!=='admin';
}
function paddleSignature(string $raw,string $header,string $secret,int $now): bool {
    $ts=null;
    $signatures=[];
    foreach(explode(';',$header) as $part){
        [$k,$v]=array_pad(explode('=',trim($part),2),2,'');
        if($k==='ts'){if($ts!==null||!ctype_digit($v)||strlen($v)>12)return false;$ts=$v;}
        if($k==='h1'&&preg_match('/^[a-f0-9]{64}$/D',$v))$signatures[]=$v;
    }
    if($ts===null||abs($now-(int)$ts)>300)return false;
    $expected=hash_hmac('sha256',$ts.':'.$raw,$secret);
    foreach($signatures as $s)if(hash_equals($expected,$s))return true;
    return false;
}
function paddleApi(array $c,string $path,?array $body=null): array {
    $base=$c['environment']==='sandbox'?'https://sandbox-api.paddle.com':'https://api.paddle.com';
    $ch=curl_init($base.$path);
    $opts=[CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>5,CURLOPT_TIMEOUT=>15,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_HTTPHEADER=>['Authorization: Bearer '.$c['api_key'],'Content-Type: application/json','Paddle-Version: 1']];
    if($body!==null){$opts[CURLOPT_POST]=true;$opts[CURLOPT_POSTFIELDS]=json_encode($body,JSON_THROW_ON_ERROR);}
    curl_setopt_array($ch,$opts);$raw=curl_exec($ch);$code=curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
    $json=is_string($raw)?json_decode($raw,true):null;
    if($code<200||$code>=300||!is_array($json['data']??null))throw new RuntimeException('Paddle API request failed',($code>=400&&$code<500)?$code:503);
    return $json['data'];
}
function paddlePriceValid(array $price,array $c): bool {
    return ($price['id']??null)===$c['price_id']&&($price['status']??null)==='active'&&
        ($price['unit_price']['amount']??null)===(string)PADDLE_MONTHLY_CENTS&&($price['unit_price']['currency_code']??null)==='USD'&&
        ($price['billing_cycle']['interval']??null)==='month'&&($price['billing_cycle']['frequency']??null)===1&&
        ($price['tax_mode']??null)==='internal'&&empty($price['trial_period'])&&empty($price['unit_price_overrides']);
}
function paddleLockUser(PDO $db,int $id): void {
    $q=$db->prepare('SELECT id FROM users WHERE id=?'.(databaseIsMysql($db)?' FOR UPDATE':''));
    $q->execute([$id]);if(!$q->fetchColumn())throw new RuntimeException('Unknown account');
}
function paddleLatest(PDO $db,int $id,string $environment): ?array {
    $q=$db->prepare('SELECT * FROM paddle_orders WHERE user_id=? AND environment=? ORDER BY created_at DESC, reference DESC LIMIT 1');
    $q->execute([$id,$environment]);return $q->fetch()?:null;
}
function paddleLookup(PDO $db,string $ref,string $env): ?array {
    $q=$db->prepare('SELECT * FROM paddle_orders WHERE reference=? AND environment=?');$q->execute([$ref,$env]);return $q->fetch()?:null;
}
function paddleBySubscription(PDO $db,string $sub,string $env): ?array {
    $q=$db->prepare('SELECT * FROM paddle_orders WHERE subscription_id=? AND environment=?');$q->execute([$sub,$env]);return $q->fetch()?:null;
}
function paddleOrderView(?array $order): array {
    return ['state'=>$order['status']??'none','paid_until'=>(int)($order['paid_until']??0),'subscription_status'=>$order['subscription_status']??null,
      'can_manage'=>paddleId($order['customer_id']??null,'ctm'),'transaction_id'=>($order['status']??'')==='open'?$order['transaction_id']:null];
}
function paddleStart(PDO $db,array $c,array $user): array {
    if($c['environment']==='live'&&is_file(SEO_CONFIG.'/paddle-purchases.paused'))throw new RuntimeException('New purchases paused',409);
    // The only source of prices is the private server configuration.
    $price=paddleApi($c,'/prices/'.$c['price_id']);
    if(!paddlePriceValid($price,$c))throw new RuntimeException('Billing price configuration does not match the monthly USD plan',409);
    $id=(int)$user['id'];$env=$c['environment'];
    $db->beginTransaction();
    try {
        paddleLockUser($db,$id);
        $old=paddleLatest($db,$id,$env);
        if($old&&!in_array($old['status'],['failed','cancelled'],true)){
            $db->commit();return paddleOrderView($old);
        }
        if($old&&(int)$old['paid_until']>time()){$db->commit();return paddleOrderView($old);}
        $ref=bin2hex(random_bytes(32));$now=time();
        $db->prepare("INSERT INTO paddle_orders(reference,user_id,environment,price_id,status,created_at,updated_at) VALUES(?,?,?,?,'creating',?,?)")->execute([$ref,$id,$env,$c['price_id'],$now,$now]);
        $db->commit();
    }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    try {
        $t=paddleApi($c,'/transactions',['items'=>[['price_id'=>$c['price_id'],'quantity'=>1]],'currency_code'=>'USD','collection_mode'=>'automatic','custom_data'=>['sdt_order'=>$ref,'sdt_terms'=>'2026-12-25']]);
        if(!paddleId($t['id']??null,'txn')||($t['custom_data']['sdt_order']??null)!==$ref||!in_array($t['status']??null,['draft','ready'],true))throw new RuntimeException('Unexpected transaction');
        $q=$db->prepare("UPDATE paddle_orders SET transaction_id=?,status='open',updated_at=? WHERE reference=? AND status='creating'");
        $q->execute([$t['id'],time(),$ref]);
    }catch(Throwable $e){
        // Ambiguous failures must never create a second billable transaction.
        $failed=in_array($e->getCode(),[400,401,403,404,422],true)?'failed':'unknown';
        $db->prepare("UPDATE paddle_orders SET status=?,updated_at=? WHERE reference=? AND status='creating'")->execute([$failed,time(),$ref]);
        throw $e;
    }
    return paddleOrderView(paddleLookup($db,$ref,$env));
}
function paddlePaidTransaction(array $t,array $order): bool {
    $items=$t['items']??null;
    return ($t['status']??null)==='completed'&&paddleId($t['id']??null,'txn')&&
       paddleId($t['subscription_id']??null,'sub')&&paddleId($t['customer_id']??null,'ctm')&&
       ($t['currency_code']??null)==='USD'&&($t['collection_mode']??null)==='automatic'&&
       ($t['custom_data']['sdt_order']??null)===$order['reference']&&
       is_array($items)&&count($items)===1&&($items[0]['price']['id']??null)===$order['price_id']&&
       ($items[0]['quantity']??null)===1&&($t['details']['totals']['grand_total']??null)===(string)PADDLE_MONTHLY_CENTS&&
       (!isset($order['subscription_id'])||$order['subscription_id']===$t['subscription_id'])&&
       (!isset($order['customer_id'])||$order['customer_id']===$t['customer_id'])&&
       (isset($order['subscription_id'])||!isset($order['transaction_id'])||$order['transaction_id']===$t['id']);
}
function paddleTime(mixed $v): int {
    if(!is_string($v)||!preg_match('/^\d{4}-\d{2}-\d{2}T/',$v))return 0;
    $t=strtotime($v);return $t===false?0:$t;
}
function paddleRefreshAccess(PDO $db,array $order): void {
    $q=$db->prepare("SELECT COALESCE(MAX(r.paid_until),0) FROM paddle_receipts r WHERE r.order_reference=? AND NOT EXISTS(SELECT 1 FROM paddle_revocations x WHERE x.environment=r.environment AND x.transaction_id=r.transaction_id)");
    $q->execute([$order['reference']]);$until=(int)$q->fetchColumn();
    $db->prepare('UPDATE paddle_orders SET paid_until=?,updated_at=? WHERE reference=?')->execute([$until,time(),$order['reference']]);
    if($order['environment']!=='live'||!paddleId($order['subscription_id']??null,'sub'))return; // Sandbox can NEVER grant commercial privileges.
    $q=$db->prepare('SELECT COALESCE(MAX(paid_until),0) FROM paddle_orders WHERE user_id=? AND environment=?');$q->execute([(int)$order['user_id'],'live']);$paid=(int)$q->fetchColumn();
    // Once a live subscription is linked, access follows paid billing periods.
    $db->prepare("UPDATE users SET plan=?,approved=CASE WHEN ?='pro' THEN 1 ELSE approved END WHERE id=?")->execute([$paid>time()?'pro':'free',$paid>time()?'pro':'free',(int)$order['user_id']]);
}
function paddleEntitled(PDO $db,int $id,int $now): ?bool {
    $q=$db->prepare("SELECT COUNT(*),COALESCE(MAX(paid_until),0) FROM paddle_orders WHERE user_id=? AND environment='live' AND subscription_id IS NOT NULL");
    $q->execute([$id]);$r=$q->fetch(PDO::FETCH_NUM);
    return (int)$r[0]===0?null:(int)$r[1]>$now;
}
function paddleOrderFromEvent(PDO $db,array $c,array $data): ?array {
    $ref=$data['custom_data']['sdt_order']??null;
    if(is_string($ref)&&preg_match('/^[a-f0-9]{64}$/D',$ref)){
        $order=paddleLookup($db,$ref,$c['environment']);if($order)return $order;
    }
    $sub=$data['subscription_id']??$data['id']??null;
    return paddleId($sub,'sub')?paddleBySubscription($db,$sub,$c['environment']):null;
}
function paddleRecordCompleted(PDO $db,array $c,array $order,array $t): void {
    $env=$c['environment'];
        if(!paddlePaidTransaction($t,$order))throw new RuntimeException('Transaction does not match purchase');
        $sub=paddleApi($c,'/subscriptions/'.$t['subscription_id']);
        if(($sub['id']??null)!==$t['subscription_id']||($sub['customer_id']??null)!==$t['customer_id']||($sub['custom_data']['sdt_order']??null)!==$order['reference'])throw new RuntimeException('Subscription does not match purchase');
        $subStatus=$sub['status']??'';
        if(!in_array($subStatus,['active','past_due','paused','canceled','trialing'],true))throw new RuntimeException('Invalid subscription status');
        $until=paddleTime($t['billing_period']['ends_at']??null);
        if(!$until){
            $until=paddleTime($sub['current_billing_period']['ends_at']??null);
            $start=paddleTime($sub['current_billing_period']['starts_at']??null);
            $billed=paddleTime($t['billed_at']??$t['created_at']??null);
            if(!$start||!$billed||abs($start-$billed)>86400)throw new RuntimeException('Uncertain initial billing period');
        }
        if(!$until||$until>time()+35*86400)throw new RuntimeException('Invalid paid period');
        $db->beginTransaction();
        try{
            paddleLockUser($db,(int)$order['user_id']);$order=paddleLookup($db,$order['reference'],$env);
            if(!paddlePaidTransaction($t,$order))throw new RuntimeException('Purchase changed');
            $db->prepare("UPDATE paddle_orders SET transaction_id=COALESCE(transaction_id,?),subscription_id=?,customer_id=?,subscription_status=?,status=CASE WHEN ?='canceled' OR status='cancelled' THEN 'cancelled' ELSE 'completed' END WHERE reference=?")->execute([$t['id'],$t['subscription_id'],$t['customer_id'],$subStatus,$subStatus,$order['reference']]);
            $q=$db->prepare(databaseIsMysql($db)?'INSERT INTO paddle_receipts(transaction_id,environment,order_reference,paid_until) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE transaction_id=transaction_id':'INSERT INTO paddle_receipts(transaction_id,environment,order_reference,paid_until) VALUES(?,?,?,?) ON CONFLICT(environment,transaction_id) DO NOTHING');
            $q->execute([$t['id'],$env,$order['reference'],$until]);
            paddleRefreshAccess($db,paddleLookup($db,$order['reference'],$env));$db->commit();
        }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function paddleReconcileOrder(PDO $db,array $c,array $order): array {
    // Read-only provider query, no new charge. Used if delivery is delayed.
    if($order['status']==='open'&&paddleId($order['transaction_id']??null,'txn')){
        $t=paddleApi($c,'/transactions/'.$order['transaction_id']);
        if(($t['status']??null)==='completed')paddleRecordCompleted($db,$c,$order,$t);
        elseif(($t['status']??null)==='canceled')$db->prepare("UPDATE paddle_orders SET status='cancelled',updated_at=? WHERE reference=? AND status='open'")->execute([time(),$order['reference']]);
    }
    return paddleOrderView(paddleLookup($db,$order['reference'],$c['environment']));
}
function paddleProcess(PDO $db,array $c,array $event): void {
    $type=$event['event_type']??'';$d=$event['data']??null;
    if(!is_array($d))throw new RuntimeException('Invalid event');
    $env=$c['environment'];
    if($type==='transaction.completed'){
        $order=paddleOrderFromEvent($db,$c,$d);if(!$order)return;
        if(!paddleId($d['id']??null,'txn'))throw new RuntimeException('Invalid transaction id');
        // A signed event is only a trigger; verify status against the Paddle API.
        $t=paddleApi($c,'/transactions/'.$d['id']);
        paddleRecordCompleted($db,$c,$order,$t);
    }elseif(str_starts_with($type,'subscription.')){

        if(!paddleId($d['id']??null,'sub'))return;
        $order=paddleOrderFromEvent($db,$c,$d);if(!$order)return;
        $sub=paddleApi($c,'/subscriptions/'.$d['id']);
        if(($sub['custom_data']['sdt_order']??null)!==$order['reference']||!paddleId($sub['customer_id']??null,'ctm'))return;
        if(isset($order['subscription_id'])&&$order['subscription_id']!==$sub['id'])return;
        $status=$sub['status']??'';if(!in_array($status,['active','past_due','paused','canceled','trialing'],true))return;
        // Subscription events never grant access. Only completed matching transactions do.
        $db->beginTransaction();
        try{
            paddleLockUser($db,(int)$order['user_id']);$order=paddleLookup($db,$order['reference'],$env);
            // Do not bind unconfirmed subscriptions or permit a second purchase before initial payment settles.
            if($order['subscription_id']===$sub['id']){
                $db->prepare("UPDATE paddle_orders SET subscription_status=?,status=CASE WHEN ?='canceled' THEN 'cancelled' ELSE status END WHERE reference=?")->execute([$status,$status,$order['reference']]);
            }
            $db->commit();
        }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }elseif(in_array($type,['adjustment.created','adjustment.updated'],true)){
        if(!paddleId($d['id']??null,'adj'))return;
        $a=paddleApi($c,'/adjustments/'.$d['id']);
        if(!in_array($a['action']??null,['refund','chargeback'],true)||($a['status']??null)!=='approved'||!paddleId($a['transaction_id']??null,'txn'))return;
        // Do not revoke a full month for tax corrections or partial goodwill refunds.
        if($a['action']==='refund'&&($a['type']??null)!=='full'&&!(count($a['items']??[])===1&&($a['items'][0]['type']??null)==='full'))return;
        $t=paddleApi($c,'/transactions/'.$a['transaction_id']);$order=paddleOrderFromEvent($db,$c,$t);if(!$order)return;
        if(!paddlePaidTransaction($t,$order))return;
        $db->beginTransaction();
        try{
            paddleLockUser($db,(int)$order['user_id']);
            $q=$db->prepare(databaseIsMysql($db)?'INSERT INTO paddle_revocations(environment,transaction_id) VALUES(?,?) ON DUPLICATE KEY UPDATE transaction_id=transaction_id':'INSERT INTO paddle_revocations(environment,transaction_id) VALUES(?,?) ON CONFLICT(environment,transaction_id) DO NOTHING');
            $q->execute([$env,$t['id']]);paddleRefreshAccess($db,$order);$db->commit();
        }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }elseif($type==='transaction.canceled'){
        $order=paddleOrderFromEvent($db,$c,$d);if(!$order||($order['transaction_id']??null)!==($d['id']??null)||isset($order['subscription_id']))return;
        $db->prepare("UPDATE paddle_orders SET status='cancelled' WHERE reference=? AND subscription_id IS NULL AND status IN ('open','creating','unknown')")->execute([$order['reference']]);
    }
}
