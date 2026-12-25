<?php
declare(strict_types=1);
require_once __DIR__.'/auth.php';
header('Cache-Control: no-store');
if(($_SERVER['REQUEST_METHOD']??'')!=='POST'){http_response_code(405);exit;}
try{
    $environment=$_GET['environment']??'sandbox';
    if(!is_string($environment)||!in_array($environment,['sandbox','live'],true)){http_response_code(404);exit;}
    $c=paddleConfig($environment);if(!$c){http_response_code(503);exit;}
    $raw=file_get_contents('php://input',false,null,0,1048577);
    if(!is_string($raw)||strlen($raw)>1048576||!paddleSignature($raw,(string)($_SERVER['HTTP_PADDLE_SIGNATURE']??''),$c['webhook_secret'],time())){http_response_code(401);exit;}
    $event=json_decode($raw,true,512,JSON_THROW_ON_ERROR);
    $db=accountDb();if(!databaseIsMysql($db))throw new RuntimeException('Billing requires MySQL');
    paddleProcess($db,$c,$event);
    http_response_code(200);echo 'OK';
}catch(Throwable $e){error_log('SEO Discover Paddle webhook failed: '.get_class($e).' code '.(int)$e->getCode());http_response_code(500);}
