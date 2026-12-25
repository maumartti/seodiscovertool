<?php
declare(strict_types=1);
require_once __DIR__.'/auth.php';
header('Cache-Control: no-store');
header('Content-Type: application/json; charset=utf-8');
function billingReply(int $status,array $data): never {
    http_response_code($status);echo json_encode($data,JSON_INVALID_UTF8_SUBSTITUTE);exit;
}
try{
    $c=paddleConfig();$user=accountUser();$action=$_GET['action']??'status';if(!is_string($action)||!in_array($action,['status','start','confirm','portal'],true))billingReply(404,['ok'=>false,'error'=>'not_found']);$method=$_SERVER['REQUEST_METHOD']??'';
    if(!$c||!$user||!paddleEligible($c,$user))billingReply(403,['ok'=>false,'error'=>'billing_unavailable']);
    if(!authLimit('billing-'.$action,(string)$user['id'],$action==='status'?60:8,60))billingReply(429,['ok'=>false,'error'=>'slow_down']);
    session_write_close();$db=accountDb();
    if(!databaseIsMysql($db))billingReply(503,['ok'=>false,'error'=>'billing_unavailable']);
    $order=paddleLatest($db,(int)$user['id'],$c['environment']);
    if($method==='GET'&&$action==='status'){
        billingReply(200,['ok'=>true,'environment'=>$c['environment'],'client_token'=>$c['client_token'],'email'=>$user['email'],'role'=>roleFor($user)]+paddleOrderView($order));
    }
    if($method!=='POST'||!originAllowed()||!str_starts_with($_SERVER['CONTENT_TYPE']??'','application/json'))billingReply(403,['ok'=>false,'error'=>'forbidden']);
    if($action==='start'){
        if($c['environment']==='live'&&roleFor($user)==='pro'&&!$order)billingReply(409,['ok'=>false,'error'=>'already_pro']);
        billingReply(200,['ok'=>true]+paddleStart($db,$c,$user));
    }
    if($action==='confirm'&&$order){
        billingReply(200,['ok'=>true]+paddleReconcileOrder($db,$c,$order));
    }
    if($action==='portal'&&paddleId($order['customer_id']??null,'ctm')){
        $data=paddleApi($c,'/customers/'.$order['customer_id'].'/portal-sessions', ['subscription_ids'=>[$order['subscription_id']]]);
        $url=$data['urls']['general']['overview']??'';
        $host=parse_url($url,PHP_URL_HOST);
        if(parse_url($url,PHP_URL_SCHEME)!=='https'||!is_string($host)||!preg_match('/(^|\.)paddle\.(com|net)$/D',$host))throw new RuntimeException('Unexpected portal URL');
        billingReply(200,['ok'=>true,'url'=>$url]);
    }
    billingReply(404,['ok'=>false,'error'=>'not_found']);
}catch(Throwable $e){error_log('SEO Discover Paddle billing request failed: '.get_class($e).' code '.(int)$e->getCode());billingReply(503,['ok'=>false,'error'=>'billing_unavailable']);}
