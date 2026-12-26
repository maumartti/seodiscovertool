<?php
declare(strict_types=1);
require_once __DIR__.'/auth.php';
const SEO_MAIL_ADDRESS='hello@seodiscovertool.com';

function seoMailConfig(): ?array {
    $path=SEO_CONFIG.'/smtp.json';
    if(!is_file($path)||is_link($path))return null;
    $cfg=json_decode((string)@file_get_contents($path),true);
    if(!is_array($cfg)||!is_string($cfg['password']??null)||$cfg['password']===''||strlen($cfg['password'])>1024)return null;
    $server=match($cfg['provider']??'titan'){
        'titan'=>['url'=>'smtps://smtpout.secureserver.net:465','starttls'=>false],
        'm365'=>['url'=>'smtp://smtp.office365.com:587','starttls'=>true],
        default=>null
    };
    return $server===null?null:$server+['password'=>$cfg['password']];
}
function seoMailAddress(mixed $address): ?string {
    return is_string($address)&&!preg_match('/[\r\n]/',$address)?validEmail($address):null;
}
function seoMailEncoded(string $text): string {
    return rtrim(chunk_split(base64_encode($text),76,"\r\n"));
}
function seoMailPayload(string $to,string $subject,string $plain,?string $html=null,?string $replyTo=null): string {
    $to=seoMailAddress($to);$replyTo=$replyTo===null?SEO_MAIL_ADDRESS:seoMailAddress($replyTo);
    if(!$to||!$replyTo||preg_match('/[\r\n]/',$subject)||strlen($subject)>150)throw new InvalidArgumentException('Invalid mail header');
    $headers=[
        'From: SEO Discover Tool <'.SEO_MAIL_ADDRESS.'>',
        'To: <'.$to.'>',
        'Reply-To: <'.$replyTo.'>',
        'Subject: =?UTF-8?B?'.base64_encode($subject).'?=',
        'Date: '.gmdate('D, d M Y H:i:s O'),
        'Message-ID: <'.bin2hex(random_bytes(16)).'@seodiscovertool.com>',
        'MIME-Version: 1.0'
    ];
    if($html===null){
        $headers[]='Content-Type: text/plain; charset=UTF-8';$headers[]='Content-Transfer-Encoding: base64';
        return implode("\r\n",$headers)."\r\n\r\n".seoMailEncoded($plain)."\r\n";
    }
    $boundary='sdt_'.bin2hex(random_bytes(16));
    $headers[]='Content-Type: multipart/alternative; boundary="'.$boundary.'"';
    return implode("\r\n",$headers)."\r\n\r\n--".$boundary."\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n".seoMailEncoded($plain)
        ."\r\n--".$boundary."\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n".seoMailEncoded($html)."\r\n--".$boundary."--\r\n";
}
function seoMailSend(string $to,string $subject,string $plain,?string $html=null,?string $replyTo=null): bool {
    $cfg=seoMailConfig();
    if(!$cfg||!seoMailAddress($to)||!function_exists('curl_init'))return false;
    $stream=null;$ch=null;
    try{
        $payload=seoMailPayload($to,$subject,$plain,$html,$replyTo);
        $stream=fopen('php://temp','r+');if(!$stream)return false;
        if(fwrite($stream,$payload)!==strlen($payload)||!rewind($stream))return false;
        $ch=curl_init($cfg['url']);if($ch===false)return false;
        $options=[
            CURLOPT_USERNAME=>SEO_MAIL_ADDRESS,CURLOPT_PASSWORD=>$cfg['password'],
            CURLOPT_MAIL_FROM=>'<'.SEO_MAIL_ADDRESS.'>',CURLOPT_MAIL_RCPT=>['<'.seoMailAddress($to).'>'],
            CURLOPT_UPLOAD=>true,CURLOPT_INFILE=>$stream,CURLOPT_INFILESIZE=>strlen($payload),
            CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>7,CURLOPT_TIMEOUT=>16,
            CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,
            CURLOPT_USE_SSL=>CURLUSESSL_ALL,CURLOPT_FOLLOWLOCATION=>false,
        ];
        curl_setopt_array($ch,$options);
        $result=curl_exec($ch);$code=(int)curl_getinfo($ch,CURLINFO_RESPONSE_CODE);
        // Never log SMTP replies, credentials, verification URLs or recipients.
        if($result===false||$code<200||$code>=300){error_log('SEO mail: SMTP delivery failed (code '.$code.', curl '.curl_errno($ch).')');return false;}
        return true;
    }catch(Throwable $e){error_log('SEO mail: '.get_class($e));return false;}
    finally{if($ch!==null&&$ch!==false)curl_close($ch);if(is_resource($stream))fclose($stream);}
}

