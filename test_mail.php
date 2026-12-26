<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require __DIR__.'/src/mailer.php';
$email=seoMailAddress($argv[1]??null);
if(!$email){fwrite(STDERR,"Usage: php test_mail.php recipient@example.com [en|es|de|fr|it|pt] [registration]\n");exit(1);}
if(!seoMailConfig()){fwrite(STDERR,"Missing or unreadable private SMTP configuration. Run python3 setup_mail.py first.\n");exit(1);}
$isRegistration=($argv[3]??'')==='registration';
if($isRegistration){
    $message=seoRegistrationNotice(['name'=>'Usuario de prueba','email'=>'prueba@example.org','created'=>gmdate('c'),'verified'=>1,'approved'=>1],'google','es','MX');
    if(!$message){fwrite(STDERR,"Missing administrator email configuration.\n");exit(1);}
    $message['subject']='PRUEBA - '.$message['subject'];
}else $message=seoAccountEmail(validLocale($argv[2]??'en'),'welcome');
if(!seoMailSend($email,$message['subject'],$message['plain'],$message['html']??null)){
    fwrite(STDERR,"SMTP test failed. Check the mailbox password, provider, SMTP access and outbound port.\n");exit(1);
}
echo "PASS: SMTP accepted the ".($isRegistration?"registration notification test":"welcome message")." for ".$email.". Check inbox and spam.\n";
