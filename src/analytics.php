<?php
declare(strict_types=1);
// Private first-party operational analytics. No third-party visitor requests.
if(!defined('SEO_GEO_DB'))define('SEO_GEO_DB','/var/cache/seodiscovertool/ip-country.sqlite');
if(!defined('SEO_CRAWLER_RANGES'))define('SEO_CRAWLER_RANGES',SEO_CONFIG.'/crawler-ranges.json');
require_once __DIR__.'/privacy.php';
// Only sessions created after affirmative consent are included in the panel.
// Earlier identifiers remain private until normal retention expires.
const ANALYTICS_HUMAN_PREFIX='h3:';
const ANALYTICS_HUMAN_SQL="visitor LIKE 'h3:%'";
const ANALYTICS_ONLINE_SECONDS=300;
const ANALYTICS_IP_RETENTION=2592000; // 30 days
const ANALYTICS_DAILY_RETENTION=90;
function analyticsDb(): PDO {
    static $db=null;
    if($db instanceof PDO)return $db;
    databaseAccessGuard();
    if(databaseConfig()!==null){$db=accountDb();return $db;}
    $db=new PDO('sqlite:'.SEO_STATE.'/analytics.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
    $db->exec('PRAGMA busy_timeout=5000');
    $db->exec("CREATE TABLE IF NOT EXISTS visitors (
      visitor TEXT PRIMARY KEY, ip TEXT NOT NULL, country TEXT NOT NULL DEFAULT '',
      user_id INTEGER, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL,
      path TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0
    ); CREATE INDEX IF NOT EXISTS visitors_last_seen ON visitors(last_seen);
    CREATE INDEX IF NOT EXISTS visitors_user_id ON visitors(user_id);
    CREATE TABLE IF NOT EXISTS visitor_days (
      day TEXT NOT NULL, visitor TEXT NOT NULL, country TEXT NOT NULL DEFAULT '',
      views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,visitor)
    ); CREATE TABLE IF NOT EXISTS user_activity (user_id INTEGER PRIMARY KEY,last_seen INTEGER NOT NULL);");
    return $db;
}
function analyticsIp(string $ip): string {
    $packed=@inet_pton($ip);
    if($packed===false)return '';
    // Normalize IPv4-mapped IPv6 addresses.
    if(strlen($packed)===16&&substr($packed,0,12)===hex2bin('00000000000000000000ffff'))$packed=substr($packed,12);
    return inet_ntop($packed)?:'';
}
function analyticsIpInRange(string $ip,string $cidr): bool {
    $parts=explode('/',$cidr,2);
    if(count($parts)!==2||!ctype_digit($parts[1]))return false;
    $address=@inet_pton($ip);$network=@inet_pton($parts[0]);$bits=(int)$parts[1];
    if($address===false||$network===false||strlen($address)!==strlen($network)||$bits>strlen($address)*8)return false;
    $whole=intdiv($bits,8);$rest=$bits%8;
    if(substr($address,0,$whole)!==substr($network,0,$whole))return false;
    if($rest===0)return true;
    $mask=(0xff<<(8-$rest))&0xff;
    return (ord($address[$whole])&$mask)===(ord($network[$whole])&$mask);
}
function analyticsIsAutomated(string $ip,string $agent): bool {
    // Do not use the whole Google/hosting ASN: those networks can have real people.
    if($agent===''||preg_match('~bot|crawler|spider|slurp|googleother|google-inspectiontool|headless|lighthouse|bingpreview|facebookexternalhit|curl/|wget/|python-requests|httpclient|scrapy|phantomjs|selenium|playwright|puppeteer~i',$agent))return true;
    if(analyticsIpInRange($ip,'192.178.4.192/27'))return true; // observed Googlebot range
    static $ranges=null;
    if($ranges===null){
        $data=is_readable(SEO_CRAWLER_RANGES)?json_decode((string)@file_get_contents(SEO_CRAWLER_RANGES),true):null;
        $ranges=is_array($data)?$data:[];
    }
    foreach($ranges as $range)if(is_string($range)&&analyticsIpInRange($ip,$range))return true;
    return false;
}
function analyticsInteractionAllowed(array $in): bool {
    return in_array($in['event']??null,['human_pageview','human_activity'],true)
        &&in_array($in['input']??null,['pointerdown','keydown','wheel','touchstart'],true);
}
function analyticsCountry(string $ip): string {
    if($ip===''||!filter_var($ip,FILTER_VALIDATE_IP,FILTER_FLAG_NO_PRIV_RANGE|FILTER_FLAG_NO_RES_RANGE)||!is_readable(SEO_GEO_DB))return '';
    try{
        static $geo=null;
        if(!$geo)$geo=new PDO('sqlite:'.SEO_GEO_DB,null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
        $bytes=inet_pton($ip);$hex=bin2hex($bytes);$family=strlen($bytes)===4?4:6;
        $q=$geo->prepare('SELECT hi,country FROM ranges WHERE family=? AND lo<=? ORDER BY lo DESC LIMIT 1');
        $q->execute([$family,$hex]);$row=$q->fetch();
        return $row&&strcmp($hex,$row['hi'])<=0&&preg_match('/^[A-Z]{2}$/D',$row['country'])?$row['country']:'';
    }catch(Throwable $e){return '';}
}
// Only the verified Google identity configured as the owner is excluded.
function analyticsOwnerId(PDO $accounts): int {
    $email=adminEmail();if($email==='')return 0;
    $q=$accounts->prepare("SELECT id FROM users WHERE verified=1 AND COALESCE(google_sub,'')<>'' AND lower(email)=? LIMIT 1");
    $q->execute([$email]);return (int)$q->fetchColumn();
}
function analyticsExistingVisitor(): ?string {
    if(!privacyAnalyticsAllowed())return null;
    $token=$_COOKIE['SDT_VISIT']??'';
    if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token))return null;
    $secret=accountConfig('guest.hash-key');
    if(!preg_match('/^[a-f0-9]{64}$/D',$secret))throw new RuntimeException('Analytics key is unavailable');
    return ANALYTICS_HUMAN_PREFIX.substr(hash_hmac('sha256','analytics:consent-v1:'.$token,$secret),0,61);
}
function analyticsVisitor(): string {
    if(!privacyAnalyticsAllowed())throw new RuntimeException('Analytics consent required');
    $visitor=analyticsExistingVisitor();if($visitor!==null)return $visitor;
    $token=bin2hex(random_bytes(32));
    setcookie('SDT_VISIT',$token,['expires'=>0,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
    $_COOKIE['SDT_VISIT']=$token;
    $visitor=analyticsExistingVisitor();
    if($visitor===null)throw new RuntimeException('Analytics key is unavailable');
    return $visitor;
}
// Remove previously tracked owner sessions and their daily visitor rows. Never match by IP:
// unrelated customers may share a network. During sign-in, discard a matching guest session too.
function analyticsExcludeOwner(PDO $db,int $owner,?string $visitor=null): void {
    if($owner<=0)return;
    $db->beginTransaction();
    try{
        $db->prepare('DELETE FROM visitor_days WHERE visitor IN (SELECT visitor FROM visitors WHERE user_id=?)')->execute([$owner]);
        $db->prepare('DELETE FROM visitors WHERE user_id=?')->execute([$owner]);
        $db->prepare('DELETE FROM user_activity WHERE user_id=?')->execute([$owner]);
        if($visitor!==null){
            // Preserve a session already attributed to another registered customer.
            $q=$db->prepare('SELECT user_id FROM visitors WHERE visitor=?');$q->execute([$visitor]);$row=$q->fetch();
            if($row&&$row['user_id']===null){
                $db->prepare('DELETE FROM visitor_days WHERE visitor=?')->execute([$visitor]);
                $db->prepare('DELETE FROM visitors WHERE visitor=? AND user_id IS NULL')->execute([$visitor]);
            }
        }
        $db->commit();
    }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function analyticsPath(mixed $path): string {
    // Never log search terms, domain parameters, tokens, fragments or external URLs.
    return is_string($path)&&strlen($path)<=200&&preg_match('~^/(?:[a-zA-Z0-9_-]+/)*$~D',$path)?$path:'/';
}
function analyticsPrune(PDO $db,int $now): void {
    $db->prepare('DELETE FROM visitors WHERE last_seen<?')->execute([$now-ANALYTICS_IP_RETENTION]);
    $db->prepare('DELETE FROM visitor_days WHERE day<?')->execute([gmdate('Y-m-d',$now-ANALYTICS_DAILY_RETENTION*86400)]);
    $db->prepare('DELETE FROM user_activity WHERE last_seen<?')->execute([$now-ANALYTICS_IP_RETENTION]);
}
function recordAnalyticsVisit(string $visitor,string $ip,?int $userId,string $path,bool $pageview,int $now): void {
    $db=analyticsDb();
    if($userId!==null&&$userId===analyticsOwnerId(accountDb())){
        analyticsExcludeOwner($db,$userId,$visitor);return;
    }
    $day=gmdate('Y-m-d',$now);
    $q=$db->prepare('SELECT ip,country,last_seen,user_id FROM visitors WHERE visitor=?');$q->execute([$visitor]);$previous=$q->fetch();
    // Throttle activity events; a navigation can still register a page view.
    if(!$pageview&&$previous&&$previous['ip']===$ip&&($previous['user_id']===null?$userId===null:(int)$previous['user_id']===$userId)&&(int)$previous['last_seen']>$now-30)return;
    $country=$previous&&$previous['ip']===$ip&&$previous['country']!==''?$previous['country']:analyticsCountry($ip);
    $db->beginTransaction();
    try{
        analyticsPrune($db,$now);
        $db->prepare(databaseIsMysql($db)?'INSERT INTO visitors(visitor,ip,country,user_id,first_seen,last_seen,path,views) VALUES(?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE ip=VALUES(ip),country=VALUES(country),user_id=VALUES(user_id),last_seen=GREATEST(last_seen,VALUES(last_seen)),path=VALUES(path),views=views+VALUES(views)':'INSERT INTO visitors(visitor,ip,country,user_id,first_seen,last_seen,path,views) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(visitor) DO UPDATE SET ip=excluded.ip,country=excluded.country,user_id=excluded.user_id,last_seen=excluded.last_seen,path=excluded.path,views=views+excluded.views')->execute([$visitor,$ip,$country,$userId,$now,$now,$path,$pageview?1:0]);
        $db->prepare(databaseIsMysql($db)?'INSERT INTO visitor_days(day,visitor,country,views) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE country=VALUES(country),views=views+VALUES(views)':'INSERT INTO visitor_days(day,visitor,country,views) VALUES(?,?,?,?) ON CONFLICT(day,visitor) DO UPDATE SET country=excluded.country,views=views+excluded.views')->execute([$day,$visitor,$country,$pageview?1:0]);
        if($userId!==null)$db->prepare(databaseIsMysql($db)?'INSERT INTO user_activity(user_id,last_seen) VALUES(?,?) ON DUPLICATE KEY UPDATE last_seen=GREATEST(last_seen,VALUES(last_seen))':'INSERT INTO user_activity(user_id,last_seen) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET last_seen=MAX(last_seen,excluded.last_seen)')->execute([$userId,$now]);
        $db->commit();
    }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function analyticsRecord(array $in,?array $user): void {
    $event=$in['event']??'';
    if(!privacyAnalyticsAllowed()||!analyticsInteractionAllowed($in))return;
    // A signed-in administrator never starts or updates a visitor session.
    if($user&&roleFor($user)==='admin'){
        $visitor=analyticsExistingVisitor();
        if($visitor!==null){
            analyticsExcludeOwner(analyticsDb(),(int)$user['id'],$visitor);
            setcookie('SDT_VISIT','',['expires'=>time()-3600,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
            unset($_COOKIE['SDT_VISIT']);
        }
        return;
    }
    $ip=analyticsIp(accountIp());if($ip===''||analyticsIsAutomated($ip,(string)($_SERVER['HTTP_USER_AGENT']??'')))return;
    recordAnalyticsVisit(analyticsVisitor(),$ip,$user?(int)$user['id']:null,analyticsPath($in['path']??null),$event==='human_pageview',time());
}
function analyticsRegistrationSeries(array $counts,int $now,string $period): array {
    $today=(new DateTimeImmutable('@'.$now))->setTimezone(new DateTimeZone('UTC'))->setTime(0,0);
    if($period==='week'){$end=$today->modify('monday this week');$length=12;$unit='week';}
    elseif($period==='month'){$end=$today->modify('first day of this month');$length=12;$unit='month';}
    else{$end=$today;$length=14;$unit='day';}
    $series=[];
    for($i=$length-1;$i>=0;$i--){
        $from=$end->modify('-'.$i.' '.$unit);
        $until=$from->modify('+1 '.$unit);
        $a=$from->format('Y-m-d');$b=$until->format('Y-m-d');$n=0;
        foreach($counts as $day=>$count)if($day>=$a&&$day<$b)$n+=(int)$count;
        $series[]=['label'=>$a,'value'=>$n];
    }
    return $series;
}
function analyticsUserRows(PDO $db,int $page,string $filter,int $now): array {
    $where=match($filter){'pro'=>"u.plan='pro' AND u.verified=1 AND u.approved=1 AND u.blocked=0",'free'=>"u.plan='free' AND u.verified=1 AND u.approved=1 AND u.blocked=0",'pending'=>"u.blocked=0 AND (u.verified=0 OR u.approved=0)",'blocked'=>"u.blocked=1",default=>'1=1'};
    $where.=' AND u.id<>'.analyticsOwnerId($db);
    $total=(int)$db->query('SELECT COUNT(*) FROM users u WHERE '.$where)->fetchColumn();
    $page=max(1,min($page,max(1,(int)ceil($total/50))));
    $q=$db->prepare('SELECT u.id,u.email,u.name,u.verified,u.approved,u.plan,u.blocked,u.marketing,u.created,u.google_sub,p.requested_at AS pro_requested,
      COALESCE(v.today,0) AS queries_today,COALESCE(v.month,0) AS queries_month,COALESCE(v.total,0) AS queries_total,COALESCE(v.micros_month,0) AS micros_month
      FROM users u LEFT JOIN pro_interest p ON p.user_id=u.id
      LEFT JOIN (SELECT user_id,SUM(CASE WHEN day=? THEN queries ELSE 0 END) today,SUM(CASE WHEN day>=? THEN queries ELSE 0 END) month,SUM(queries) total,SUM(CASE WHEN day>=? THEN micros ELSE 0 END) micros_month FROM `usage` GROUP BY user_id) v ON v.user_id=u.id
      WHERE '.$where.' ORDER BY u.created DESC,u.id DESC LIMIT 50 OFFSET '.(($page-1)*50));
    $q->execute([gmdate('Y-m-d',$now),gmdate('Y-m-01',$now),gmdate('Y-m-01',$now)]);
    $rows=$q->fetchAll();
    $seen=analyticsDb()->query('SELECT user_id,MAX(last_seen) FROM visitors WHERE user_id IS NOT NULL AND '.ANALYTICS_HUMAN_SQL.' GROUP BY user_id')->fetchAll(PDO::FETCH_KEY_PAIR);
    foreach($rows as &$row){
        $row['role']=roleFor($row);unset($row['google_sub']);
        $row['last_seen']=isset($seen[$row['id']])?(int)$seen[$row['id']]:null;
        $row['online']=$row['last_seen']!==null&&$row['last_seen']>=$now-ANALYTICS_ONLINE_SECONDS;
        $row['spend_month']=(int)$row['micros_month']/1000000;unset($row['micros_month']);
        foreach(['queries_today','queries_month','queries_total'] as $key)$row[$key]=(int)$row[$key];
    }unset($row);
    return ['users'=>$rows,'total'=>$total,'page'=>$page,'pages'=>max(1,(int)ceil($total/50))];
}
function analyticsDashboard(PDO $accounts,int $now): array {
    $db=analyticsDb();$owner=analyticsOwnerId($accounts);
    // Prune identified historical owner sessions before retention pruning removes their attribution.
    analyticsExcludeOwner($db,$owner);
    analyticsPrune($db,$now);
    $day=gmdate('Y-m-d',$now);$month=gmdate('Y-m-01',$now);
    $q=$db->prepare('SELECT COUNT(*) AS online,COALESCE(SUM(CASE WHEN user_id IS NOT NULL THEN 1 ELSE 0 END),0) AS signed_online FROM visitors WHERE last_seen>=? AND '.ANALYTICS_HUMAN_SQL);
    $q->execute([$now-ANALYTICS_ONLINE_SECONDS]);$summary=$q->fetch();
    $summary['registered']=(int)$accounts->query('SELECT COUNT(*) FROM users WHERE id<>'.$owner)->fetchColumn();
    $q=$accounts->prepare("SELECT COUNT(*) FROM users WHERE plan='pro' AND verified=1 AND approved=1 AND blocked=0 AND id<>?");$q->execute([$owner]);$summary['pro']=(int)$q->fetchColumn();
    $q=$accounts->prepare('SELECT COALESCE(SUM(queries),0) FROM `usage` WHERE day=? AND user_id<>?');$q->execute([$day,$owner]);$summary['queries_today']=(int)$q->fetchColumn();
    $q=$db->prepare('SELECT COUNT(*) FROM visitor_days WHERE day=? AND '.ANALYTICS_HUMAN_SQL);$q->execute([$day]);$summary['visitors_today']=(int)$q->fetchColumn();
    $q=$accounts->prepare('SELECT substr(created,1,10) AS day,COUNT(*) AS n FROM users WHERE created>=? AND id<>? GROUP BY substr(created,1,10)');
    $q->execute([gmdate('Y-m-01',strtotime('-12 months',$now)),$owner]);$counts=$q->fetchAll(PDO::FETCH_KEY_PAIR);
    $registrations=[];foreach(['day','week','month'] as $period)$registrations[$period]=analyticsRegistrationSeries($counts,$now,$period);
    $summary['signups_today']=(int)($counts[$day]??0);
    $summary['signups_month']=array_sum(array_filter($counts,fn($d)=>$d>=$month,ARRAY_FILTER_USE_KEY));
    $q=$db->prepare('SELECT day,COUNT(*) AS n FROM visitor_days WHERE day>=? AND '.ANALYTICS_HUMAN_SQL.' GROUP BY day');$q->execute([gmdate('Y-m-d',$now-13*86400)]);$visits=$q->fetchAll(PDO::FETCH_KEY_PAIR);
    $traffic=analyticsRegistrationSeries($visits,$now,'day');
    $q=$db->prepare('SELECT country,COUNT(*) AS count FROM visitor_days WHERE day=? AND '.ANALYTICS_HUMAN_SQL.' GROUP BY country ORDER BY count DESC,country LIMIT 20');$q->execute([$day]);$countries=$q->fetchAll();
    $visitors=$db->query('SELECT ip,country,user_id,first_seen,last_seen,path,views FROM visitors WHERE '.ANALYTICS_HUMAN_SQL.' ORDER BY last_seen DESC LIMIT 200')->fetchAll();
    $emails=[];
    foreach($visitors as &$v){
        $v['online']=(int)$v['last_seen']>=$now-ANALYTICS_ONLINE_SECONDS;
        if($v['user_id']!==null){
            $id=(int)$v['user_id'];
            if(!array_key_exists($id,$emails)){$q=$accounts->prepare('SELECT email FROM users WHERE id=?');$q->execute([$id]);$emails[$id]=$q->fetchColumn()?:null;}
            $v['email']=$emails[$id];
        }else $v['email']=null;
        unset($v['user_id']);
    }unset($v);
    return ['now'=>$now,'summary'=>array_map('intval',$summary),'registrations'=>$registrations,'traffic'=>$traffic,'countries'=>$countries,'visitors'=>$visitors,'geo_available'=>is_readable(SEO_GEO_DB)];
}
