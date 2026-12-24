<?php
declare(strict_types=1);
// Account data is private, outside the document root. No provider secrets in sessions or client JSON.
const SEO_ORIGIN='https://seodiscovertool.com';
const FREE_DAILY_QUERIES=7;
const PRO_DAILY_QUERIES=200;
const FREE_KEYWORD_IDEAS=20;
const FREE_LINK_ROWS=5;
const FREE_DOMAIN_KEYWORDS=5;
const FREE_COMPETITORS=3;
const FREE_LOCAL_BUSINESSES=10;
if(!defined('SEO_CONFIG'))define('SEO_CONFIG','/etc/seodiscovertool');
if(!defined('SEO_STATE'))define('SEO_STATE','/var/lib/seodiscovertool');
function accountDb(): PDO {
    static $db=null;
    if($db instanceof PDO)return $db;
    $db=new PDO('sqlite:'.SEO_STATE.'/accounts.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
    $db->exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON');
    $db->exec("CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE COLLATE NOCASE, name TEXT NOT NULL, password_hash TEXT,
      google_sub TEXT UNIQUE, verified INTEGER NOT NULL DEFAULT 0, approved INTEGER NOT NULL DEFAULT 0,
      plan TEXT NOT NULL DEFAULT 'free', blocked INTEGER NOT NULL DEFAULT 0, marketing INTEGER NOT NULL DEFAULT 0,
      created TEXT NOT NULL, verify_hash TEXT, verify_until INTEGER
    ); CREATE TABLE IF NOT EXISTS usage (
      user_id INTEGER NOT NULL REFERENCES users(id), day TEXT NOT NULL, queries INTEGER NOT NULL DEFAULT 0,
      micros INTEGER NOT NULL DEFAULT 0, free_micros INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id,day)
    ); CREATE TABLE IF NOT EXISTS auth_limits (
      bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL
    ); CREATE TABLE IF NOT EXISTS pro_interest (
      user_id INTEGER PRIMARY KEY REFERENCES users(id), requested_at TEXT NOT NULL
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
    return $user['plan']==='pro'?'pro':'free';
}
function accountUser(): ?array {
    authSession();$id=$_SESSION['uid']??null;
    if(!is_int($id))return null;
    $q=accountDb()->prepare('SELECT * FROM users WHERE id=?');$q->execute([$id]);$user=$q->fetch();
    return $user?:null;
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
    $db=accountDb();$now=time();$bucket=hash('sha256',$type.'|'.$key);
    $db->prepare('DELETE FROM auth_limits WHERE expires<?')->execute([$now]);
    $db->prepare('INSERT INTO auth_limits(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1')->execute([$bucket,$now+$window]);
    $q=$db->prepare('SELECT hits FROM auth_limits WHERE bucket=?');$q->execute([$bucket]);return (int)$q->fetchColumn()<=$max;
}
function accountIp(): string {return (string)($_SERVER['REMOTE_ADDR']??'unknown');}
function usageTotals(int $id): array {
    $db=accountDb();$day=gmdate('Y-m-d');$month=gmdate('Y-m-'). '01';
    $q=$db->prepare('SELECT COALESCE(SUM(CASE WHEN day=? THEN queries ELSE 0 END),0) AS queries, COALESCE(SUM(CASE WHEN day>=? THEN micros ELSE 0 END),0) AS micros FROM usage WHERE user_id=?');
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
    $q=$db->prepare('INSERT INTO usage(user_id,day,queries) VALUES(?,?,1) ON CONFLICT(user_id,day) DO UPDATE SET queries=queries+1 WHERE queries<?');
    $q->execute([(int)$user['id'],$GLOBALS['seoRequestDay']??gmdate('Y-m-d'),$limit]);return $q->rowCount()===1;
}
function reserveUserBudget(array $user,float $reserve): bool {
    $role=roleFor($user);$id=(int)$user['id'];$micro=(int)ceil($reserve*1000000);$db=accountDb();$day=$GLOBALS['seoRequestDay']??gmdate('Y-m-d');
    // Called only under the shared budget.lock, so concurrent provider calls cannot bypass the cap.
    if($role!=='admin'){
        $limit=monthlyAllowanceMicros($role);
        if(usageTotals($id)['micros']+$micro>$limit)return false;
        if($role==='free'){
            $q=$db->prepare('SELECT COALESCE(SUM(free_micros),0) FROM usage WHERE day=?');$q->execute([$day]);
            if((int)$q->fetchColumn()+$micro>1000000)return false;
        }
    }
    $q=$db->prepare('UPDATE usage SET micros=micros+?,free_micros=free_micros+? WHERE user_id=? AND day=?');
    $q->execute([$micro,$role==='free'?$micro:0,$id,$day]);
    return $q->rowCount()===1;
}
function settleUserBudget(array $user,float $reserve,float $actual): void {
    $delta=(int)ceil($actual*1000000)-(int)ceil($reserve*1000000);
    // Keep the day on which the request started, even if it crosses midnight UTC.
    $day=$GLOBALS['seoRequestDay']??gmdate('Y-m-d');$role=$GLOBALS['seoRequestRole']??roleFor($user);
    accountDb()->prepare('UPDATE usage SET micros=MAX(0,micros+?),free_micros=MAX(0,free_micros+?) WHERE user_id=? AND day=?')->execute([$delta,$role==='free'?$delta:0,(int)$user['id'],$day]);
}
function isFreeRequest(): bool {return ($GLOBALS['seoRequestRole']??null)==='free';}
function failDailyLimit(): never {fail(429,'Daily query limit reached. Try tomorrow.','Límite diario de consultas alcanzado. Prueba mañana.','daily_limit');}
function assertDailyQueryAvailable(array $user): void {
    $role=roleFor($user);
    if($role!=='admin'&&usageTotals((int)$user['id'])['queries']>=($role==='pro'?PRO_DAILY_QUERIES:FREE_DAILY_QUERIES))failDailyLimit();
}
function consumeCurrentQuery(): void {
    if(!empty($GLOBALS['seoQueryConsumed']))return;
    if(!consumeQuery($GLOBALS['seoUser']))failDailyLimit();
    $GLOBALS['seoQueryConsumed']=true;
}
function refundCurrentQuery(): void {
    if(empty($GLOBALS['seoQueryConsumed']))return;
    accountDb()->prepare('UPDATE usage SET queries=MAX(0,queries-1) WHERE user_id=? AND day=?')->execute([(int)$GLOBALS['seoUser']['id'],$GLOBALS['seoRequestDay']??gmdate('Y-m-d')]);
    $GLOBALS['seoQueryConsumed']=false;
}
function reserveCurrentUser(float $reserve): void {
    // All live handlers hold the provider lock. A provider-budget rejection should not use up a query.
    consumeCurrentQuery();
    if(!reserveUserBudget($GLOBALS['seoUser'],$reserve)){
        refundCurrentQuery();
        fail(429,'New-data allowance reached. Saved results may still be available.','Cupo de datos nuevos alcanzado. Es posible que aún puedas consultar resultados guardados.','api_allowance');
    }
}
function settleCurrentUser(float $reserve,float $actual): void {settleUserBudget($GLOBALS['seoUser'],$reserve,$actual);}
