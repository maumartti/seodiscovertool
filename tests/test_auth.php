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
for($i=0;$i<7;$i++)check(consumeQuery($free),'free query allowance');
check(!consumeQuery($free),'free daily limit');
check(publicAccount($free)['daily_limit']===7,'free displayed daily limit');
check(publicAccount($free)['monthly_data_remaining_pct']===100,'initial quota percentage');
foreach(['free','pro'] as $role){
    $account=publicAccount(array_replace($free,['plan'=>$role]));
    check(!array_key_exists('monthly_spend',$account)&&!array_key_exists('monthly_limit',$account),'customer account private costs');
    check(!array_key_exists('cost',publicResearchData(['cost'=>0.0132,'items'=>[['cpc'=>1.5]]],$role)),'customer report private costs');
}
check(publicResearchData(['cost'=>0.0132],'admin')['cost']===0.0132,'admin report cost retained');
check(FREE_LINK_ROWS===5&&FREE_KEYWORD_IDEAS===20&&FREE_LOCAL_BUSINESSES===10,'free preview limits');
check(reserveUserBudget($free,.30),'reserve $0.30');
check(!reserveUserBudget($free,.30),'monthly cap');
settleUserBudget($free,.30,.114);check(usageTotals((int)$free['id'])['micros']===114000,'settlement');
check(publicAccount($free)['monthly_data_remaining_pct']===77,'quota remaining after settlement');
check(reserveUserBudget($free,.38),'remaining balance');
check(!reserveUserBudget($free,.01),'remaining cap');
check(roleFor(array_replace($free,['blocked'=>1]))==='blocked','blocked account');
check(roleFor(array_replace($free,['plan'=>'pro']))==='pro','pro assigned');
echo "PASS: account roles, quotas, reservations and redirects\n";
