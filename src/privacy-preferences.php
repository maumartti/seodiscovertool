<?php
declare(strict_types=1);
require_once __DIR__.'/auth.php';
require_once __DIR__.'/privacy.php';
header('Cache-Control: no-store');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
function privacyReply(int $status,array $data): never {
    http_response_code($status);echo json_encode($data);exit;
}
// No account/session initialization, database writes or paid API calls are required.
if($_SERVER['REQUEST_METHOD']!=='POST'||!originAllowed()||!str_starts_with($_SERVER['CONTENT_TYPE']??'','application/json'))privacyReply(403,['ok'=>false]);
$raw=file_get_contents('php://input',false,null,0,513);
$in=is_string($raw)&&strlen($raw)<=512?json_decode($raw,true):null;
$choice=is_array($in)?($in['choice']??null):null;
if(!in_array($choice,['accept','reject'],true))privacyReply(400,['ok'=>false]);
// Refusal must stop analytics even if the preference cannot be saved.
privacyClearVisitorCookie();
if(!privacySetChoice($choice))privacyReply(503,['ok'=>false]);
privacyReply(200,['ok'=>true,'choice'=>$choice,'version'=>PRIVACY_VERSION]);
