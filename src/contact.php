<?php
declare(strict_types=1);
require_once __DIR__.'/mailer.php';
header('Cache-Control: no-store');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
function contactReply(int $status,string $code): never {http_response_code($status);echo json_encode(['ok'=>$status===200,'code'=>$code]);exit;}
if($_SERVER['REQUEST_METHOD']!=='POST'||!originAllowed()||!str_starts_with($_SERVER['CONTENT_TYPE']??'','application/json'))contactReply(403,'invalid');
$raw=file_get_contents('php://input',false,null,0,16385);
$in=is_string($raw)&&strlen($raw)<=16384?json_decode($raw,true):null;
if(!is_array($in))contactReply(400,'invalid');
if(!empty($in['website']))contactReply(400,'invalid');
$name=is_string($in['name']??null)?trim($in['name']):'';
$email=seoMailAddress($in['email']??null);
$message=is_string($in['message']??null)?trim($in['message']):'';
if($name===''||strlen($name)>400||!$email||strlen($message)<5||strlen($message)>12000
    ||preg_match('/[\x00-\x1f\x7f]/',$name)||!preg_match('//u',$name)||!preg_match('//u',$message)
    ||preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/',$message))contactReply(400,'invalid');
try{
    // The destination is fixed; the sender address is used only as Reply-To.
    if(!authLimit('contact-mail-hour',accountNetwork(),3,3600)||!authLimit('contact-mail-day',accountNetwork(),8,86400)
        ||!authLimit('contact-mail-global','service',60,86400))contactReply(429,'slow_down');
    $plain="Contact form submission\n\nName: ".$name."\nEmail: ".$email."\nLanguage: ".validLocale($in['lang']??'en')."\n\n".$message;
    if(!seoMailSend(SEO_MAIL_ADDRESS,'New message from SEO Discover Tool',$plain,null,$email))contactReply(503,'mail_unavailable');
    contactReply(200,'sent');
}catch(Throwable $e){error_log('SEO contact: '.get_class($e));contactReply(503,'mail_unavailable');}
