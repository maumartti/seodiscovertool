<?php
declare(strict_types=1);
// Account data is private, outside the document root. No provider secrets in sessions or client JSON.
const SEO_ORIGIN='https://seodiscovertool.com';
const GUEST_TRIAL_QUERIES=3;
const GUEST_TRIAL_TTL=7776000; // 90 days, not a recurring daily trial.
const GUEST_DAILY_BUDGET_MICROS=500000;
const FREE_COHORT_LIMIT=50;
const FREE_DAILY_QUERIES=10;
const PRO_DAILY_QUERIES=200;
const GUEST_KEYWORD_IDEAS=10;
const FREE_KEYWORD_IDEAS=20;
const PRO_KEYWORD_IDEAS=100;
const FREE_LINK_ROWS=5;
const FREE_DOMAIN_KEYWORDS=5;
const FREE_COMPETITORS=3;
const FREE_LOCAL_BUSINESSES=10;
require_once __DIR__.'/database.php';
require_once __DIR__.'/paddle-core.php';
function accountDb(): PDO {
    static $db=null;
    if($db instanceof PDO)return $db;
    databaseAccessGuard();
    $config=databaseConfig();
    if($config!==null){$db=databaseMysql($config);return $db;}
    $db=new PDO('sqlite:'.SEO_STATE.'/accounts.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
    $db->exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON');
    $db->exec("CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, password_hash TEXT,
      google_sub TEXT UNIQUE, verified INTEGER NOT NULL DEFAULT 0, approved INTEGER NOT NULL DEFAULT 0,
      plan TEXT NOT NULL DEFAULT 'free', blocked INTEGER NOT NULL DEFAULT 0, marketing INTEGER NOT NULL DEFAULT 0,
      created TEXT NOT NULL, verify_hash TEXT, verify_until INTEGER
    ); CREATE TABLE IF NOT EXISTS `usage` (
      user_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, queries INTEGER NOT NULL DEFAULT 0,
      micros INTEGER NOT NULL DEFAULT 0, free_micros INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id,day)
    ); CREATE TABLE IF NOT EXISTS auth_limits (
      bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL
    ); CREATE TABLE IF NOT EXISTS pro_interest (
      user_id INTEGER PRIMARY KEY REFERENCES users(id), requested_at TEXT NOT NULL
    ); CREATE TABLE IF NOT EXISTS guest_quota (
      bucket TEXT PRIMARY KEY, queries INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL
    ); CREATE TABLE IF NOT EXISTS guest_spend (
      day TEXT PRIMARY KEY, micros INTEGER NOT NULL DEFAULT 0
    ); CREATE TABLE IF NOT EXISTS tool_usage_daily (
      day TEXT NOT NULL, tool TEXT NOT NULL, plan TEXT NOT NULL, requests INTEGER NOT NULL DEFAULT 0,
      provider_calls INTEGER NOT NULL DEFAULT 0, cache_reports INTEGER NOT NULL DEFAULT 0,
      cache_sections INTEGER NOT NULL DEFAULT 0, errors INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(day,tool,plan)
    );");
    return $db;
}
function authSession(): void {
    if(session_status()===PHP_SESSION_ACTIVE)return;
    ini_set('session.use_strict_mode','1');ini_set('session.use_only_cookies','1');
    ini_set('session.save_path',SEO_STATE.'/sessions');ini_set('session.gc_maxlifetime','86400');ini_set('session.gc_probability','1');ini_set('session.gc_divisor','1000');
    session_name('SEODISCOVERSESSID');
    session_set_cookie_params(['lifetime'=>0,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
    if(!session_start())throw new RuntimeException("Unable to start session");
    if(isset($_SESSION['auth_at'])&&time()-(int)$_SESSION['auth_at']>86400){$_SESSION=[];session_regenerate_id(true);}
}
function accountConfig(string $file): string {return trim((string)@file_get_contents(SEO_CONFIG.'/'.$file));}
function adminEmail(): string {return strtolower(accountConfig('admin.email'));}
function oauthConfigured(): bool {return accountConfig('google.client-id')!==''&&accountConfig('google.client-secret')!=='';}
function roleFor(array $user): string {
    if(!empty($user['blocked']))return 'blocked';
    // Only Google's verified identity can activate the configured owner account; no self-assignable role.
    if(!empty($user['verified'])&&!empty($user['google_sub'])&&adminEmail()!==''&&strtolower($user['email'])===adminEmail())return 'admin';
    if(empty($user['verified'])||empty($user['approved']))return 'pending';
    if($user['plan']==='pro'&&is_file(SEO_CONFIG.'/paddle-live.enabled')){
        if(paddleEntitled(accountDb(),(int)$user['id'],time())===false)return 'free';
    }
    return $user['plan']==='pro'?'pro':'free';
}
function accountUser(): ?array {
    authSession();$id=$_SESSION['uid']??null;
    if(!is_int($id))return null;
    $q=accountDb()->prepare('SELECT * FROM users WHERE id=?');$q->execute([$id]);$user=$q->fetch();
    return $user?autoApproveVerified($user):null;
}
// Serialize the Free cohort count and changes on MySQL; SQLite keeps its atomic update.
function cohortLock(PDO $db): void {
    if(!databaseIsMysql($db))return;
    $q=$db->query("SELECT GET_LOCK(CONCAT(DATABASE(),':sdt-free-cohort'),5)");
    if((int)$q->fetchColumn()!==1)throw new RuntimeException('Account approval busy');
}
function cohortUnlock(PDO $db): void {
    if(databaseIsMysql($db))$db->query("SELECT RELEASE_LOCK(CONCAT(DATABASE(),':sdt-free-cohort'))")->closeCursor();
}
function autoApproveVerified(array $user): array {
    if(roleFor($user)!=='pending'||empty($user['verified'])||!empty($user['blocked'])||$user['plan']!=='free')return $user;
    $db=accountDb();
    if(databaseIsMysql($db)){
        cohortLock($db);
        try{
            if((int)$db->query("SELECT COUNT(*) FROM users WHERE approved=1 AND plan='free' AND blocked=0")->fetchColumn()<FREE_COHORT_LIMIT)
                $db->prepare("UPDATE users SET approved=1 WHERE id=? AND verified=1 AND approved=0 AND blocked=0 AND plan='free'")->execute([(int)$user['id']]);
        }finally{cohortUnlock($db);}
    }else{
        $q=$db->prepare("UPDATE users SET approved=1 WHERE id=? AND verified=1 AND approved=0 AND blocked=0 AND plan='free' AND (SELECT COUNT(*) FROM users WHERE approved=1 AND plan='free' AND blocked=0)<CAST(? AS INTEGER)");
        $q->execute([(int)$user['id'],FREE_COHORT_LIMIT]);
    }
    $q=$db->prepare('SELECT * FROM users WHERE id=?');$q->execute([(int)$user['id']]);
    return $q->fetch()?:$user;
}
function signInUser(int $id): void {
    authSession();session_regenerate_id(true);$_SESSION=['uid'=>$id,'auth_at'=>time()];
}
function validEmail(mixed $email): ?string {
    if(!is_string($email))return null;
    $email=strtolower(trim($email));return strlen($email)<=254&&filter_var($email,FILTER_VALIDATE_EMAIL)?$email:null;
}
function validLocale(mixed $locale): string {return in_array($locale,['en','es','de','fr','it','pt'],true)?$locale:'en';}
function accountPage(string $locale='en'): string {return ($locale==='en'?'':'/'.$locale).'/account/';}
function safeReturn(mixed $value,string $locale='en'): string {
    if(!is_string($value)||strlen($value)>1000||!preg_match('~^/(?:[a-zA-Z0-9_-]+/)*(?:\?[^\r\n#\\\\]*)?$~D',$value)||str_starts_with($value,'//'))return accountPage($locale);
    return $value;
}
function authLimit(string $type,string $key,int $max,int $window=3600): bool {
    $db=accountDb();$now=time();$secret=accountConfig('guest.hash-key');
    $bucket=preg_match('/^[a-f0-9]{64}$/D',$secret)?hash_hmac('sha256',$type.'|'.$key,$secret):hash('sha256',$type.'|'.$key);
    if(databaseIsMysql($db)){
        // Conditional update (not a read-then-write); expired buckets reset atomically.
        // Bound cleanup work to avoid scanning expired rows on every request.
        if(random_int(1,64)===1)$db->prepare('DELETE FROM auth_limits WHERE expires<=? LIMIT 200')->execute([$now]);
        $q=$db->prepare('INSERT INTO auth_limits(bucket,hits,expires) VALUES(?,1,?) ON DUPLICATE KEY UPDATE hits=IF(expires<=?,1,IF(hits<?,hits+1,hits)),expires=IF(expires<=?,VALUES(expires),expires)');
        $q->execute([$bucket,$now+$window,$now,$max,$now]);
    }else{
        $db->prepare('DELETE FROM auth_limits WHERE expires<=?')->execute([$now]);
        $q=$db->prepare('INSERT INTO auth_limits(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<?');
        $q->execute([$bucket,$now+$window,$max]);
    }
    return $q->rowCount()>0;
}
function accountIp(): string {return (string)($_SERVER['REMOTE_ADDR']??'unknown');}
function accountNetwork(): string {
    $ip=@inet_pton(accountIp());
    if($ip===false)return 'unknown';
    if(strlen($ip)===16&&substr($ip,0,12)===hex2bin('00000000000000000000ffff'))$ip=substr($ip,12);
    return (strlen($ip)===16?'v6:':'v4:').bin2hex(strlen($ip)===16?substr($ip,0,8):$ip);
}
function researchAttemptAllowed(string $role,?array $user,bool $contact=false): bool {
    // Per-network and per-account attempt limits apply before any cache/provider lookup.
    $network=accountNetwork();$actor=$user?'user:'.(int)$user['id']:'guest:'.($GLOBALS['seoGuest']['browser']??$network);
    $cap=$contact?match($role){'admin','pro'=>65,'free'=>30,default=>20}:match($role){'admin','pro'=>30,'free'=>12,default=>8};
    $type=$contact?'contact-attempt':'research-attempt';
    if(!authLimit($type.'-network',$network,$contact?180:80,60))return false;
    return authLimit($type.'-actor',$actor,$cap,60);
}
function registrationAllowed(): bool {
    // Shared across manual and Google signups, grouped by IPv6 /64.
    return authLimit('register-hour',accountNetwork(),5,3600)&&authLimit('register-day',accountNetwork(),12,86400);
}
// Guests get three one-time trials per essential cookie, and at most three per network per UTC day.
function guestIdentity(): array {
    $secret=accountConfig('guest.hash-key');
    if(!preg_match('/^[a-f0-9]{64}$/D',$secret))throw new RuntimeException('Guest protection is not configured');
    $token=$_COOKIE['SDT_TRIAL']??'';
    if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token)){
        $token=bin2hex(random_bytes(32));
        setcookie('SDT_TRIAL',$token,['expires'=>time()+GUEST_TRIAL_TTL,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);
        $_COOKIE['SDT_TRIAL']=$token;
    }
    // Do not trust client-supplied X-Forwarded-For. Group IPv6 addresses by /64.
    $ip=accountIp();$packed=@inet_pton($ip);
    $network=$packed===false?'unknown':(strlen($packed)===16?substr($packed,0,8):$packed);
    return ['browser'=>hash_hmac('sha256','browser:'.$token,$secret),'network'=>hash_hmac('sha256','network:'.$network,$secret)];
}
function guestBuckets(array $guest,string $day): array {
    return ['b:'.$guest['browser'],'n:'.$guest['network'].':'.$day];
}
function guestRemaining(array $guest,string $day): int {
    $q=accountDb()->prepare('SELECT COALESCE(MAX(queries),0) FROM guest_quota WHERE bucket IN (?,?) AND expires>?');
    $q->execute([...guestBuckets($guest,$day),time()]);
    return max(0,GUEST_TRIAL_QUERIES-(int)$q->fetchColumn());
}
function consumeGuestQuery(array $guest,string $day): bool {
    $db=accountDb();$now=time();$db->beginTransaction();
    try{
        $db->prepare('DELETE FROM guest_quota WHERE expires<=?')->execute([$now]);
        $q=$db->prepare(databaseIsMysql($db)?'INSERT INTO guest_quota(bucket,queries,expires) VALUES(?,1,?) ON DUPLICATE KEY UPDATE queries=IF(queries<?,queries+1,queries)':'INSERT INTO guest_quota(bucket,queries,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET queries=queries+1 WHERE queries<?');
        foreach(guestBuckets($guest,$day) as $i=>$bucket){
            $q->execute([$bucket,$now+($i===0?GUEST_TRIAL_TTL:172800),GUEST_TRIAL_QUERIES]);
            if($q->rowCount()===0){$db->rollBack();return false;}
        }
        $db->commit();return true;
    }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function refundGuestQuery(array $guest,string $day): void {
    $db=accountDb();
    $db->prepare('UPDATE guest_quota SET queries='.databaseGreatest($db).'(0,queries-1) WHERE bucket IN (?,?)')->execute(guestBuckets($guest,$day));
}
function guestSpend(string $day): int {
    $q=accountDb()->prepare('SELECT micros FROM guest_spend WHERE day=?');$q->execute([$day]);
    return (int)$q->fetchColumn();
}
function sharedFreeSpend(string $day): int {
    $q=accountDb()->prepare('SELECT COALESCE(SUM(free_micros),0) FROM `usage` WHERE day=?');$q->execute([$day]);
    return (int)$q->fetchColumn()+guestSpend($day);
}
// All reservations (guests and accounts) run inside the existing global provider lock.
function reserveGuestBudget(float $reserve,string $day): bool {
    $micro=(int)ceil($reserve*1000000);
    if(guestSpend($day)+$micro>GUEST_DAILY_BUDGET_MICROS||sharedFreeSpend($day)+$micro>1000000)return false;
    $db=accountDb();
    $db->prepare(databaseIsMysql($db)?'INSERT INTO guest_spend(day,micros) VALUES(?,?) ON DUPLICATE KEY UPDATE micros=micros+VALUES(micros)':'INSERT INTO guest_spend(day,micros) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET micros=micros+excluded.micros')->execute([$day,$micro]);
    return true;
}
function settleGuestBudget(float $reserve,float $actual,string $day): void {
    $delta=(int)ceil($actual*1000000)-(int)ceil($reserve*1000000);
    $db=accountDb();
    $db->prepare('UPDATE guest_spend SET micros='.databaseGreatest($db).'(0,micros+?) WHERE day=?')->execute([$delta,$day]);
}
function usageTotals(int $id): array {
    $db=accountDb();$day=gmdate('Y-m-d');$month=gmdate('Y-m-'). '01';
    $q=$db->prepare('SELECT COALESCE(SUM(CASE WHEN day=? THEN queries ELSE 0 END),0) AS queries, COALESCE(SUM(CASE WHEN day>=? THEN micros ELSE 0 END),0) AS micros FROM `usage` WHERE user_id=?');
    $q->execute([$day,$month,$id]);$r=$q->fetch();return ['queries'=>(int)$r['queries'],'micros'=>(int)$r['micros']];
}
function publicAccount(array $user): array {
    $role=roleFor($user);$usage=usageTotals((int)$user['id']);
    $q=accountDb()->prepare('SELECT 1 FROM pro_interest WHERE user_id=?');$q->execute([(int)$user['id']]);$interest=(bool)$q->fetchColumn();
    $remaining=$role==='admin'?null:max(0,min(100,(int)floor(100*(monthlyAllowanceMicros($role)-$usage['micros'])/monthlyAllowanceMicros($role))));
    $account=['name'=>$user['name'],'email'=>$user['email'],'role'=>$role,'verified'=>(bool)$user['verified'],'marketing'=>(bool)$user['marketing'],'pro_requested'=>$interest,
       'used_today'=>$usage['queries'],'daily_limit'=>$role==='admin'?null:($role==='pro'?PRO_DAILY_QUERIES:FREE_DAILY_QUERIES),
       'monthly_data_remaining_pct'=>$remaining];
    // Dollar values are management metrics, never customer-facing API fields.
    if($role==='admin')$account['monthly_spend']=$usage['micros']/1000000;
    return $account;
}
function monthlyAllowanceMicros(string $role): int {return $role==='pro'?10000000:500000;}
function publicResearchData(array $data, ?string $role): array {
    if($role!=='admin')unset($data['cost']);
    return $data;
}
function originAllowed(): bool {
    $origin=$_SERVER['HTTP_ORIGIN']??'';return $origin===SEO_ORIGIN;
}
// Query counting and per-account budget reservation. A separate global provider lock already
// serializes paid requests; usage updates themselves are transactional across PHP workers.
function consumeQuery(array $user): bool {
    $db=accountDb();$role=roleFor($user);$limit=$role==='admin'?PHP_INT_MAX:($role==='pro'?PRO_DAILY_QUERIES:FREE_DAILY_QUERIES);
    $q=$db->prepare(databaseIsMysql($db)?'INSERT INTO `usage`(user_id,day,queries) VALUES(?,?,1) ON DUPLICATE KEY UPDATE queries=IF(queries<?,queries+1,queries)':'INSERT INTO `usage`(user_id,day,queries) VALUES(?,?,1) ON CONFLICT(user_id,day) DO UPDATE SET queries=queries+1 WHERE queries<?');
    $q->execute([(int)$user['id'],$GLOBALS['seoRequestDay']??gmdate('Y-m-d'),$limit]);return $q->rowCount()>0;
}
function reserveUserBudget(array $user,float $reserve): bool {
    $role=roleFor($user);$id=(int)$user['id'];$micro=(int)ceil($reserve*1000000);$db=accountDb();$day=$GLOBALS['seoRequestDay']??gmdate('Y-m-d');
    // Called only under the shared budget.lock, so concurrent provider calls cannot bypass the cap.
    if($role!=='admin'){
        $limit=monthlyAllowanceMicros($role);
        if(usageTotals($id)['micros']+$micro>$limit)return false;
        if($role==='free'){
            if(sharedFreeSpend($day)+$micro>1000000)return false;
        }
    }
    $q=$db->prepare('UPDATE `usage` SET micros=micros+?,free_micros=free_micros+? WHERE user_id=? AND day=?');
    $q->execute([$micro,$role==='free'?$micro:0,$id,$day]);
    return $q->rowCount()===1;
}
function settleUserBudget(array $user,float $reserve,float $actual): void {
    $delta=(int)ceil($actual*1000000)-(int)ceil($reserve*1000000);
    // Keep the day on which the request started, even if it crosses midnight UTC.
    $day=$GLOBALS['seoRequestDay']??gmdate('Y-m-d');$role=$GLOBALS['seoRequestRole']??roleFor($user);
    $db=accountDb();$greatest=databaseGreatest($db);
    $db->prepare('UPDATE `usage` SET micros='.$greatest.'(0,micros+?),free_micros='.$greatest.'(0,free_micros+?) WHERE user_id=? AND day=?')->execute([$delta,$role==='free'?$delta:0,(int)$user['id'],$day]);
}
function keywordIdeaLimit(string $role): int {
    return match($role){'admin','pro'=>PRO_KEYWORD_IDEAS,'free'=>FREE_KEYWORD_IDEAS,default=>GUEST_KEYWORD_IDEAS};
}
// Initial sizes are the public dropdown; expansions may request only the next page.
function keywordIdeaPageValid(mixed $offset,mixed $limit): bool {
    if(!is_int($offset)||!is_int($limit)||$offset<0||$offset>=PRO_KEYWORD_IDEAS||$limit<1||$limit>PRO_KEYWORD_IDEAS-$offset)return false;
    return $offset>0||in_array($limit,[10,20,50,100],true);
}
function keywordIdeaGate(string $role,int $requested): ?string {
    if($requested<=keywordIdeaLimit($role))return null;
    return $role==='guest'?'guest_preview':'pro_preview';
}
function isGuestRequest(): bool {return ($GLOBALS['seoRequestRole']??null)==='guest';}
function isFreeRequest(): bool {return in_array($GLOBALS['seoRequestRole']??null,['guest','free'],true);}
function failGuestLimit(): never {fail(429,'Your free trial is complete. Create a free account to continue.','Terminaste tu prueba gratuita. Crea una cuenta gratis para continuar.','guest_limit');}
function failDailyLimit(): never {fail(429,'Daily query limit reached. Try tomorrow.','Límite diario de consultas alcanzado. Prueba mañana.','daily_limit');}
function assertDailyQueryAvailable(?array $user): void {
    if(isGuestRequest()){if(guestRemaining($GLOBALS['seoGuest'],$GLOBALS['seoRequestDay'])===0)failGuestLimit();return;}
    $role=roleFor($user);
    if($role!=='admin'&&usageTotals((int)$user['id'])['queries']>=($role==='pro'?PRO_DAILY_QUERIES:FREE_DAILY_QUERIES))failDailyLimit();
}
function consumeCurrentQuery(): void {
    if(!empty($GLOBALS['seoQueryConsumed']))return;
    if(isGuestRequest()){if(!consumeGuestQuery($GLOBALS['seoGuest'],$GLOBALS['seoRequestDay']))failGuestLimit();}
    elseif(!consumeQuery($GLOBALS['seoUser']))failDailyLimit();
    $GLOBALS['seoQueryConsumed']=true;
}
function refundCurrentQuery(): void {
    if(empty($GLOBALS['seoQueryConsumed']))return;
    if(isGuestRequest())refundGuestQuery($GLOBALS['seoGuest'],$GLOBALS['seoRequestDay']);
    else {$db=accountDb();$db->prepare('UPDATE `usage` SET queries='.databaseGreatest($db).'(0,queries-1) WHERE user_id=? AND day=?')->execute([(int)$GLOBALS['seoUser']['id'],$GLOBALS['seoRequestDay']??gmdate('Y-m-d')]);}
    $GLOBALS['seoQueryConsumed']=false;
}
function reserveCurrentUser(float $reserve): void {
    // All live handlers hold the provider lock. A provider-budget rejection should not use up a query.
    consumeCurrentQuery();
    if(isGuestRequest()){
        if(!reserveGuestBudget($reserve,$GLOBALS['seoRequestDay'])){
            refundCurrentQuery();
            fail(429,'Guest live research is temporarily limited. Create a free account or try again later.','Las consultas de invitado están temporalmente limitadas. Crea una cuenta gratis o intenta más tarde.','guest_allowance');
        }
        return;
    }
    if(!reserveUserBudget($GLOBALS['seoUser'],$reserve)){
        refundCurrentQuery();
        fail(429,'New-data allowance reached. Saved results may still be available.','Cupo de datos nuevos alcanzado. Es posible que aún puedas consultar resultados guardados.','api_allowance');
    }
}
function settleCurrentUser(float $reserve,float $actual): void {
    if(isGuestRequest())settleGuestBudget($reserve,$actual,$GLOBALS['seoRequestDay']);
    else settleUserBudget($GLOBALS['seoUser'],$reserve,$actual);
}
