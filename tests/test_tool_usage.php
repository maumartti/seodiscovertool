<?php
declare(strict_types=1);
$temp=sys_get_temp_dir().'/sdt-tool-usage-'.bin2hex(random_bytes(8));mkdir($temp,0700);
define('SEO_CONFIG',$temp);define('SEO_STATE',$temp);
register_shutdown_function(function()use($temp){foreach(glob($temp.'/*')?:[] as $f)@unlink($f);@rmdir($temp);});
require __DIR__.'/../src/auth.php';require __DIR__.'/../src/tool-usage.php';
function check(bool $ok,string $name):void {if(!$ok){fwrite(STDERR,"FAIL: ".$name.PHP_EOL);exit(1);}}
$db=accountDb();$now=time();$day=gmdate('Y-m-d',$now);$GLOBALS['seoRequestDay']=$day;
toolUsageBegin('domain','free');toolUsageProvider(5);toolUsageCache(2);toolUsageFinish(200,['ok'=>true,'cached'=>false]);toolUsageFinish(200,['ok'=>true]);
toolUsageBegin('ideas','guest');toolUsageCache();toolUsageFinish(200,['ok'=>true,'cached'=>true]);
toolUsageBegin('ideas','pro');toolUsageProvider();toolUsageFinish(502,['ok'=>false]);
toolUsageBegin('ideas','free');toolUsageFinish(429,['ok'=>false]);
toolUsageBegin('domain','admin');toolUsageProvider(7);toolUsageFinish(200,['ok'=>true]);
toolUsageRecord($db,'meta','guest',$day);toolUsageRecord($db,'meta','pro',$day);
toolUsageRecord($db,'robots','free',gmdate('Y-m-d',$now-8*86400));
toolUsageRecord($db,'sitemap','guest',gmdate('Y-m-d',$now-40*86400));
toolUsageRecord($db,'invalid','free',$day);toolUsageRecord($db,'ideas','admin',$day);
$d=toolUsageSummary($db,$now);
$t=$d['periods']['today']['totals'];
check($t['requests']===5&&$t['provider_calls']===6&&$t['cache_reports']===1&&$t['cache_sections']===3&&$t['errors']===1,'real work only, owner excluded, no duplicates');
check($t['guest']===2&&$t['free']===1&&$t['pro']===2,'plan totals');
check($d['periods']['week']['totals']['requests']===5&&$d['periods']['month']['totals']['requests']===6&&$d['periods']['all']['totals']['requests']===7,'period boundaries');
check(count($d['periods']['today']['rows'])===12,'all tools including zero usage');
$byTool=array_column($d['periods']['today']['rows'],null,'tool');
check($byTool['domain']['provider_calls']===5&&$byTool['domain']['cache_sections']===2&&$byTool['meta']['provider_calls']===0,'partial cache and local tool counters');
check($byTool['ideas']['errors']===1&&$byTool['ideas']['requests']===2,'paid error and cached result included, quota rejection excluded');
echo "PASS: per-tool usage, API calls, cache hits, admin exclusion and date ranges\n";
