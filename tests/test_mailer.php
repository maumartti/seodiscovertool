<?php
declare(strict_types=1);
$temp=sys_get_temp_dir().'/seo-mail-test-'.bin2hex(random_bytes(8));mkdir($temp,0700);
define('SEO_CONFIG',$temp);define('SEO_STATE',$temp);
register_shutdown_function(function()use($temp){foreach(glob($temp.'/*')?:[] as $file)@unlink($file);@rmdir($temp);});
require __DIR__.'/../src/mailer.php';
function checkMail(bool $ok,string $message): void {if(!$ok){fwrite(STDERR,"FAIL: $message\n");exit(1);}}
checkMail(seoMailConfig()===null,'no configuration');
file_put_contents($temp.'/smtp.json',json_encode(['password'=>'fixture-only','provider'=>'invalid']));
checkMail(seoMailConfig()===null,'unknown SMTP provider');
file_put_contents($temp.'/smtp.json',json_encode(['password'=>'fixture-only','provider'=>'titan']));
checkMail(seoMailConfig()['url']==='smtps://smtpout.secureserver.net:465','Titan TLS');
file_put_contents($temp.'/smtp.json',json_encode(['password'=>'fixture-only','provider'=>'m365']));
checkMail(seoMailConfig()['url']==='smtp://smtp.office365.com:587','Microsoft TLS');
checkMail(seoMailAddress("a@example.org\r\nBcc: other@example.org")===null,'header injection rejected');
checkMail(seoMailLocale('en',null,'es-MX,es;q=0.9,en;q=0.8')==='es','regional browser locale');
checkMail(seoMailLocale('en',null,'ja,pt-BR;q=0.8,en;q=0.6')==='pt','fallback to supported browser locale');
checkMail(seoMailLocale('en','en','es-MX,es;q=0.9')==='en','manual English wins');
checkMail(seoMailLocale('fr','es','pt-BR')==='fr','localized page wins');
checkMail(seoMailLocale('en',null,'en;q=0.3,de-DE;q=0.9,fr;q=0.5')==='de','respect browser quality values');
checkMail(seoMailLocale('en',null,'es;q=0,xx;q=1,de;q=invalid')==='en','unsupported, rejected and malformed language');
foreach(['en','es','de','fr','it','pt'] as $locale){
    $welcome=seoAccountEmail($locale,'welcome');
    $link=SEO_ORIGIN.($locale==='en'?'':'/'.$locale).'/#tools';
    checkMail(str_contains($welcome['html'],$link)&&str_contains($welcome['plain'],$link),'localized welcome');
    $tokenLink=SEO_ORIGIN.'/account.php?action=verify&token='.str_repeat('a',64).'&lang='.$locale;
    $verify=seoAccountEmail($locale,'verify',$tokenLink);
    checkMail(str_contains($verify['plain'],$tokenLink)&&str_contains($verify['html'],htmlspecialchars($tokenLink,ENT_QUOTES,'UTF-8')),'verification link');
    $mime=seoMailPayload('recipient@example.org',$welcome['subject'],$welcome['plain'],$welcome['html']);
    checkMail(str_contains($mime,'From: SEO Discover Tool <'.SEO_MAIL_ADDRESS.'>')&&str_contains($mime,'multipart/alternative')&&!str_contains($mime,'fixture-only'),'multipart email and no credentials');
    checkMail(str_contains($mime,seoMailEncoded($welcome['html']))&&str_contains($mime,seoMailEncoded($welcome['plain'])),'encoded text/html content');
}
$mime=seoMailPayload(SEO_MAIL_ADDRESS,'Contact','Hello',null,'sender@example.org');
checkMail(str_contains($mime,'Reply-To: <sender@example.org>')&&str_contains($mime,'To: <'.SEO_MAIL_ADDRESS.'>'),'contact destination and reply-to');
foreach(['header','verify'] as $invalid){
    $caught=false;
    try{if($invalid==='header')seoMailPayload('recipient@example.org',"Test\r\nBcc: x@example.org",'Hello');else seoAccountEmail('en','verify','https://example.org/');}
    catch(InvalidArgumentException $e){$caught=true;}
    checkMail($caught,'reject '.$invalid);
}
echo "PASS: private SMTP config, localized verification and welcome messages, contact MIME and header safety\n";