/**
 * Respect a localized page or explicit selection, then the normal browser
 * language preferences. No IP lookup, tracking cookie or external API.
 */
function seoMailLocale(mixed $pageLocale,mixed $preference,string $accepted=''): string {
    $supported=['en','es','de','fr','it','pt'];
    if(in_array($pageLocale,$supported,true)&&$pageLocale!=='en')return $pageLocale;
    if(in_array($preference,$supported,true))return $preference;
    $best='en';$bestWeight=0.0;
    foreach(explode(',',substr($accepted,0,2048)) as $part){
        if(!preg_match('/^\s*([a-z]{2})(?:-[a-z0-9]{1,8})*(?:\s*;\s*q=(0(?:\.[0-9]{0,3})?|1(?:\.0{0,3})?))?\s*$/iD',$part,$m))continue;
        $code=strtolower($m[1]);$weight=isset($m[2])?(float)$m[2]:1.0;
        if(in_array($code,$supported,true)&&$weight>$bestWeight){$best=$code;$bestWeight=$weight;}
    }
    return $best;
}
function seoMailCopy(string $locale): array {
    $copy=[
        'en'=>['Verify your email address','Welcome to SEO Discover Tool','Thanks for joining SEO Discover Tool!','Confirm your email to finish creating your account. This link is valid for 24 hours.','Verify my email','Your account is ready to explore. Discover keywords, analyze domains, compare competitors and find local SEO opportunities. Available searches depend on your plan and availability.','Explore SEO tools','If you did not create this account, you can ignore this message.','Need help? Reply to this email.'],
        'es'=>['Verifica tu correo electrónico','¡Bienvenido a SEO Discover Tool!','¡Gracias por unirte a SEO Discover Tool!','Confirma tu correo para terminar de crear tu cuenta. Este enlace es válido durante 24 horas.','Verificar mi correo','Tu cuenta está lista para explorar. Descubre palabras clave, analiza dominios, compara competidores y encuentra oportunidades SEO locales. Las búsquedas disponibles dependen de tu plan y de la disponibilidad.','Explorar herramientas SEO','Si no creaste esta cuenta, puedes ignorar este mensaje.','¿Necesitas ayuda? Responde a este correo.'],
        'de'=>['Bestätige deine E-Mail-Adresse','Willkommen bei SEO Discover Tool','Danke, dass du SEO Discover Tool nutzt!','Bestätige deine E-Mail, um dein Konto fertig einzurichten. Der Link ist 24 Stunden gültig.','E-Mail bestätigen','Entdecke Keywords, analysiere Domains, vergleiche Wettbewerber und finde lokale SEO-Chancen. Die verfügbaren Suchanfragen hängen vom Tarif und der Verfügbarkeit ab.','SEO-Tools entdecken','Wenn du dieses Konto nicht erstellt hast, ignoriere diese Nachricht.','Brauchst du Hilfe? Antworte auf diese E-Mail.'],
        'fr'=>['Vérifiez votre adresse e-mail','Bienvenue sur SEO Discover Tool','Merci de rejoindre SEO Discover Tool !','Confirmez votre e-mail pour finaliser votre compte. Le lien est valable 24 heures.','Vérifier mon e-mail','Découvrez des mots-clés, analysez des domaines, comparez des concurrents et trouvez des opportunités SEO locales. Les recherches disponibles dépendent de votre offre et de la disponibilité.','Explorer les outils SEO','Si vous n’avez pas créé ce compte, ignorez ce message.','Besoin d’aide ? Répondez à cet e-mail.'],
        'it'=>['Verifica il tuo indirizzo e-mail','Benvenuto su SEO Discover Tool','Grazie per esserti unito a SEO Discover Tool!','Conferma la tua e-mail per completare la creazione dell’account. Il link è valido per 24 ore.','Verifica la mia e-mail','Scopri parole chiave, analizza domini, confronta concorrenti e trova opportunità SEO locali. Le ricerche disponibili dipendono dal piano e dalla disponibilità.','Esplora gli strumenti SEO','Se non hai creato questo account, ignora il messaggio.','Ti serve aiuto? Rispondi a questa e-mail.'],
        'pt'=>['Verifique seu endereço de e-mail','Boas-vindas ao SEO Discover Tool','Obrigado por se juntar ao SEO Discover Tool!','Confirme seu e-mail para concluir a criação da conta. O link é válido por 24 horas.','Verificar meu e-mail','Descubra palavras-chave, analise domínios, compare concorrentes e encontre oportunidades SEO locais. As pesquisas disponíveis dependem do plano e da disponibilidade.','Explorar ferramentas SEO','Se você não criou esta conta, ignore esta mensagem.','Precisa de ajuda? Responda a este e-mail.'],
    ];
    return $copy[validLocale($locale)];
}
function seoAccountEmail(string $locale,string $kind,?string $verifyUrl=null): array {
    $locale=validLocale($locale);
    [$verify,$welcome,$thanks,$confirm,$verifyButton,$description,$explore,$ignore,$help]=seoMailCopy($locale);
    $isVerify=$kind==='verify';
    if(!$isVerify&&$kind!=='welcome')throw new InvalidArgumentException('Invalid mail type');
    if($isVerify&&(!is_string($verifyUrl)||!str_starts_with($verifyUrl,SEO_ORIGIN.'/account.php?action=verify&token=')))throw new InvalidArgumentException('Invalid verification link');
    $url=$isVerify?$verifyUrl:SEO_ORIGIN.($locale==='en'?'':'/'.$locale).'/#tools';
    $subject=$isVerify?$verify:$welcome;$body=$isVerify?$confirm:$description;$button=$isVerify?$verifyButton:$explore;
    $plain=$thanks."\n\n".$body."\n\n".$button.":\n".$url."\n\n".$ignore."\n".$help."\n".SEO_MAIL_ADDRESS;
    $h=static fn(string $v):string=>htmlspecialchars($v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
    // Email-safe layout. No remote images, tracking pixels, or recipient information in links.
    $html='<!doctype html><html lang="'.$h($locale).'"><head><meta charset="utf-8"></head><body style="margin:0;padding:24px 12px;background:#f3f6fc;font-family:Arial,sans-serif;color:#14294b"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center"><table role="presentation" width="100%" style="max-width:580px;background:#fff;border:1px solid #dde5f0;border-radius:16px" cellspacing="0" cellpadding="0"><tr><td style="padding:28px 26px 10px;font-size:21px;font-weight:bold">SEO<span style="color:#235de4">Discover</span>Tool</td></tr><tr><td style="padding:14px 26px 30px"><h1 style="font-size:25px;line-height:1.3;margin:0 0 16px">'.$h($subject).'</h1><p style="font-size:16px;line-height:1.6">'.$h($thanks).'</p><p style="font-size:15px;line-height:1.7;color:#405777">'.$h($body).'</p><p style="margin:26px 0"><a href="'.$h($url).'" style="display:inline-block;padding:14px 20px;border-radius:9px;background:#235de4;color:#fff;text-decoration:none;font-weight:bold">'.$h($button).'</a></p><p style="font-size:13px;line-height:1.6;color:#657894">'.$h($ignore).'</p><p style="font-size:13px;color:#657894">'.$h($help).' <a style="color:#235de4" href="mailto:'.SEO_MAIL_ADDRESS.'">'.SEO_MAIL_ADDRESS.'</a></p></td></tr></table></td></tr></table></body></html>';
    return ['subject'=>$subject,'plain'=>$plain,'html'=>$html];
}
function seoSendAccountEmail(string $to,string $locale,string $kind,?string $verifyUrl=null): bool {
    try{
        // Reject abusive bursts of registration/resend traffic in addition to the per-account limits.
        if(!seoMailConfig()||!authLimit('transactional-mail-hour','service',100,3600)||!authLimit('transactional-mail-day','service',250,86400))return false;
        $message=seoAccountEmail($locale,$kind,$verifyUrl);
        return seoMailSend($to,$message['subject'],$message['plain'],$message['html']);
    }catch(Throwable $e){error_log('SEO account mail: '.get_class($e));return false;}
}

/** Private Spanish notification for the configured owner, with no passwords,
 * verification links, IP addresses or other sensitive authentication fields. */
function seoRegistrationNotice(array $user,string $method,string $locale,string $country=''): ?array {
    $to=seoMailAddress(adminEmail());$email=seoMailAddress($user['email']??null);
    if(!$to||!$email||$to===$email||!in_array($method,['google','email'],true))return null;
    $name=trim((string)preg_replace('/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/u',' ',(string)($user['name']??'')));
    if($name==='')$name='(sin nombre)';
    $created=strtotime((string)($user['created']??''));
    $verified=!empty($user['verified']);
    $language=match(validLocale($locale)){'es'=>'Español','de'=>'Alemán','fr'=>'Francés','it'=>'Italiano','pt'=>'Portugués',default=>'Inglés'};
    $lines=[
        '¡Una persona se acaba de registrar en SEO Discover Tool!',
        '',
        'Nombre: '.$name,
        'Correo: '.$email,
        'Método: '.($method==='google'?'Google':'Correo electrónico'),
        'Verificación: '.($verified?'Verificado':'Pendiente de verificar el correo'),
        'Plan inicial: Free',
        'Acceso: '.($verified&&!empty($user['approved'])?'Activo':'Pendiente'),
        'Idioma: '.$language,
        'Fecha: '.gmdate('d/m/Y H:i:s',$created===false?time():$created).' UTC',
    ];
    if(preg_match('/^[A-Z]{2}$/D',$country))$lines[]='País aproximado: '.$country;
    $lines[]='';$lines[]='Panel de administración: '.SEO_ORIGIN.'/account/';
    return ['to'=>$to,'subject'=>'¡Nuevo registro en SEO Discover Tool!','plain'=>implode("\n",$lines)];
}

/** Only call after a successful user INSERT. A login, resend or verification
 * never queues this notice. Delivery is best effort and cannot fail a signup. */
function seoQueueRegistrationNotice(array $user,string $method,string $locale,string $country=''): void {
    try{
        $notice=seoRegistrationNotice($user,$method,$locale,$country);
        if($notice===null)return;
        register_shutdown_function(static function()use($notice): void {
            try{
                // Avoid adding a second SMTP round-trip to the registration
                // response for PHP-FPM; the user session is already closed.
                ignore_user_abort(true);
                if(function_exists('fastcgi_finish_request'))fastcgi_finish_request();
                if(!seoMailConfig()||!authLimit('registration-notice-hour','service',50,3600)||!authLimit('registration-notice-day','service',150,86400))return;
                seoMailSend($notice['to'],$notice['subject'],$notice['plain']);
            }catch(Throwable $e){error_log('SEO registration notice: '.get_class($e));}
        });
    }catch(Throwable $e){error_log('SEO registration notice: '.get_class($e));}
}
