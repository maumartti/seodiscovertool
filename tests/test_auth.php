<?php
declare(strict_types=1);
$temp=sys_get_temp_dir().'/seo-auth-test-'.bin2hex(random_bytes(8));mkdir($temp,0700);
define('SEO_CONFIG',$temp);define('SEO_STATE',$temp);
register_shutdown_function(function()use($temp){foreach(glob($temp.'/*')?:[] as $file)@unlink($file);@rmdir($temp);});
require __DIR__.'/../src/auth.php';
function check(bool $v,string $name):void {if(!$v){fwrite(STDERR,"FAIL: $name\n");exit(1);}}
file_put_contents($temp.'/admin.email','owner@example.com');
$db=accountDb();
$db->prepare('INSERT INTO users(email,name,google_sub,verified,created) VALUES(?,?,?,1,?)')->execute(['owner@example.com','Owner','google-owner',gmdate('c')]);
$row=$db->query('SELECT * FROM users')->fetch();
check(roleFor($row)==='admin','verified Google owner privilege');
check(array_key_exists('monthly_spend',publicAccount($row)),'admin retains cost telemetry');
$row['google_sub']=null;check(roleFor($row)==='pending','unverified provider cannot become owner');
check(validEmail("invalid\n@example.com")===null,'invalid email');
check(safeReturn('//evil.example')==='/account/','reject external redirect');
check(safeReturn('/es/domain-overview/?domain=example.com')==='/es/domain-overview/?domain=example.com','safe return');
$db->prepare('INSERT INTO users(email,name,verified,approved,created) VALUES(?,?,1,1,?)')->execute(['free@example.com','Free',gmdate('c')]);
$free=$db->query("SELECT * FROM users WHERE email='free@example.com'")->fetch();
check(roleFor($free)==='free','approved free account');
$GLOBALS['seoRequestDay']=gmdate('Y-m-d');$GLOBALS['seoRequestRole']='free';
for($i=0;$i<10;$i++)check(consumeQuery($free),'free query allowance');
check(!consumeQuery($free),'free daily limit');
check(publicAccount($free)['daily_limit']===10,'free displayed daily limit');
check(publicAccount($free)['monthly_data_remaining_pct']===100,'initial quota percentage');
foreach(['free','pro'] as $role){
    $account=publicAccount(array_replace($free,['plan'=>$role]));
    check(!array_key_exists('monthly_spend',$account)&&!array_key_exists('monthly_limit',$account),'customer account private costs');
    check(!array_key_exists('cost',publicResearchData(['cost'=>0.0132,'items'=>[['cpc'=>1.5]]],$role)),'customer report private costs');
}
check(publicResearchData(['cost'=>0.0132],'admin')['cost']===0.0132,'admin report cost retained');
check(FREE_LINK_ROWS===5&&FREE_KEYWORD_IDEAS===20&&FREE_LOCAL_BUSINESSES===10,'free preview limits');
check(keywordIdeaLimit('guest')===10&&keywordIdeaLimit('free')===20&&keywordIdeaLimit('pro')===100,'keyword tier limits');
check(keywordIdeaGate('guest',10)===null&&keywordIdeaGate('guest',20)==='guest_preview','guest keyword registration gate');
check(keywordIdeaGate('guest',50)==='guest_preview'&&keywordIdeaGate('guest',100)==='guest_preview','guest premium tier gate');
check(keywordIdeaGate('free',20)===null&&keywordIdeaGate('free',50)==='pro_preview'&&keywordIdeaGate('free',100)==='pro_preview','registered tier gate');
check(keywordIdeaGate('pro',100)===null&&keywordIdeaGate('admin',100)===null,'pro and admin full tier');
check(keywordIdeaPageValid(0,10)&&keywordIdeaPageValid(10,10)&&keywordIdeaPageValid(20,30)&&keywordIdeaPageValid(50,50),'keyword page sizes');
check(!keywordIdeaPageValid(0,30)&&!keywordIdeaPageValid(-1,10)&&!keywordIdeaPageValid(90,20)&&!keywordIdeaPageValid(10,'20')&&!keywordIdeaPageValid(100,1),'invalid keyword page bounds');
check(keywordIdeaGate('guest',10+10)==='guest_preview'&&keywordIdeaGate('free',10+10)===null&&keywordIdeaGate('free',20+30)==='pro_preview','offset plus limit must obey account cap');

