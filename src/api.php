<?php
declare(strict_types=1);
require_once __DIR__.'/budget.php';
require_once __DIR__.'/auth.php';
require_once __DIR__.'/search-cache.php';
require_once __DIR__.'/tool-usage.php';
// Only this endpoint makes paid requests. Configuration and logs are outside the webroot.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function respond(int $status, array $data): never {
    toolUsageFinish($status,$data);
    http_response_code($status);
    if(isset($GLOBALS['seoRequestRole']))$data['plan']=$GLOBALS['seoRequestRole'];
    echo json_encode(publicResearchData($data,$GLOBALS['seoRequestRole']??null), JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function fail(int $status, string $en, string $es, ?string $code=null): never {
    if(($GLOBALS['seoRequestRole']??null)!=='admin'){
        if($en==='Daily private beta budget reached. Try tomorrow.'){
            $en='New-data requests are temporarily limited. Please try again later.';$es='Las consultas de datos nuevos están temporalmente limitadas. Intenta más tarde.';
        }elseif($status>=500){
            error_log('SEO research: '.$en);
            $en='Research is temporarily unavailable. Please try again later.';$es='La consulta no está disponible temporalmente. Intenta más tarde.';
        }elseif(str_starts_with($en,'Confirm ')){
            $en='Please submit the request again.';$es='Vuelve a enviar la consulta.';
        }
    }
    respond($status, ['ok'=>false,'error'=>$en,'error_es'=>$es,'error_code'=>$code]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405,'POST required.','Se requiere POST.');
if (!str_starts_with($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) fail(415,'JSON required.','Se requiere JSON.');
$raw = file_get_contents('php://input', false, null, 0, 16385);
if ($raw === false || strlen($raw) > 16384) fail(413,'Request too large.','Solicitud demasiado grande.');
$in = json_decode($raw,true);
if (!is_array($in)) fail(400,'Invalid request.','Solicitud inválida.');
if(!originAllowed()) fail(403,'Sign in to use this tool.','Inicia sesión para usar esta herramienta.','sign_in');
$creds=@file_get_contents('/etc/seodiscovertool/dataforseo.credentials');
if($creds===false||!str_contains($creds,':')) fail(503,'Server setup is incomplete.','Falta configurar el servidor.');
try {
    $user=accountUser();
    $role=$user?roleFor($user):'guest';
    if($role==='guest')$GLOBALS['seoGuest']=guestIdentity();
    if(!in_array($role,['admin','free','pro','guest'],true))fail(403,'Your account is awaiting verification or approval.','Tu cuenta está pendiente de verificación o aprobación.','account_pending');
    $GLOBALS['seoUser']=$user;$GLOBALS['seoRequestRole']=$role;$GLOBALS['seoRequestDay']=gmdate('Y-m-d');
    session_write_close();
} catch(Throwable $e){fail(503,'Server setup is incomplete.','Falta configurar el servidor.');}
$mode = $in['mode'] ?? '';
toolUsageBegin($mode,$role);
// Bound attempts before paid work, including cache hits and invalid/failed requests.
try{
    if(!researchAttemptAllowed($role,$user,$mode==='lead_contacts'))fail(429,'Too many requests. Wait a moment and try again.','Demasiadas solicitudes. Espera un momento y vuelve a intentarlo.','rate_limit');
}catch(Throwable $e){fail(503,'Research protection unavailable.','Protección de consultas no disponible.');}
if($mode==='lead_contacts'){require_once __DIR__.'/local-contacts.php';localContactLookup($in);}
if (!in_array($mode,['ideas','volume','difficulty','domain','leads','links'],true)) fail(400,'Invalid tool.','Herramienta inválida.');
try{assertDailyQueryAvailable($user);}catch(Throwable $e){fail(503,'Server setup is incomplete.','Falta configurar el servidor.');}
if(isFreeRequest()&&$mode==='links'&&($in['offset']??0)!==0)fail(403,'Extended link reports require Pro.','Los informes ampliados de enlaces requieren Pro.','pro_preview');
if ($mode==='links') {
    if (($in['report_confirmed']??null)!==true) fail(422,'Confirm the domain report estimate first.','Confirma primero el costo estimado del informe.');
    require_once __DIR__.'/domain-report.php';
    domainReport($in,null,null,trim($creds));
}
$country = $in['country'] ?? null; $language = $in['language'] ?? null;
$locations=json_decode((string)@file_get_contents(__DIR__.'/assets/locations.json'),true);
if (!is_array($locations) || count($locations)<20) fail(503,'Server setup is incomplete.','Falta configurar el servidor.');
$source=null;
if (is_int($country) && is_string($language)) {
    foreach ($locations as $row) {
        if (($row['code']??null)===$country) {
            if (isset($row['languages'][$language])) $source='labs';
            elseif (isset($row['ads_languages'][$language])) $source='google_ads';
            break;
        }
    }
}
if ($source===null) fail(400,'Invalid country or language.','País o idioma inválido.');
if ($mode==='leads') {
    if ($source!=='labs') fail(422,'Domain analysis requires a supported Labs country and language.','El análisis de dominios requiere un país e idioma compatibles con Labs.');
    if (($in['report_confirmed']??null)!==true) fail(422,'Confirm the domain report estimate first.','Confirma primero el costo estimado del informe.');
    require_once __DIR__.'/local-leads.php';
    localLeads($in,$country,$language,trim($creds));
}
if ($mode==='domain') {
    if ($source!=='labs') fail(422,'Domain analysis requires a supported Labs country and language.','El análisis de dominios requiere un país e idioma compatibles con Labs.');
    if (($in['report_confirmed']??null)!==true) fail(422,'Confirm the domain report estimate first.','Confirma primero el costo estimado del informe.');
    require_once __DIR__.'/domain-report.php';
    domainReport($in,$country,$language,trim($creds));
}

if ($source==='google_ads' && $mode==='difficulty') fail(422,'Organic difficulty is unavailable for this country and language. Use Keyword Volume Checker instead.','La dificultad orgánica no está disponible para este país e idioma. Usa el comprobador de volumen.','keyword_volume');
if ($source==='google_ads' && ($in['ads_confirmed']??null)!==true) fail(422,'Confirm the Google Ads estimate before requesting data.','Confirma el costo estimado de Google Ads antes de consultar los datos.');
$keyword = $in['keyword'] ?? null;
if (!is_string($keyword) || strlen($keyword)>3500 || trim($keyword)==='') fail(400,'Enter a keyword.','Ingresa palabras clave.');
$keywords = $mode==='ideas' ? [trim($keyword)] : array_values(array_unique(array_filter(array_map('trim',preg_split('/\R/u',$keyword) ?: []),fn($x)=>$x!=='')));
if (count($keywords)<1 || count($keywords)>10 || array_filter($keywords,fn($k)=>strlen($k)>300||preg_match('/[\x00-\x1f]/',$k))) fail(400,'Enter up to 10 short keywords.','Ingresa hasta 10 palabras clave cortas.');
$task=['keywords'=>$keywords,'location_code'=>$country,'language_code'=>$language];
$endpoint=$source==='labs'?'keyword_overview':'search_volume';
$limit=count($keywords);$min=0;$offset=0;
if ($mode==='ideas') {
    $endpoint=$source==='labs'?'keyword_ideas':'keywords_for_keywords';
    $limit=$in['limit']??10; $offset=$in['offset']??0; $min=$in['minvol']??0; $max=$in['maxkd']??100;
    if(!keywordIdeaPageValid($offset,$limit)||!is_int($min)||$min<0||$min>1000000000||!is_int($max)||$max<0||$max>100) fail(400,'Invalid filters.','Filtros inválidos.');
    // Reject a locked tier before any paid API call or quota consumption.
    $gate=keywordIdeaGate($role,$offset+$limit);
    if($gate==='guest_preview')fail(403,'Create a free account to explore more keyword ideas.','Crea una cuenta gratis para explorar más ideas de palabras clave.',$gate);
    if($gate==='pro_preview')fail(403,'Explore larger keyword reports with Pro.','Explora informes de palabras clave más amplios con Pro.',$gate);
    if ($source==='labs') {
        $task['limit']=$limit;if($offset>0)$task['offset']=$offset; $filters=[];
        if($min>0) $filters[]=['keyword_info.search_volume','>=',$min];
        if($max<100){if($filters)$filters[]='and';$filters[]=['keyword_properties.keyword_difficulty','<=',$max];}
        if(count($filters)===1)$task['filters']=$filters[0];elseif($filters)$task['filters']=$filters;
    } elseif($max<100) fail(422,'Organic difficulty is unavailable for this country and language. Use Keyword Volume Checker instead.','La dificultad orgánica no está disponible para este país e idioma. Usa el comprobador de volumen.','keyword_volume');
}
if ($source==='google_ads') $task['search_partners']=false;
$apiPath=$source==='labs'?'dataforseo_labs/google/':'keywords_data/google_ads/';
$dir='/var/lib/seodiscovertool';
if(!is_dir($dir)||!is_writable($dir)||!function_exists('curl_init')) fail(503,'Server setup is incomplete.','Falta configurar el servidor.');
$cacheKey=[$source,$endpoint,$task,$limit,$min];if($offset>0)$cacheKey[]=$offset;
$cacheHash=searchCacheKey($cacheKey);
// Serialize paid calls, including budget reservation, across PHP workers.
$lock=budgetLock($dir);
if(!$lock)fail(429,'Another report is running. Try again in a moment.','Hay otro informe en curso. Intenta en unos segundos.','busy');
$GLOBALS['seoRequestDay']=gmdate('Y-m-d');
$entry=searchCacheLookup('keywords',$cacheHash,SEARCH_CACHE_STANDARD_TTL);
// A previously paid larger report can satisfy a smaller, otherwise identical page.
// Still enforce account gates and return only the requested number of rows.
if(!$entry&&$mode==='ideas'){
    foreach([20,50,100] as $larger){
        if($larger<=$limit||$offset+$larger>PRO_KEYWORD_IDEAS)continue;
        $largerTask=$task;if($source==='labs')$largerTask['limit']=$larger;
        $largerKey=[$source,$endpoint,$largerTask,$larger,$min];if($offset>0)$largerKey[]=$offset;
        if($entry=searchCacheLookup('keywords',searchCacheKey($largerKey),SEARCH_CACHE_STANDARD_TTL))break;
    }
}
if($entry){
    $cached=$entry['data'];
    if($mode==='ideas')$cached['items']=array_slice($cached['items'],0,$limit);
    consumeCurrentQuery();toolUsageCache();$cached['cost']=0;$cached['cached']=true;$cached['cached_at']=$entry['stored_at'];respond(200,$cached);
}
$estimate=$source==='google_ads'?0.09:0.012+0.00012*$limit;
// 5-cent reserve per call covers expected base pricing, not a provider-side hard cap.
// Reserve before each request; settle against the confirmed cost on success.
$reserve=$source==='google_ads'?max(0.10,$estimate):max(0.05,$estimate);
[$ledger,$spent]=providerBudget($reserve);
reserveProviderCharge($ledger,$spent,$reserve);
$ch=curl_init('https://api.dataforseo.com/v3/'.$apiPath.$endpoint.'/live');
curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_POST=>true,CURLOPT_USERPWD=>trim($creds),CURLOPT_HTTPAUTH=>CURLAUTH_BASIC,CURLOPT_HTTPHEADER=>['Content-Type: application/json'],CURLOPT_POSTFIELDS=>json_encode([$task],JSON_UNESCAPED_UNICODE),CURLOPT_CONNECTTIMEOUT=>10,CURLOPT_TIMEOUT=>30,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2]);
toolUsageProvider();
$body=curl_exec($ch);$http=curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
$data=is_string($body)?json_decode($body,true):null;
if(!is_array($data)||$http!==200) fail(502,'Data provider unavailable. A budget reservation was retained.','Proveedor no disponible. Se mantuvo una reserva de presupuesto.');
$cost=providerReportedCost($data['cost']??null);
$accounted=settledBetaCharge($reserve,$cost,($data['status_code']??null)===20000&&($data['tasks'][0]['status_code']??null)===20000);
settleCurrentUser($reserve,$accounted);
if(!saveLedger($ledger,$spent+$accounted)) fail(503,'Budget log update failed.','No se pudo actualizar el presupuesto.');
if(($data['status_code']??null)!==20000||($data['tasks'][0]['status_code']??null)!==20000) fail(502,'DataForSEO returned an error. Check the API dashboard (status '.(int)($data['tasks'][0]['status_code']??$data['status_code']??0).').','DataForSEO devolvió un error. Revisa el panel (estado '.(int)($data['tasks'][0]['status_code']??$data['status_code']??0).').');
$items=[];
if ($source==='google_ads') {
    $result=$data['tasks'][0]['result']??[];
    foreach($result as $item) {
        if (!is_array($item)||!isset($item['keyword'])) continue;
        if ($mode==='ideas' && $min>0 && (!is_numeric($item['search_volume']??null)||$item['search_volume']<$min)) continue;
        $items[]=['keyword'=>(string)$item['keyword'],'volume'=>$item['search_volume']??null,'kd'=>null,'cpc'=>$item['cpc']??null,'ads'=>$item['competition']??null,'intent'=>null,'history'=>array_slice(is_array($item['monthly_searches']??null)?$item['monthly_searches']:[],0,12)];
    }
    $total=count($items);
    if ($mode==='ideas') $items=array_slice($items,$offset,$limit);
} else {
    $result=$data['tasks'][0]['result'][0]??[];
    foreach(($result['items']??[]) as $item){
        $info=$item['keyword_info']??[]; $props=$item['keyword_properties']??[];
        $items[]=['keyword'=>(string)($item['keyword']??''),'volume'=>$info['search_volume']??null,'kd'=>$props['keyword_difficulty']??null,'cpc'=>$info['cpc']??null,'ads'=>$info['competition_level']??null,'intent'=>$item['search_intent_info']['main_intent']??null,'history'=>array_slice(is_array($info['monthly_searches']??null)?$info['monthly_searches']:[],0,12)];
    }
    $total=$result['total_count']??count($items);
}
if($mode==='ideas')$items=array_slice($items,0,$limit);
$out=['ok'=>true,'items'=>$items,'total'=>$total,'cost'=>$cost,'cached'=>false,'source'=>$source];
searchCacheSave('keywords',$cacheHash,$out,SEARCH_CACHE_STANDARD_TTL);
respond(200,$out);
