<?php
declare(strict_types=1);
// The authenticated API dispatcher is the only caller. This file has no standalone entry point.
require_once __DIR__.'/search-cache.php';
require_once __DIR__.'/tool-usage.php';
function normalizeDomain(mixed $value): ?string {
    if (!is_string($value)||strlen($value)>2048) return null;
    $value=trim($value);
    if ($value===''||preg_match('/[\x00-\x20\x7f]/',$value)) return null;
    $parsed=parse_url(preg_match('~^https?://~i',$value)?$value:'https://'.$value);
    if (!is_array($parsed)||isset($parsed['user'])||isset($parsed['pass'])||isset($parsed['port'])) return null;
    $host=strtolower(rtrim((string)($parsed['host']??''),'.'));
    $host=preg_replace('/^www\./','',$host);
    if (!$host||strlen($host)>253||filter_var($host,FILTER_VALIDATE_IP)||!preg_match('/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?)$/D',$host)) return null;
    return $host;
}
function domainFields(array $item,array $keys): array {
    $out=[];foreach($keys as $key) $out[$key]=$item[$key]??null;return $out;
}
function domainSection(string $key,array $result,?int $limit=null): array {
    $items=is_array($result['items']??null)?$result['items']:[];
    if($key==='overview') {
        $metrics=$items[0]['metrics']??[];
        $fields=['count','etv','estimated_paid_traffic_cost','pos_1','pos_2_3','pos_4_10','pos_11_20','pos_21_30','pos_31_40','pos_41_50','pos_51_60','pos_61_70','pos_71_80','pos_81_90','pos_91_100','is_new','is_up','is_down','is_lost'];
        return ['organic'=>domainFields($metrics['organic']??[],$fields),'paid'=>domainFields($metrics['paid']??[],$fields)];
    }
    if($key==='history') {
        $months=[];
        foreach($items as $item){
            if(!is_array($item)) continue;
            $year=filter_var($item['year']??null,FILTER_VALIDATE_INT);
            $month=filter_var($item['month']??null,FILTER_VALIDATE_INT);
            if($year===false||$year<2020||$year>2100||$month===false||$month<1||$month>12) continue;
            $traffic=$item['metrics']['organic']['etv']??null;
            $months[$year*12+$month]=['year'=>$year,'month'=>$month,'traffic'=>is_numeric($traffic)&&is_finite((float)$traffic)&&(float)$traffic>=0?(float)$traffic:null];
        }
        ksort($months,SORT_NUMERIC);
        return ['items'=>array_slice(array_values($months),-($limit??12))];
    }
    if($key==='summary') {
        $out=domainFields($result,['rank','backlinks','referring_domains','referring_main_domains','referring_ips','referring_pages','broken_backlinks','broken_pages','backlinks_spam_score','crawled_pages','first_seen','referring_links_types','referring_links_flags']);
        $out['target_spam_score']=$result['info']['target_spam_score']??null;
        return $out;
    }
    $rows=[];
    foreach(array_slice($items,0,$limit??($key==='competitors'?10:20)) as $item) {
        if(!is_array($item)) continue;
        if($key==='keywords') {
            $kw=$item['keyword_data']??[];$serp=$item['ranked_serp_element']['serp_item']??[];
            $rows[]=['keyword'=>$kw['keyword']??null,'position'=>$serp['rank_group']??null,'volume'=>$kw['keyword_info']['search_volume']??null,'kd'=>$kw['keyword_properties']['keyword_difficulty']??null,'traffic'=>$serp['etv']??null,'url'=>$serp['url']??null];
        } elseif($key==='backlinks') {
            $rows[]=domainFields($item,['url_from','url_to','anchor','dofollow','domain_from_rank','backlink_spam_score','first_seen']);
        } elseif($key==='referrers') {
            $rows[]=domainFields($item,['domain','rank','backlinks','referring_pages','first_seen']);
        } elseif($key==='competitors') {
            $rows[]=['domain'=>$item['domain']??null,'intersections'=>$item['intersections']??null,'avg_position'=>$item['avg_position']??null,'traffic'=>$item['full_domain_metrics']['organic']['etv']??null,'keywords'=>$item['full_domain_metrics']['organic']['count']??null];
        }
    }
    return ['total'=>$result['total_count']??null,'items'=>$rows];
}
function domainReport(array $in,?int $country,?string $language,string $creds,bool $snapshotOnly=false): never {
    $domain=normalizeDomain($in['domain']??null);
    if($domain===null) fail(400,'Enter a valid domain or website URL.','Ingresa un dominio o URL válida.');
    $dir='/var/lib/seodiscovertool';
    if(!is_dir($dir)||!is_writable($dir)||!function_exists('curl_multi_init')) fail(503,'Server setup is incomplete.','Falta configurar el servidor.');
    $market=['target'=>$domain,'location_code'=>$country,'language_code'=>$language];
    $links=['target'=>$domain,'include_subdomains'=>true,'rank_scale'=>'one_hundred','backlinks_status_type'=>'live'];
    $free=isFreeRequest();
    // Fixed endpoints and bounded list sizes; no user-provided paths or paid optional parameters.
    $jobs=[
        'overview'=>['dataforseo_labs/google/domain_rank_overview',$market],
        'summary'=>['backlinks/summary',$links],
        'keywords'=>['dataforseo_labs/google/ranked_keywords',$market+['item_types'=>['organic'],'limit'=>($free?FREE_DOMAIN_KEYWORDS:20),'order_by'=>['ranked_serp_element.serp_item.rank_group,asc']]],
        'backlinks'=>['backlinks/backlinks',$links+['limit'=>5,'order_by'=>['rank,desc']]],
        'referrers'=>['backlinks/referring_domains',$links+['limit'=>5,'order_by'=>['backlinks,desc']]],
        'competitors'=>['dataforseo_labs/google/competitors_domain',$market+['limit'=>($free?FREE_COMPETITORS:10)]],
    ];
    $historyMonths=$free?3:12;
    if(!$snapshotOnly&&($in['mode']??null)!=='links'){
        $monthStart=new DateTimeImmutable('first day of this month',new DateTimeZone('UTC'));
        $jobs['history']=['dataforseo_labs/google/historical_rank_overview',$market+['date_from'=>$monthStart->modify('-'.$historyMonths.' months')->format('Y-m-d'),'date_to'=>$monthStart->modify('-1 day')->format('Y-m-d'),'correlate'=>true]];
    }
    if(($in['mode']??null)==='links') {
        $list=$in['list_type']??'backlinks';
        $offset=$in['offset']??0;
        if(!in_array($list,['backlinks','referrers'],true)||!is_int($offset)||$offset<0||$offset%50!==0||$offset>9950) fail(400,'Invalid filters.','Filtros inválidos.');
        $job=$jobs[$list];
        $job[1]['limit']=$free?FREE_LINK_ROWS:50;
        $job[1]['offset']=$offset;
        $jobs=$offset===0?['summary'=>$jobs['summary'],$list=>$job]:[$list=>$job];
    }
    // Share the same daily ledger and lock with the keyword tools.
    $lock=budgetLock($dir);
    if(!$lock)fail(429,'Another report is running. Try again in a moment.','Hay otro informe en curso. Intenta en unos segundos.','busy');
    $GLOBALS['seoRequestDay']=gmdate('Y-m-d');
    $sections=[];$pending=[];$errors=[];$cost=0.0;$unknownCost=false;$cacheDates=[];
    foreach($jobs as $key=>$job){
        $hash=searchCacheKey(['v1',$job]);$ttl=searchCacheDomainTtl($key);
        $entry=searchCacheLookup('domain',$hash,$ttl);
        // A higher-tier stored report can serve the free preview without exposing locked rows.
        if(!$entry&&$free&&in_array($key,['keywords','competitors','backlinks','referrers'],true)&&isset($job[1]['limit'])){
            $larger=$job;$larger[1]['limit']=match($key){'keywords'=>20,'competitors'=>10,default=>isset($list)?50:5};
            if($larger[1]['limit']>$job[1]['limit'])$entry=searchCacheLookup('domain',searchCacheKey(['v1',$larger]),$ttl);
        }
        if($entry){
            $sections[$key]=$entry['data']['section'];
            if(isset($job[1]['limit'])&&is_array($sections[$key]['items']??null))$sections[$key]['items']=array_slice($sections[$key]['items'],0,$job[1]['limit']);
            $cacheDates[]=$entry['stored_at'];
        }else $pending[$key]=[$job[0],$job[1],$hash];
    }
    if($pending) {
        $reserve=0.05*count($pending);
        [$ledger,$spent]=providerBudget($reserve);
        reserveProviderCharge($ledger,$spent,$reserve);
        // Parallel provider requests keep the complete report responsive.
        $multi=curl_multi_init();$handles=[];
        foreach($pending as $key=>[$endpoint,$task,$hash]){
            $ch=curl_init('https://api.dataforseo.com/v3/'.$endpoint.'/live');
            curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_POST=>true,CURLOPT_USERPWD=>$creds,CURLOPT_HTTPAUTH=>CURLAUTH_BASIC,CURLOPT_HTTPHEADER=>['Content-Type: application/json'],CURLOPT_POSTFIELDS=>json_encode([$task]),CURLOPT_CONNECTTIMEOUT=>8,CURLOPT_TIMEOUT=>20,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2]);
            curl_multi_add_handle($multi,$ch);$handles[$key]=$ch;
        }
        toolUsageProvider(count($handles));
        do {$status=curl_multi_exec($multi,$running);if($running&&$status===CURLM_OK){if(curl_multi_select($multi,1.0)===-1) usleep(10000);}} while($running&&$status===CURLM_OK);
        $accounted=0.0;
        foreach($handles as $key=>$ch) {
            $body=curl_multi_getcontent($ch);$http=curl_getinfo($ch,CURLINFO_HTTP_CODE);
            curl_multi_remove_handle($multi,$ch);curl_close($ch);
            $data=is_string($body)?json_decode($body,true):null;
            $known=providerReportedCost($data['cost']??null);
            if($known===null) $unknownCost=true;else $cost+=$known;
            $code=(int)($data['tasks'][0]['status_code']??$data['status_code']??0);
            $accounted+=settledBetaCharge(0.05,$known,$http===200&&($data['status_code']??null)===20000&&$code===20000);
            if($http!==200||($data['status_code']??null)!==20000||$code!==20000){
                $errors[$key]=$code;continue;
            }
            $result=$data['tasks'][0]['result'][0]??[];
            if(!is_array($result)) $result=[];
            $sections[$key]=domainSection($key,$result,$key==='history'?$historyMonths:($pending[$key][1]['limit']??null));
            if($result)searchCacheSave('domain',$pending[$key][2],['section'=>$sections[$key]],searchCacheDomainTtl($key));
        }
        curl_multi_close($multi);
        settleCurrentUser($reserve,$accounted);
        if(!saveLedger($ledger,$spent+$accounted)) fail(503,'Budget log update failed.','No se pudo actualizar el presupuesto.');
    }
    if(!$pending)consumeCurrentQuery();
    if(!$sections) fail(502,'DataForSEO returned an error. Check the API dashboard (status '.(int)(reset($errors)?:0).').','DataForSEO devolvió un error. Revisa el panel (estado '.(int)(reset($errors)?:0).').');
    toolUsageCache(count($cacheDates));
    respond(200,['ok'=>true,'domain'=>$domain,'sections'=>$sections,'errors'=>$errors,'cost'=>$unknownCost?null:$cost,'cached'=>!$pending,'cached_at'=>$cacheDates?min($cacheDates):null,'list_type'=>$list??null,'offset'=>$offset??null,'limit'=>isset($list)?($free?FREE_LINK_ROWS:50):null]);
}
