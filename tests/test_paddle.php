<?php
declare(strict_types=1);
require __DIR__.'/../src/paddle-core.php';
function ensure(bool $value,string $name): void {if(!$value)throw new RuntimeException($name);}
$secret='test-secret-not-a-real-key';$raw='{"event_type":"transaction.completed"}';$ts=1700000000;
$sig='ts='.$ts.';h1='.hash_hmac('sha256',$ts.':'.$raw,$secret);
ensure(paddleSignature($raw,$sig,$secret,$ts),'Valid signature');
ensure(!paddleSignature($raw.' ',$sig,$secret,$ts),'Changed payload');
ensure(!paddleSignature($raw,$sig,$secret,$ts+301),'Old signature');
ensure(!paddleSignature($raw,$sig,$secret,$ts-301),'Future signature');
ensure(!paddleSignature($raw,$sig.';ts='.$ts,$secret,$ts),'Duplicate timestamp');
ensure(!paddleSignature($raw,$sig,'wrong',$ts),'Wrong signing secret');
$price='pri_'.str_repeat('a',26);$txn='txn_'.str_repeat('b',26);$sub='sub_'.str_repeat('c',26);$ctm='ctm_'.str_repeat('d',26);$ref=str_repeat('e',64);
$order=['reference'=>$ref,'price_id'=>$price,'transaction_id'=>$txn];
$t=['id'=>$txn,'status'=>'completed','subscription_id'=>$sub,'customer_id'=>$ctm,'currency_code'=>'USD','collection_mode'=>'automatic','custom_data'=>['sdt_order'=>$ref],'items'=>[['price'=>['id'=>$price],'quantity'=>1]],'details'=>['totals'=>['grand_total'=>'1799']]];
ensure(paddlePaidTransaction($t,$order),'Matching purchase');
foreach(['status'=>'paid','id'=>'txn_'.str_repeat('f',26),'currency_code'=>'MXN','custom_data'=>['sdt_order'=>'other'],'details'=>['totals'=>['grand_total'=>'1']],'items'=>[['price'=>['id'=>$price],'quantity'=>2]]] as $key=>$bad){
    $copy=$t;$copy[$key]=$bad;ensure(!paddlePaidTransaction($copy,$order),'Mismatch '.$key);
}
$p=['id'=>$price,'status'=>'active','unit_price'=>['amount'=>'1799','currency_code'=>'USD'],'billing_cycle'=>['interval'=>'month','frequency'=>1],'tax_mode'=>'internal','trial_period'=>null,'unit_price_overrides'=>[]];
ensure(paddlePriceValid($p,['price_id'=>$price]),'Fixed monthly price');
$p['tax_mode']='external';ensure(!paddlePriceValid($p,['price_id'=>$price]),'Tax exclusive rejected');
ensure(paddleEligible(['environment'=>'sandbox','tester_email'=>'test@example.com'],['email'=>'test@example.com','verified'=>1]),'Sandbox tester');
ensure(!paddleEligible(['environment'=>'sandbox','tester_email'=>'test@example.com'],['email'=>'other@example.com','verified'=>1]),'Sandbox restricted');
echo "PASS: Paddle signature, fixed USD monthly price, transaction binding and sandbox access\n";
// Environment-selective configuration: staging a live key never switches checkout.
$tmp=sys_get_temp_dir().'/sdt-paddle-'.bin2hex(random_bytes(8));mkdir($tmp,0700);
define('SEO_CONFIG',$tmp);
try{
    $sandbox=['environment'=>'sandbox','price_id'=>$price,'api_key'=>'pdl_sdbx_apikey_fixture','client_token'=>'test_fixture','webhook_secret'=>'sandbox-fixture-not-real','tester_email'=>'test@example.com'];
    $live=['environment'=>'live','price_id'=>$price,'api_key'=>'pdl_live_apikey_fixture','client_token'=>'live_fixture','webhook_secret'=>'live-fixture-not-real'];
    file_put_contents($tmp.'/paddle.json',json_encode($sandbox));
    file_put_contents($tmp.'/paddle-live.json',json_encode($live));
    ensure(paddleConfig()['environment']==='sandbox','Staging does not enable live');
    ensure(paddleConfig('live')['environment']==='live','Live webhook can read staged credentials');
    touch($tmp.'/paddle-live.enabled');
    ensure(paddleConfig()['environment']==='live','Explicit live marker');
    ensure(paddleConfig('sandbox')['environment']==='sandbox','Sandbox webhook remains isolated');
    ensure(paddleConfig('other')===null,'Unknown environment rejected');
}finally{foreach(glob($tmp.'/*') as $file)unlink($file);rmdir($tmp);}
echo "PASS: isolated sandbox/live configuration and activation switch\n";