check(reserveUserBudget($free,.30),'reserve $0.30');
check(!reserveUserBudget($free,.30),'monthly cap');
settleUserBudget($free,.30,.114);check(usageTotals((int)$free['id'])['micros']===114000,'settlement');
check(publicAccount($free)['monthly_data_remaining_pct']===77,'quota remaining after settlement');
check(reserveUserBudget($free,.38),'remaining balance');
check(!reserveUserBudget($free,.01),'remaining cap');
check(roleFor(array_replace($free,['blocked'=>1]))==='blocked','blocked account');
check(roleFor(array_replace($free,['plan'=>'pro']))==='pro','pro assigned');
// Trial quota is shared across tools, and remains separate from registered daily quota.
$day=gmdate('Y-m-d');$tomorrow=gmdate('Y-m-d',time()+86400);
$guest=['browser'=>'guest-a','network'=>'network-a'];
check(guestRemaining($guest,$day)===3,'guest starts with three trials');
check(consumeGuestQuery($guest,$day),'guest first consultation');
check(guestRemaining($guest,$day)===2,'guest second and third consultations available');
check(consumeGuestQuery($guest,$day),'guest second consultation');
check(guestRemaining($guest,$day)===1,'guest third consultation available');
check(consumeGuestQuery($guest,$day),'guest third consultation');
check(!consumeGuestQuery($guest,$day),'guest fourth consultation blocked');
check(!consumeGuestQuery(['browser'=>'new-cookie','network'=>'network-a'],$day),'clearing browser cookie cannot reset network daily quota');
check(guestRemaining($guest,$tomorrow)===0,'browser trial does not reset each day');
$other=['browser'=>'guest-b','network'=>'network-b'];
check(consumeGuestQuery($other,$day),'other network still gets trial');
refundGuestQuery($other,$day);
check(guestRemaining($other,$day)===3,'rejected reservation refunds trial');
check(reserveGuestBudget(.20,$day),'guest budget reservation');
settleGuestBudget(.20,.04,$day);
check(guestSpend($day)===40000,'guest cost settlement');
check(reserveGuestBudget(.45,$day),'guest reservation within budget');
check(!reserveGuestBudget(.02,$day),'global guest allowance protected');
check(!reserveUserBudget($free,.01),'registered free budget remains protected');
check(!array_key_exists('cost',publicResearchData(['cost'=>0.0132],'guest')),'guest does not see internal costs');
$GLOBALS['seoRequestRole']='guest';check(isFreeRequest(),'guests have free previews');
// First 50 verified accounts automatically receive Free status; no approval for unverified or blocked.
$insert=$db->prepare('INSERT INTO users(email,name,verified,created) VALUES(?,?,?,?)');
$find=$db->prepare('SELECT * FROM users WHERE email=?');
$insert->execute(['unverified@example.com','Unverified',0,gmdate('c')]);$find->execute(['unverified@example.com']);
check(roleFor(autoApproveVerified($find->fetch()))==='pending','unverified user not auto-approved');
for($i=0;$i<FREE_COHORT_LIMIT-1;$i++){
    $email='launch-'.$i.'@example.com';$insert->execute([$email,'Launch',1,gmdate('c')]);$find->execute([$email]);
    $activated=autoApproveVerified($find->fetch());check(roleFor($activated)==='free','verified launch user auto-approved');
    check(publicAccount($activated)['used_today']===0&&publicAccount($activated)['daily_limit']===10,'new account has ten separate searches');
}
$insert->execute(['waitlist@example.com','Waitlist',1,gmdate('c')]);$find->execute(['waitlist@example.com']);
check(roleFor(autoApproveVerified($find->fetch()))==='pending','50-account cohort cap');
$_SERVER['REMOTE_ADDR']='2001:4860:abcd:1234::1';
$network=accountNetwork();
$_SERVER['REMOTE_ADDR']='2001:4860:abcd:1234::2';
check(accountNetwork()===$network,'IPv6 /64 grouped');
$_SERVER['HTTP_X_FORWARDED_FOR']='1.2.3.4';
check(accountNetwork()===$network,'forwarded header ignored');
check(authLimit('test','key',2,60)&&authLimit('test','key',2,60)&&!authLimit('test','key',2,60),'atomic attempt cap');
$GLOBALS['seoGuest']=['browser'=>'rate-test','network'=>'net'];
for($i=0;$i<8;$i++)check(researchAttemptAllowed('guest',null),'guest per-minute requests');
check(!researchAttemptAllowed('guest',null),'guest rate limiter');
for($i=0;$i<5;$i++)check(registrationAllowed(),'shared registration allowance');
check(!registrationAllowed(),'shared signup limit');
echo "PASS: account roles, guest trials, automatic launch cohort, quotas, reservations and redirects\n";
