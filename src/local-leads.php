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
require_once __DIR__.'/local-contacts.php';
function localMapRows(array $items,int $rowLimit,?callable $sign=null): array {
    $rows=[];$seen=[];$available=0;
    foreach($items as $item){
        if(!is_array($item)||($item['type']??null)!=='maps_search'||empty($item['title']))continue;
        if(in_array($item['business_status']??null,['permanently_closed','CLOSED_PERMANENTLY'],true))continue;
        $id=(string)($item['place_id']??$item['cid']??($item['title'].'|'.($item['address']??'')));
        if(isset($seen[$id]))continue;$seen[$id]=true;
        if($available>=50)break;
        $available++;if(count($rows)>=$rowLimit)continue;
        $url=contactUrl($item['url']??null);
        if(!$url&&is_string($item['domain']??null))$url=contactUrl('https://'.$item['domain']);
        if($url&&preg_match('/(^|\.)(google\.com|google\.com\.mx|maps\.app\.goo\.gl|goo\.gl)$/',contactHost($url)))$url=null;
        $profile=$url&&contactProfileOnly($url);$socials=[];
        if($url&&($net=contactNetwork($url)))$socials[$net]=$url;
        $rows[]=['name'=>$item['title'],'maps_place_id'=>is_string($item['place_id']??null)?$item['place_id']:null,'address'=>$item['address']??null,'city'=>$item['address_info']['city']??null,'phone'=>$item['phone']??null,'website'=>$url,'profile_only'=>(bool)$profile,'category'=>$item['category']??null,'rating'=>$item['rating']['value']??null,'reviews'=>$item['rating']['votes_count']??null,'map_position'=>$item['rank_group']??null,'socials'=>$socials,'emails'=>[],'contact_token'=>$url&&!$profile&&$sign?$sign($url):null];
    }
    return ['items'=>$rows,'available_count'=>$available];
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
    // One fixed-depth Maps request only; public website lookups are separate and unbilled.
    $reserve=0.01;
    if($spent+$reserve>dailyBetaBudget()+0.0000001) fail(429,'Daily private beta budget reached. Try tomorrow.','Límite diario de beta alcanzado. Prueba mañana.');
    reserveCurrentUser($reserve);
    if(!saveLedger($ledger,$spent+$reserve)) fail(503,'Unable to save budget.','No se pudo guardar el presupuesto.');
    $map=localProvider('serp/google/maps/live/advanced',['location_code'=>$country,'language_code'=>$language,'keyword'=>$term.' '.$city,'depth'=>100],$creds);
    $accounted=settledBetaCharge($reserve,$map['cost'],$map['ok']);
    settleCurrentUser($reserve,$accounted);
    if(!saveLedger($ledger,$spent+$accounted))fail(503,'Budget log update failed.','No se pudo actualizar el presupuesto.');
    if(!$map['ok'])fail(502,'DataForSEO returned an error. Check the API dashboard (status '.$map['code'].').','DataForSEO devolvió un error. Revisa el panel (estado '.$map['code'].').');
    $result=localMapRows($map['items'],$rowLimit,'contactToken');
    respond(200,['ok'=>true,'cost'=>$map['cost'],'city'=>$city,'term'=>$term]+$result);
}
