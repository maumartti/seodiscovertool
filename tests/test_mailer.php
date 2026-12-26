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
file_put_contents($temp.'/admin.email','owner@example.org');
$signup=['id'=>42,'name'=>"New user\nInjected label",'email'=>'person@example.org','created'=>'2026-12-25T21:00:00+00:00','verified'=>0,'approved'=>0,'password_hash'=>'secret-hash','google_sub'=>'secret-google-id','verify_hash'=>'secret-token','ip'=>'192.0.2.123'];
$notice=seoRegistrationNotice($signup,'email','es','');
checkMail($notice!==null&&$notice['to']==='owner@example.org','registration notice goes only to configured owner');
checkMail(str_contains($notice['plain'],'Nombre: New user Injected label')&&str_contains($notice['plain'],'Correo: person@example.org'),'registration name and email, single-line name');
checkMail(str_contains($notice['plain'],'Pendiente de verificar')&&str_contains($notice['plain'],'25/12/2026 21:00:00 UTC'),'pending email status and signup date');
checkMail(!str_contains($notice['plain'],'País aproximado:')&&!str_contains($notice['plain'],'192.0.2.123')&&!str_contains($notice['plain'],'secret-'),'no unconsented country, IP, password hash or authentication identifiers');
$notice=seoRegistrationNotice(array_replace($signup,['verified'=>1,'approved'=>1]),'google','en','US');
checkMail(str_contains($notice['plain'],'Método: Google')&&str_contains($notice['plain'],'Verificación: Verificado')&&str_contains($notice['plain'],'Acceso: Activo')&&str_contains($notice['plain'],'País aproximado: US'),'verified Google signup and optional country');
checkMail(seoRegistrationNotice(array_replace($signup,['email'=>'OWNER@example.org']),'google','es')===null,'owner excluded');
checkMail(seoRegistrationNotice($signup,'login','en')===null,'not a registration');
checkMail(!str_contains(seoRegistrationNotice($signup,'email','en',"US\nBcc: leak")['plain'],'País aproximado:'),'invalid country excluded');
echo "PASS: private SMTP config, localized account messages, owner-only registration notices, contact MIME and header safety\n";
