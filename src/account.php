<?php
declare(strict_types=1);
require_once __DIR__.'/auth.php';
require_once __DIR__.'/analytics.php';
require_once __DIR__.'/privacy.php';
require_once __DIR__.'/tool-usage.php';
require_once __DIR__.'/budget.php';
require_once __DIR__.'/mailer.php';
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function accountReply(int $code,array $data): never {http_response_code($code);header('Content-Type: application/json; charset=utf-8');echo json_encode($data,JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);exit;}
function accountFail(int $code,string $message): never {accountReply($code,['ok'=>false,'error'=>$message]);}
function accountRedirect(string $path): never {header('Location: '.$path,true,303);exit;}
function oauthRequest(string $url,?array $data=null,?string $bearer=null): ?array {
    $ch=curl_init($url);$opts=[CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>8,CURLOPT_TIMEOUT=>20,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_FOLLOWLOCATION=>false];
    if($data!==null)$opts+=[CURLOPT_POST=>true,CURLOPT_POSTFIELDS=>http_build_query($data),CURLOPT_HTTPHEADER=>['Content-Type: application/x-www-form-urlencoded']];
    if($bearer!==null)$opts[CURLOPT_HTTPHEADER]=['Authorization: Bearer '.$bearer];
    curl_setopt_array($ch,$opts);$body=curl_exec($ch);$code=curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
    $json=is_string($body)?json_decode($body,true):null;return $code===200&&is_array($json)?$json:null;
}
function verifyMail(array $user,string $locale): bool {
    $token=bin2hex(random_bytes(32));$q=accountDb()->prepare('UPDATE users SET verify_hash=?,verify_until=? WHERE id=?');
    $q->execute([hash('sha256',$token),time()+86400,(int)$user['id']]);
    $url=SEO_ORIGIN.'/account.php?action=verify&token='.$token.'&lang='.$locale;
    return seoSendAccountEmail($user['email'],$locale,'verify',$url);
}
try {
    if(!privacyAnalyticsAllowed())privacyClearVisitorCookie();
    authSession();$db=accountDb();$action=$_GET['action']??(isset($_GET['state'])&&(isset($_GET['code'])||isset($_GET['error']))?'callback':'status');$locale=validLocale($_GET['lang']??'en');
    if($_SERVER['REQUEST_METHOD']==='GET'){
        if($action==='google'){
            if(!authLimit('oauth-start',accountNetwork(),20,600))accountRedirect(accountPage($locale).'?notice=slow_down');
            if(!oauthConfigured())accountRedirect(accountPage($locale).'?notice=google_unavailable');
            $state=bin2hex(random_bytes(32));$verifier=bin2hex(random_bytes(48));
            $_SESSION['oauth']=['state'=>$state,'verifier'=>$verifier,'at'=>time(),'locale'=>$locale,'mail_locale'=>seoMailLocale($locale,$_GET['mail_lang']??null,(string)($_SERVER['HTTP_ACCEPT_LANGUAGE']??'')),'return'=>safeReturn($_GET['return']??null,$locale)];
            $challenge=rtrim(strtr(base64_encode(hash('sha256',$verifier,true)),'+/','-_'),'=');
            header('Location: https://accounts.google.com/o/oauth2/v2/auth?'.http_build_query(['client_id'=>accountConfig('google.client-id'),'redirect_uri'=>SEO_ORIGIN.'/account.php','response_type'=>'code','scope'=>'openid email profile','state'=>$state,'code_challenge'=>$challenge,'code_challenge_method'=>'S256','prompt'=>'select_account']),true,302);exit;
        }
        if($action==='callback'){
            $oauth=$_SESSION['oauth']??null;unset($_SESSION['oauth']);
            if(!is_array($oauth)||time()-(int)$oauth['at']>600||!is_string($_GET['state']??null)||!hash_equals($oauth['state'],$_GET['state'])||!is_string($_GET['code']??null))accountRedirect(accountPage(validLocale($oauth['locale']??'en')).'?notice=google_failed');
            $locale=validLocale($oauth['locale']);$bad=accountPage($locale).'?notice=google_failed';
            $token=oauthRequest('https://oauth2.googleapis.com/token',['client_id'=>accountConfig('google.client-id'),'client_secret'=>accountConfig('google.client-secret'),'code'=>$_GET['code'],'code_verifier'=>$oauth['verifier'],'grant_type'=>'authorization_code','redirect_uri'=>SEO_ORIGIN.'/account.php']);
            if(!is_string($token['access_token']??null))accountRedirect($bad);
            $info=oauthRequest('https://openidconnect.googleapis.com/v1/userinfo',null,$token['access_token']);
            $email=validEmail($info['email']??null);$sub=$info['sub']??null;
            if(!$email||!is_string($sub)||$sub===''||strlen($sub)>255||($info['email_verified']??false)!==true)accountRedirect($bad);
            $q=$db->prepare('SELECT * FROM users WHERE google_sub=?');$q->execute([$sub]);$user=$q->fetch();$newGoogleAccount=false;
            if($user){
                if($user['email']!==$email)accountRedirect($bad); // never transfer owner privilege after an email change
            }else{
                // Do not merge Google and manually registered accounts based on email alone.
                $q=$db->prepare('SELECT id FROM users WHERE email=?');$q->execute([$email]);if($q->fetch())accountRedirect(accountPage($locale).'?notice=account_exists');
                if(!registrationAllowed())accountRedirect(accountPage($locale).'?notice=slow_down');
                $name=is_string($info['name']??null)?substr($info['name'],0,200):$email;
                $db->prepare('INSERT INTO users(email,name,google_sub,verified,created) VALUES(?,?,?,1,?)')->execute([$email,$name,$sub,gmdate('c')]);
                $q=$db->prepare('SELECT * FROM users WHERE google_sub=?');$q->execute([$sub]);$user=$q->fetch();$newGoogleAccount=true;
            }
            if(!$user||roleFor($user)==='blocked')accountRedirect($bad);
            $user=autoApproveVerified($user);signInUser((int)$user['id']);session_write_close();
            if($newGoogleAccount){
                $mailLocale=validLocale($oauth['mail_locale']??$locale);
                seoQueueRegistrationNotice($user,'google',$mailLocale,privacyAnalyticsAllowed()?analyticsCountry(analyticsIp(accountIp())):'');
                seoSendAccountEmail($user['email'],$mailLocale,'welcome');
            }
            accountRedirect(safeReturn($oauth['return'],$locale));
        }
        if($action==='verify'){
            $token=$_GET['token']??'';
            if(!is_string($token)||!preg_match('/^[a-f0-9]{64}$/D',$token))accountRedirect(accountPage($locale).'?notice=verify_failed');
            $hash=hash('sha256',$token);$now=time();
            $q=$db->prepare('SELECT id FROM users WHERE verify_hash=? AND verify_until>=?');$q->execute([$hash,$now]);$id=$q->fetchColumn();
            $q=$db->prepare('UPDATE users SET verified=1,verify_hash=NULL,verify_until=NULL WHERE verify_hash=? AND verify_until>=?');
            $q->execute([$hash,$now]);$ok=$q->rowCount()===1;
            if($ok&&$id){$q=$db->prepare('SELECT * FROM users WHERE id=?');$q->execute([(int)$id]);if($verified=$q->fetch()){autoApproveVerified($verified);session_write_close();if(roleFor($verified)!=='blocked')seoSendAccountEmail($verified['email'],$locale,'welcome');}}
            accountRedirect(accountPage($locale).'?notice='.($ok?'verified':'verify_failed'));
        }
        $user=accountUser();
        if($action==='users'||$action==='dashboard'){
            if(!$user||roleFor($user)!=='admin')accountFail(403,'forbidden');
            session_write_close();
            if($action==='dashboard'){
                analyticsExcludeOwner(analyticsDb(),(int)$user['id'],analyticsExistingVisitor());
                $dashboard=analyticsDashboard($db,time());
                try{$dashboard['tool_usage']=toolUsageSummary($db,time());}catch(Throwable $e){$dashboard['tool_usage']=null;}
                try{
                    $day=gmdate('Y-m-d');$budget=budgetStatus($day);
                    $budget['guest_today']=guestSpend($day)/1000000;
                    $budget['free_today']=max(0,(sharedFreeSpend($day)-guestSpend($day))/1000000);
                    $dashboard['budget']=$budget;
                }catch(Throwable $e){$dashboard['budget']=null;}
                accountReply(200,['ok'=>true]+$dashboard);
            }
            $page=max(1,min(100000,(int)($_GET['page']??1)));
            $filter=is_string($_GET['filter']??null)?$_GET['filter']:'all';
            accountReply(200,['ok'=>true]+analyticsUserRows($db,$page,$filter,time()));
        }
        if($action!=='status')accountFail(404,'not_found');
        if(!authLimit('status-network',accountNetwork(),180,60))accountFail(429,'slow_down');
        $guest=$user?null:['remaining'=>guestRemaining(guestIdentity(),gmdate('Y-m-d')),'limit'=>GUEST_TRIAL_QUERIES];
        $public=$user?publicAccount($user):null;
        $billingLive=false;
        try{$c=paddleConfig();$billingLive=($c['environment']??null)==='live';
            if($public&&$c&&paddleEligible($c,$user))$public['billing']=$c['environment'];
        }catch(Throwable $e){/* Existing free accounts still work. */}
        accountReply(200,['ok'=>true,'user'=>$public,'guest'=>$guest,'google'=>oauthConfigured(),'billing_live'=>$billingLive]);
    }
    if($_SERVER['REQUEST_METHOD']!=='POST'||!originAllowed()||!str_starts_with($_SERVER['CONTENT_TYPE']??'','application/json'))accountFail(403,'forbidden');
    $body=file_get_contents('php://input',false,null,0,8193);$in=is_string($body)&&strlen($body)<=8192?json_decode($body,true):null;
    if(!is_array($in))accountFail(400,'invalid');$action=$in['action']??'';$locale=validLocale($in['lang']??'en');$user=accountUser();
    if($action==='activity'){
        session_write_close();
        try{if(privacyAnalyticsAllowed()&&authLimit('activity-network',accountNetwork(),240,600))analyticsRecord($in,$user);}catch(Throwable $e){error_log('SEO analytics: '.get_class($e));}
        accountReply(200,['ok'=>true]);
    }
    if($action==='tool_usage'){
        $tool=$in['tool']??null;$plan=$user?roleFor($user):'guest';if($plan==='pending')$plan='guest';session_write_close();
        // Browser tools send only a whitelisted tool identifier, never their input/output.
        if(privacyAnalyticsAllowed()&&in_array($tool,TOOL_USAGE_BROWSER,true)&&in_array($plan,TOOL_USAGE_PLANS,true)){
            try{
                if(!analyticsIsAutomated(analyticsIp(accountIp()),(string)($_SERVER['HTTP_USER_AGENT']??''))&&authLimit('tool-usage-network',accountNetwork(),120,600))
                    toolUsageRecord($db,$tool,$plan,gmdate('Y-m-d'));
            }catch(Throwable $e){error_log('SEO browser tool metrics: '.get_class($e));}
        }
        accountReply(200,['ok'=>true]);
    }
    if($action==='register'){
        if(!registrationAllowed())accountFail(429,'slow_down');
        $email=validEmail($in['email']??null);$name=$in['name']??null;$pass=$in['password']??null;
        if(!$email||!is_string($name)||trim($name)===''||strlen($name)>200||!is_string($pass)||strlen($pass)<12||strlen($pass)>72||$email===adminEmail())accountFail(400,'invalid_registration');
        $q=$db->prepare('SELECT id FROM users WHERE email=?');$q->execute([$email]);if($q->fetch())accountFail(409,'account_exists');
        $db->prepare('INSERT INTO users(email,name,password_hash,marketing,created) VALUES(?,?,?,?,?)')->execute([$email,trim($name),password_hash($pass,PASSWORD_DEFAULT),($in['marketing']??false)===true?1:0,gmdate('c')]);
        $id=(int)$db->lastInsertId();signInUser($id);$user=accountUser();session_write_close();
        $mailLocale=seoMailLocale($locale,$in['mail_lang']??null,(string)($_SERVER['HTTP_ACCEPT_LANGUAGE']??''));
        seoQueueRegistrationNotice($user,'email',$mailLocale,privacyAnalyticsAllowed()?analyticsCountry(analyticsIp(accountIp())):'');
        $sent=verifyMail($user,$mailLocale);
        accountReply(200,['ok'=>true,'user'=>publicAccount($user),'mail_sent'=>$sent]);
    }
    if($action==='login'){
        $email=validEmail($in['email']??null);$pass=$in['password']??null;
        if(!authLimit('login-ip',accountNetwork(),30,900)||!authLimit('login-email',$email??'invalid',10,900))accountFail(429,'slow_down');
        if(!$email||!is_string($pass)||strlen($pass)>72)accountFail(401,'bad_login');
        $q=$db->prepare('SELECT * FROM users WHERE email=?');$q->execute([$email]);$found=$q->fetch();
        $hash=$found['password_hash']??'$2y$10$E2IPZti8uJcNWl/9KeD47eFQ6/aM9VaaWdZvGyo.D3DBj1nCFnLOC';
        if(!password_verify($pass,$hash)||!$found||!$found['password_hash']||roleFor($found)==='blocked')accountFail(401,'bad_login');
        $found=autoApproveVerified($found);signInUser((int)$found['id']);accountReply(200,['ok'=>true,'user'=>publicAccount($found)]);
    }
    if($action==='logout'){$_SESSION=[];session_destroy();setcookie(session_name(),'', ['expires'=>time()-3600,'path'=>'/','secure'=>true,'httponly'=>true,'samesite'=>'Lax']);accountReply(200,['ok'=>true]);}
    if(!$user||roleFor($user)==='blocked')accountFail(401,'sign_in');
    if($action==='resend'){
        if($user['verified'])accountFail(400,'invalid');
        if(!authLimit('resend',(string)$user['id'],3))accountFail(429,'slow_down');
        session_write_close();accountReply(200,['ok'=>true,'mail_sent'=>verifyMail($user,seoMailLocale($locale,$in['mail_lang']??null,(string)($_SERVER['HTTP_ACCEPT_LANGUAGE']??'')))]);
    }
    if($action==='marketing'){
        $db->prepare('UPDATE users SET marketing=? WHERE id=?')->execute([($in['marketing']??false)===true?1:0,(int)$user['id']]);accountReply(200,['ok'=>true]);
    }
    if($action==='request_pro'){
        if(!in_array(roleFor($user),['free','pending'],true))accountFail(400,'invalid');
        $db->prepare(databaseIsMysql($db)?'INSERT INTO pro_interest(user_id,requested_at) VALUES(?,?) ON DUPLICATE KEY UPDATE requested_at=requested_at':'INSERT OR IGNORE INTO pro_interest(user_id,requested_at) VALUES(?,?)')->execute([(int)$user['id'],gmdate('c')]);accountReply(200,['ok'=>true]);
    }
    if($action==='budget_policy'){
        if(roleFor($user)!=='admin')accountFail(403,'forbidden');
        session_write_close();
        $lock=budgetLock();if(!$lock)accountFail(409,'budget_busy');
        if(!budgetNumber($in['daily']??null,serverDailyBudget())||!budgetNumber($in['monthly']??null,round(31*serverDailyBudget(),4))||!is_bool($in['paused']??null))accountFail(400,'budget_invalid');
        if(!updateBudgetPolicy($in))accountFail(503,'setup_incomplete');
        accountReply(200,['ok'=>true]);
    }
    if($action==='manage'){
        if(roleFor($user)!=='admin')accountFail(403,'forbidden');
        $id=$in['id']??null;$operation=$in['operation']??'';
        if(!is_int($id)||$id===(int)$user['id']||!in_array($operation,['approve','free','pro','block','unblock'],true))accountFail(400,'invalid');
        cohortLock($db);
        $q=$db->prepare('SELECT * FROM users WHERE id=?');$q->execute([$id]);$target=$q->fetch();if(!$target||roleFor($target)==='admin')accountFail(400,'invalid');
        if(in_array($operation,['approve','free','pro'],true)&&!$target['verified'])accountFail(400,'unverified');
        if(in_array($operation,['approve','free','unblock'],true)&&($operation==='free'||$target['plan']==='free')&&(!$target['approved']||$target['blocked']||$target['plan']==='pro')&&(int)$db->query("SELECT COUNT(*) FROM users WHERE approved=1 AND plan='free' AND blocked=0")->fetchColumn()>=FREE_COHORT_LIMIT)accountFail(429,'cohort_full');
        $sql=match($operation){'approve'=>'approved=1','free'=>"plan='free',approved=1",'pro'=>"plan='pro',approved=1",'block'=>'blocked=1','unblock'=>'blocked=0'};
        $db->prepare('UPDATE users SET '.$sql.' WHERE id=?')->execute([$id]);cohortUnlock($db);accountReply(200,['ok'=>true]);
    }
    accountFail(400,'invalid');
} catch(Throwable $e){error_log('SEO account: '.get_class($e));accountFail(503,'setup_incomplete');}
