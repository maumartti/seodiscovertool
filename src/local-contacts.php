<?php
declare(strict_types=1);
// Adapted from Scrap3: public business email, social profiles and contact-page discovery.
// Crawl only websites returned by Maps, on explicit user request. No paid provider calls.
function contactUrl(mixed $value): ?string {
    if(!is_string($value)||strlen($value)>2048||preg_match('/[\x00-\x20\x7f\\\\]/',$value))return null;
    $p=parse_url($value);
    if(!$p||!in_array(strtolower($p['scheme']??''),['http','https'],true)||isset($p['user'],$p['pass'])||isset($p['user'])||isset($p['pass'])||isset($p['port']))return null;
    $host=strtolower($p['host']??'');
    if(!preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/D',$host)||filter_var($host,FILTER_VALIDATE_IP))return null;
    return strtolower($p['scheme']).'://'.$host.($p['path']??'/').(isset($p['query'])?'?'.$p['query']:'');
}
function contactHost(string $url): string {return preg_replace('/^www\./','',strtolower((string)parse_url($url,PHP_URL_HOST)));}
function contactNetwork(string $url): ?string {
    $host=contactHost($url);$path=trim((string)parse_url($url,PHP_URL_PATH),'/');
    $hosts=['Facebook'=>['facebook.com','fb.com','m.facebook.com'],'Instagram'=>['instagram.com'],'TikTok'=>['tiktok.com'],'LinkedIn'=>['linkedin.com'],'X'=>['twitter.com','x.com'],'YouTube'=>['youtube.com','youtu.be'],'WhatsApp'=>['wa.me','api.whatsapp.com']];
    foreach($hosts as $name=>$domains){
        foreach($domains as $domain)if($host===$domain||str_ends_with($host,'.'.$domain)){
            if(!$path||preg_match('~^(?:share|sharer|sharer\.php|intent|login|signup|accounts|dialog|plugins|search|explore|privacy|terms|help)(?:/|$)~i',$path))return null;
            if($name==='LinkedIn'&&!preg_match('~^(company|school)/[^/]+~i',$path))return null;
            if($name==='WhatsApp'&&$host!=='wa.me'&&!preg_match('~^send$~i',$path))return null;
            return $name;
        }
    }
    return null;
}
function contactProfileOnly(string $url): bool {
    $h=contactHost($url);
    foreach(['facebook.com','fb.com','instagram.com','tiktok.com','linkedin.com','twitter.com','x.com','youtube.com','youtu.be','wa.me','whatsapp.com','linktr.ee','yelp.com','tripadvisor.com','google.com','google.com.mx','goo.gl','googleusercontent.com'] as $d)if($h===$d||str_ends_with($h,'.'.$d))return true;
    return false;
}
function contactEmailDecode(string $hex): string {
    if(strlen($hex)<4||strlen($hex)>512||strlen($hex)%2||!ctype_xdigit($hex))return '';
    $b=hex2bin($hex);$out='';for($i=1;$i<strlen($b);$i++)$out.=chr(ord($b[$i])^ord($b[0]));return $out;
}
function contactExtract(string $html): array {
    $html=preg_replace('~<(script|style|template)\b[^>]*>.*?</\1\s*>~is',' ',$html)??'';
    $decoded=html_entity_decode($html,ENT_QUOTES|ENT_HTML5,'UTF-8');
    preg_match_all('~(?:data-cfemail=["\']|/cdn-cgi/l/email-protection#)([a-f0-9]+)~i',$decoded,$cf);
    $plain=strip_tags($decoded).' '.implode(' ',array_map('contactEmailDecode',$cf[1]??[]));
    preg_match_all('~mailto:([^"\'<>?\s]+)~i',$decoded,$mail);
    $plain.=' '.implode(' ',array_map('rawurldecode',$mail[1]??[]));
    $plain=preg_replace('/\s*(?:\[at\]|\(at\)|\[arroba\])\s*/i','@',$plain)??$plain;
    $plain=preg_replace('/\s*(?:\[dot\]|\(dot\)|\[punto\])\s*/i','.',$plain)??$plain;
    preg_match_all('/[a-z0-9.!#$%&\'*+\/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,63}/i',$plain,$matches);
    $emails=[];
    foreach($matches[0]??[] as $m){
        $m=trim($m,'.');if(!filter_var($m,FILTER_VALIDATE_EMAIL)||preg_match('/\.(?:png|jpg|jpeg|gif|svg|webp|css|js)$/i',$m)||preg_match('/@(?:example\.(?:com|org|net)|domain\.com|email\.com|sentry\.io)$/i',$m))continue;
        $emails[strtolower($m)]=$m;if(count($emails)>=5)break;
    }
    $socials=[];
    preg_match_all('~href\s*=\s*(?:"([^"]*)"|\'([^\']*)\')~i',$html,$links,PREG_SET_ORDER);
    foreach($links as $m){
        $u=html_entity_decode($m[1]!==''?$m[1]:($m[2]??''),ENT_QUOTES|ENT_HTML5,'UTF-8');
        if(str_starts_with($u,'//'))$u='https:'.$u;
        if(!($u=contactUrl($u))||!($n=contactNetwork($u)))continue;
        // Strip analytics and tracking; retain explicit WhatsApp phone links only.
        if($n==='WhatsApp'&&contactHost($u)==='api.whatsapp.com'){
            parse_str((string)parse_url($u,PHP_URL_QUERY),$q);
            if(!is_string($q['phone']??null)||!preg_match('/^\+?[0-9]{7,15}$/D',$q['phone']))continue;
            $u='https://wa.me/'.ltrim($q['phone'],'+');
        }else $u=explode('?',$u,2)[0];
        $socials[$n]??=$u;
    }
    return ['emails'=>array_values($emails),'socials'=>$socials];
}
function contactAbsolute(string $base,string $href): ?string {
    $href=trim(html_entity_decode($href,ENT_QUOTES|ENT_HTML5,'UTF-8'));
    if(!$href||str_starts_with($href,'#')||str_starts_with($href,'?'))return null;
    $p=parse_url($base);$origin=$p['scheme'].'://'.$p['host'];
    if(str_starts_with($href,'//'))$href=$p['scheme'].':'.$href;
    elseif(!preg_match('~^[a-z][a-z0-9+.-]*:~i',$href))$href=$origin.(str_starts_with($href,'/')?$href:rtrim(dirname($p['path']??'/'),'/').'/'.$href);
    $url=contactUrl(explode('#',$href,2)[0]);
    return $url&&contactHost($url)===contactHost($base)?$url:null;
}
function contactPages(string $base,string $html): array {
    preg_match_all('~<a\b[^>]*href\s*=\s*(?:"([^"]*)"|\'([^\']*)\')[^>]*>(.*?)</a\s*>~is',$html,$links,PREG_SET_ORDER);
    $out=[];
    foreach($links as $m){
        $href=$m[1]!==''?$m[1]:($m[2]??'');
        if(!preg_match('~contact|contacto|contato|kontakt|contatti|about|nosotros|quienes.somos|sobre.nos|impressum|mentions.legales~iu',$href.' '.strip_tags($m[3]??'')))continue;
        $u=contactAbsolute($base,$href);if($u&&$u!==$base&&!preg_match('~\.(?:pdf|zip|jpg|png|webp)(?:\?|$)~i',$u))$out[$u]=true;
    }
    return array_slice(array_keys($out),0,2);
}
// Public IPv4 only. Pin every connection to the address checked here; never follow
// arbitrary redirects, use ambient proxies, or connect to private/internal networks.
function contactPublicIP(string $ip): bool {
    if(!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_IPV4|FILTER_FLAG_NO_PRIV_RANGE|FILTER_FLAG_NO_RES_RANGE))return false;
    if(defined('FILTER_FLAG_GLOBAL_RANGE')&&!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_GLOBAL_RANGE))return false;
    $b=explode('.',$ip);return !((int)$b[0]===100&&(int)$b[1]>=64&&(int)$b[1]<=127)&&((int)$b[0]<224)&&!(in_array((int)$b[0],[0,127],true));
}
function contactFetch(string $url,float $deadline): ?array {
    for($hop=0;$hop<3;$hop++){
        if(microtime(true)>=$deadline||!($url=contactUrl($url))||contactProfileOnly($url))return null;
        $p=parse_url($url);$host=$p['host'];$ips=@gethostbynamel($host);
        if(!$ips||array_filter($ips,fn($ip)=>!contactPublicIP($ip)))return null;
        $body='';$redirect=null;$ch=curl_init($url);$port=$p['scheme']==='https'?443:80;
        curl_setopt_array($ch,[CURLOPT_PROXY=>'',CURLOPT_RESOLVE=>[$host.':'.$port.':'.$ips[0]],CURLOPT_IPRESOLVE=>CURL_IPRESOLVE_V4,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_PROTOCOLS=>CURLPROTO_HTTP|CURLPROTO_HTTPS,CURLOPT_CONNECTTIMEOUT_MS=>2500,CURLOPT_TIMEOUT_MS=>max(1,min(5000,(int)(1000*($deadline-microtime(true))))),CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_USERAGENT=>'SEODiscoverTool Contact Finder (+https://seodiscovertool.com/)',CURLOPT_ENCODING=>'',CURLOPT_HTTPHEADER=>['Accept: text/html,application/xhtml+xml'],CURLOPT_WRITEFUNCTION=>function($c,$chunk)use(&$body){if(strlen($body)+strlen($chunk)>524288)return 0;$body.=$chunk;return strlen($chunk);},CURLOPT_HEADERFUNCTION=>function($c,$line)use(&$redirect){if(stripos($line,'Location:')===0)$redirect=trim(substr($line,9));return strlen($line);}]);
        $ok=curl_exec($ch);$code=curl_getinfo($ch,CURLINFO_HTTP_CODE);$type=(string)curl_getinfo($ch,CURLINFO_CONTENT_TYPE);curl_close($ch);
        if($code>=300&&$code<400&&$redirect){$next=contactAbsolute($url,$redirect);if(!$next)return null;$url=$next;continue;}
        if(!$ok||$code<200||$code>=300||!preg_match('~^(text/html|application/xhtml\+xml)(?:;|$)~i',$type))return null;
        return ['url'=>$url,'html'=>$body];
    }
    return null;
}
function contactActor(): string {return isset($GLOBALS['seoUser']['id'])?'u:'.$GLOBALS['seoUser']['id']:'g:'.($GLOBALS['seoGuest']['browser']??'');}
function contactToken(string $url): ?string {
    $key=accountConfig('guest.hash-key');if(!preg_match('/^[a-f0-9]{64}$/D',$key))return null;
    $raw=rtrim(strtr(base64_encode(json_encode(['url'=>$url,'actor'=>contactActor(),'exp'=>time()+3600])), '+/','-_'),'=');
    return $raw.'.'.hash_hmac('sha256','local-contact:'.$raw,$key);
}
function contactVerifyToken(mixed $token): ?string {
    if(!is_string($token)||strlen($token)>4000||!preg_match('/^([A-Za-z0-9_-]+)\.([a-f0-9]{64})$/D',$token,$m))return null;
    $key=accountConfig('guest.hash-key');
    if(!preg_match('/^[a-f0-9]{64}$/D',$key)||!hash_equals(hash_hmac('sha256','local-contact:'.$m[1],$key),$m[2]))return null;
    $data=json_decode((string)base64_decode(strtr($m[1],'-_','+/'),true),true);
    if(!is_array($data)||($data['actor']??null)!==contactActor()||!is_int($data['exp']??null)||$data['exp']<time())return null;
    $url=contactUrl($data['url']??null);return $url&&!contactProfileOnly($url)?$url:null;
}
function localContactLookup(array $in): never {
    $url=contactVerifyToken($in['token']??null);
    if(!$url)fail(400,'Contact lookup expired. Run your Maps search again.','La búsqueda de contactos venció. Repite la búsqueda en Maps.');
    $role=$GLOBALS['seoRequestRole']??'guest';$cap=match($role){'admin','pro'=>200,'free'=>70,default=>20};
    try{$allowed=authLimit('local-contact',contactActor(),$cap)&&authLimit('local-contact-network',accountNetwork(),250)&&authLimit('local-contact-url',contactActor().'|'.$url,3);}
    catch(Throwable $e){fail(503,'Contact lookup unavailable.','Búsqueda de contactos no disponible.');}
    if(!$allowed)fail(429,'Contact lookup limit reached. Try again later.','Límite de contactos alcanzado. Intenta más tarde.');
    $deadline=microtime(true)+12;$first=contactFetch($url,$deadline);
    if(!$first)respond(200,['ok'=>true,'state'=>'unavailable','emails'=>[],'socials'=>[]]);
    $out=contactExtract($first['html']);
    foreach(contactPages($first['url'],$first['html']) as $page){
        if(microtime(true)>=$deadline||count($out['emails'])>=5)break;
        if($f=contactFetch($page,$deadline)){$extra=contactExtract($f['html']);$out['emails']=array_slice(array_values(array_unique(array_merge($out['emails'],$extra['emails']))),0,5);$out['socials']+=$extra['socials'];}
    }
    respond(200,['ok'=>true,'state'=>'done']+$out);
}
