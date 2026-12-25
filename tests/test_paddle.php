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
