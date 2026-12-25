<?php
declare(strict_types=1);
require_once __DIR__.'/database.php';

// Private daily counters. Only actual results/work count, never pageviews, demos or quota denials.
const TOOL_USAGE_API=['ideas','volume','difficulty','domain','links','leads','lead_contacts'];
const TOOL_USAGE_BROWSER=['serp','meta','density','robots','sitemap'];
const TOOL_USAGE_PLANS=['guest','free','pro'];
function toolUsageRecord(PDO $db,mixed $tool,string $plan,string $day,int $providerCalls=0,int $cacheReports=0,int $cacheSections=0,int $errors=0): void {
    if(!in_array($tool,array_merge(TOOL_USAGE_API,TOOL_USAGE_BROWSER),true)||!in_array($plan,TOOL_USAGE_PLANS,true))return;
    $data=[$day,$tool,$plan,1,max(0,$providerCalls),min(1,max(0,$cacheReports)),max(0,$cacheSections),min(1,max(0,$errors))];
    $sql=databaseIsMysql($db)
      ? 'INSERT INTO tool_usage_daily(day,tool,plan,requests,provider_calls,cache_reports,cache_sections,errors) VALUES(?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE requests=requests+VALUES(requests),provider_calls=provider_calls+VALUES(provider_calls),cache_reports=cache_reports+VALUES(cache_reports),cache_sections=cache_sections+VALUES(cache_sections),errors=errors+VALUES(errors)'
      : 'INSERT INTO tool_usage_daily(day,tool,plan,requests,provider_calls,cache_reports,cache_sections,errors) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(day,tool,plan) DO UPDATE SET requests=requests+excluded.requests,provider_calls=provider_calls+excluded.provider_calls,cache_reports=cache_reports+excluded.cache_reports,cache_sections=cache_sections+excluded.cache_sections,errors=errors+excluded.errors';
    $db->prepare($sql)->execute($data);
}
function toolUsageBegin(mixed $mode,string $plan): void {
    if(!in_array($mode,TOOL_USAGE_API,true)||!in_array($plan,TOOL_USAGE_PLANS,true))return;
    $GLOBALS['seoToolUsage']=['tool'=>$mode,'plan'=>$plan,'provider_calls'=>0,'cache_sections'=>0];
    register_shutdown_function(static function(){toolUsageFinish(500,[]);});
}
function toolUsageProvider(int $count=1): void {
    if(isset($GLOBALS['seoToolUsage']))$GLOBALS['seoToolUsage']['provider_calls']+=max(0,$count);
}
function toolUsageCache(int $count=1): void {
    if(isset($GLOBALS['seoToolUsage']))$GLOBALS['seoToolUsage']['cache_sections']+=max(0,$count);
}
function toolUsageFinish(int $status,array $response): void {
    $usage=$GLOBALS['seoToolUsage']??null;unset($GLOBALS['seoToolUsage']);
    if(!$usage)return;
    $success=$status>=200&&$status<300&&($response['ok']??false)===true;
    if(!$success&&$usage['provider_calls']===0)return; // validation, rate/plan/budget gate
    $errored=!$success||!empty($response['errors'])||($response['state']??null)==='unavailable';
    try{
        toolUsageRecord(accountDb(),$usage['tool'],$usage['plan'],$GLOBALS['seoRequestDay']??gmdate('Y-m-d'),
            $usage['provider_calls'],(int)($success&&$usage['provider_calls']===0&&($response['cached']??false)===true),
            $success?$usage['cache_sections']:0,(int)$errored);
    }catch(Throwable $e){error_log('SEO tool metrics: '.get_class($e));}
}
function toolUsageSummary(PDO $db,int $now): array {
    $day=gmdate('Y-m-d',$now);
    $first=$db->query('SELECT MIN(day) FROM tool_usage_daily')->fetchColumn()?:null;
    $result=['first_day'=>$first,'periods'=>[]];
    $fields=['requests','provider_calls','cache_reports','cache_sections','errors'];
    $zero=array_fill_keys(array_merge($fields,TOOL_USAGE_PLANS),0);
    foreach(['today'=>$day,'week'=>gmdate('Y-m-d',$now-6*86400),'month'=>gmdate('Y-m-d',$now-29*86400),'all'=>'1970-01-01'] as $period=>$from){
        $rows=[];
        foreach(array_merge(TOOL_USAGE_API,TOOL_USAGE_BROWSER) as $tool)$rows[$tool]=['tool'=>$tool]+$zero;
        $q=$db->prepare('SELECT tool,plan,SUM(requests) AS requests,SUM(provider_calls) AS provider_calls,SUM(cache_reports) AS cache_reports,SUM(cache_sections) AS cache_sections,SUM(errors) AS errors FROM tool_usage_daily WHERE day>=? AND day<=? GROUP BY tool,plan');
        $q->execute([$from,$day]);
        foreach($q->fetchAll() as $row){
            if(!isset($rows[$row['tool']])||!in_array($row['plan'],TOOL_USAGE_PLANS,true))continue;
            $target=&$rows[$row['tool']];
            foreach($fields as $field)$target[$field]+=(int)$row[$field];
            $target[$row['plan']]+=(int)$row['requests'];
            unset($target);
        }
        $rows=array_values($rows);
        usort($rows,fn($a,$b)=>($b['requests']<=>$a['requests'])?:strcmp($a['tool'],$b['tool']));
        $totals=$zero;
        foreach($rows as $row)foreach($totals as $key=>$value)$totals[$key]+=$row[$key];
        $result['periods'][$period]=['rows'=>$rows,'totals'=>$totals];
    }
    return $result;
}
