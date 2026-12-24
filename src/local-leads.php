<?php
declare(strict_types=1);
// Private beta only; called by api.php after authentication.
function localProvider(string $endpoint,array $task,string $creds): array {
    $ch=curl_init('https://api.dataforseo.com/v3/'.$endpoint);
    curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_POST=>true,CURLOPT_USERPWD=>$creds,CURLOPT_HTTPAUTH=>CURLAUTH_BASIC,CURLOPT_HTTPHEADER=>['Content-Type: application/json'],CURLOPT_POSTFIELDS=>json_encode([$task],JSON_UNESCAPED_UNICODE),CURLOPT_CONNECTTIMEOUT=>6,CURLOPT_TIMEOUT=>15,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2]);
    $body=curl_exec($ch);$http=curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
    $data=is_string($body)?json_decode($body,true):null;
    $code=(int)($data['tasks'][0]['status_code']??$data['status_code']??0);
    $cost=is_numeric($data['cost']??null)?max(0.0,(float)$data['cost']):null;
    $ok=$http===200&&($data['status_code']??null)===20000&&$code===20000;
    $items=$ok?($data['tasks'][0]['result'][0]['items']??[]):[];
    return ['ok'=>$ok,'code'=>$code,'cost'=>$cost,'items'=>is_array($items)?$items:[]];
}
function localOpportunity(array $row): ?int {
    if(empty($row['phone'])) return 0;
    if(empty($row['website'])||!empty($row['profile_only'])) return 100;
    if($row['rank']===null||$row['traffic']===null) return null;
    $lowRank=$row['rank']<=20;$lowTraffic=$row['traffic']<100;
    return $lowRank&&$lowTraffic?80:($lowRank||$lowTraffic?55:20);
}
function localLeads(array $in,int $country,string $language,string $creds): never {
    $term=$in['term']??null;$city=$in['city']??null;
    if(!is_string($term)||!is_string($city)||trim($term)===''||trim($city)===''||strlen($term)>160||strlen($city)>160||preg_match('/[\x00-\x1f]/',$term.$city)) fail(400,'Enter a business category and city.','Ingresa un rubro y una ciudad.');
    $term=trim($term);$city=trim($city);$rowLimit=isFreeRequest()?FREE_LOCAL_BUSINESSES:50;
    $dir='/var/lib/seodiscovertool';if(!is_dir($dir)||!is_writable($dir)||!function_exists('curl_init')) fail(503,'Server setup is incomplete.','Falta configurar el servidor.');
    $lock=@fopen($dir.'/budget.lock','c');if(!$lock||!flock($lock,LOCK_EX)) fail(503,'Unable to reserve request budget.','No se pudo reservar presupuesto.');
    $ledger=$dir.'/budget-'.gmdate('Y-m-d').'.json';$spent=0.0;
    if(is_file($ledger)){
        $existing=json_decode((string)file_get_contents($ledger),true);
        if(!is_array($existing)||!isset($existing['reserved'])||!is_numeric($existing['reserved'])) fail(503,'Budget log needs repair.','El registro de presupuesto requiere revisión.');
        $spent=(float)$existing['reserved'];
    }
    // Reserve three calls before contacting any provider.
    if($spent+0.15>dailyBetaBudget()+0.0000001) fail(429,'Daily private beta budget reached. Try tomorrow.','Límite diario de beta alcanzado. Prueba mañana.');
    reserveCurrentUser(0.15);
    if(!saveLedger($ledger,$spent+0.15)) fail(503,'Unable to save budget.','No se pudo guardar el presupuesto.');
    $market=['location_code'=>$country,'language_code'=>$language];
    $map=localProvider('serp/google/maps/live/advanced',$market+['keyword'=>$term.' '.$city,'depth'=>100],$creds);
    $accounted=settledBetaCharge(0.05,$map['cost'],$map['ok']);$cost=$map['cost']??0.0;$unknown=$map['cost']===null;
    if(!$map['ok']){
        settleCurrentUser(0.15,$accounted);
        if(!saveLedger($ledger,$spent+$accounted)) fail(503,'Budget log update failed.','No se pudo actualizar el presupuesto.');
        fail(502,'DataForSEO returned an error. Check the API dashboard (status '.$map['code'].').','DataForSEO devolvió un error. Revisa el panel (estado '.$map['code'].').');
    }
    $rows=[];$seen=[];$targets=[];$available=0;
    foreach($map['items'] as $item){
        if(!is_array($item)||($item['type']??null)!=='maps_search'||empty($item['title']))continue;
        if(in_array($item['business_status']??null,['permanently_closed','CLOSED_PERMANENTLY'],true))continue;
        $id=(string)($item['place_id']??$item['cid']??($item['title'].'|'.($item['address']??'')));
        if(isset($seen[$id]))continue;$seen[$id]=true;
        // Count additional eligible listings already returned by Maps, but only
        // collect and enrich the rows allowed by the current plan.
        if($available>=50)break;
        $available++;
        if(count($rows)>=$rowLimit)continue;
        $url=is_string($item['url']??null)?$item['url']:null;
        $domain=normalizeDomain($item['domain']??$url);
        if($domain&&preg_match('/(^|\.)(google\.com|google\.com\.mx|maps\.app\.goo\.gl|goo\.gl)$/',$domain)){$domain=null;$url=null;}
        $profileOnly=$domain&&preg_match('/(^|\.)(facebook\.com|instagram\.com|linkedin\.com|linktr\.ee|tiktok\.com|youtube\.com|yelp\.com|tripadvisor\.com|wa\.me)$/',$domain);
        $website=$domain?($url??'https://'.$domain):null;
        if($profileOnly)$domain=null;
        if($domain)$targets[$domain]=true;
        $rows[]=['name'=>$item['title'],'address'=>$item['address']??null,'city'=>$item['address_info']['city']??null,'phone'=>$item['phone']??null,'website'=>$website,'profile_only'=>(bool)$profileOnly,'domain'=>$domain,'category'=>$item['category']??null,'rating'=>$item['rating']['value']??null,'reviews'=>$item['rating']['votes_count']??null,'map_position'=>$item['rank_group']??null,'rank'=>null,'traffic'=>null,'keywords'=>null];
    }
    $errors=[];$ranks=[];$traffic=[];
    if($targets){
        $domains=array_keys($targets);
        $rank=localProvider('backlinks/bulk_ranks/live',['targets'=>$domains,'rank_scale'=>'one_hundred'],$creds);
        $accounted+=settledBetaCharge(0.05,$rank['cost'],$rank['ok']);$cost+=$rank['cost']??0.0;$unknown=$unknown||$rank['cost']===null;
        if(!$rank['ok'])$errors['rank']=$rank['code'];else foreach($rank['items'] as $r){if(is_array($r)&&isset($r['target']))$ranks[$r['target']]=$r['rank']??null;}
        $search=localProvider('dataforseo_labs/google/bulk_traffic_estimation/live',$market+['targets'=>$domains,'item_types'=>['organic']],$creds);
        $accounted+=settledBetaCharge(0.05,$search['cost'],$search['ok']);$cost+=$search['cost']??0.0;$unknown=$unknown||$search['cost']===null;
        if(!$search['ok'])$errors['traffic']=$search['code'];else foreach($search['items'] as $r){if(is_array($r)&&isset($r['target']))$traffic[$r['target']]=$r['metrics']['organic']??[];}
    }
    settleCurrentUser(0.15,$accounted);
        if(!saveLedger($ledger,$spent+$accounted)) fail(503,'Budget log update failed.','No se pudo actualizar el presupuesto.');
    foreach($rows as &$row){
        $d=$row['domain'];if($d){$row['rank']=$ranks[$d]??null;$row['traffic']=$traffic[$d]['etv']??null;$row['keywords']=$traffic[$d]['count']??null;}
        $row['opportunity']=localOpportunity($row);
    }unset($row);
    usort($rows,fn($a,$b)=>($b['opportunity']??-1)<=>($a['opportunity']??-1));
    // Do not persist lead contact details or expose raw provider responses.
    respond(200,['ok'=>true,'items'=>$rows,'available_count'=>$available,'errors'=>$errors,'cost'=>$unknown?null:$cost,'city'=>$city,'term'=>$term]);
}
