<?php
declare(strict_types=1);
// Version the preferences so significant changes require a fresh choice.
// The signed cookie contains only choice and timestamp, not an account or visitor ID.
const PRIVACY_COOKIE='SDT_PRIVACY';
const PRIVACY_VERSION='v1';
const PRIVACY_TTL=15552000; // 180 days
function privacyKey(): string {
    $key=accountConfig('guest.hash-key');
    return preg_match('/^[a-f0-9]{64}$/D',$key)?$key:'';
}
function privacyToken(string $choice,int $now): ?string {
    if(!in_array($choice,['accept','reject'],true)||($key=privacyKey())==='')return null;
    $payload=PRIVACY_VERSION.'.'.$choice.'.'.$now;
    return $payload.'.'.hash_hmac('sha256','cookie-preferences:'.$payload,$key);
}
function privacyChoice(?int $now=null): ?string {
    $now=$now??time();
    $raw=$_COOKIE[PRIVACY_COOKIE]??null;
    if(!is_string($raw)||!preg_match('/^'.preg_quote(PRIVACY_VERSION,'/').'\.(accept|reject)\.([0-9]{1,12})\.([a-f0-9]{64})$/D',$raw,$parts))return null;
    $at=(int)$parts[2];
    if($at>$now||$at<=0||$at+PRIVACY_TTL<=$now)return null;
    $expected=privacyToken($parts[1],$at);
    return $expected!==null&&hash_equals($expected,$raw)?$parts[1]:null;
}
function privacyAnalyticsAllowed(?int $now=null): bool {return privacyChoice($now)==='accept';}
function privacySetChoice(string $choice): bool {
    $now=time();$token=privacyToken($choice,$now);
    if($token===null)return false;
    if(!setcookie(PRIVACY_COOKIE,$token,['expires'=>$now+PRIVACY_TTL,'path'=>'/','secure'=>true,'httponly'=>false,'samesite'=>'Lax']))return false;
    $_COOKIE[PRIVACY_COOKIE]=$token;
    return true;
}
function privacyClearVisitorCookie(): void {
    // Do not derive/read an analytics identifier when permission is absent.
    if(!isset($_COOKIE['SDT_VISIT']))return;
    setcookie('SDT_VISIT','',['expires'=>time()-3600,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
    unset($_COOKIE['SDT_VISIT']);
}
