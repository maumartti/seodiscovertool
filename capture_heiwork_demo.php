<?php
declare(strict_types=1);
// Run explicitly from the server CLI as www-data. Never copied to the webroot.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require __DIR__.'/src/budget.php';
require __DIR__.'/src/domain-report.php';
umask(0077);
const SNAPSHOT_FILE='/var/lib/seodiscovertool/heiwork-demo.json';
// Only a local administrator can run this script. It shares the normal global
// provider ledger and lock; no user account usage is charged for this owner demo.
function isFreeRequest(): bool{return false;}
function reserveCurrentUser(float $reserve): void{}
function settleCurrentUser(float $reserve,float $actual): void{}
function consumeCurrentQuery(): void{}
function saveLedger(string $path,float $amount): bool{
    $tmp=$path.'.tmp';return file_put_contents($tmp,json_encode(['reserved'=>$amount]),LOCK_EX)!==false&&rename($tmp,$path);
}
function fail(int $status,string $en,string $es,?string $code=null): never{
    fwrite(STDERR,"Snapshot not saved: ".$en."\n");exit(1);
}
function respond(int $status,array $data): never{
    $sections=$data['sections']??[];
    foreach(['overview','summary','keywords','competitors','backlinks','referrers'] as $key){
        if(!isset($sections[$key])||!is_array($sections[$key])){
            fail(502,'Missing '.$key.' in provider report. No previous snapshot was overwritten.','Informe incompleto.');
        }
    }
    // Only fields used by the public demonstration, no raw tasks, account details, or costs.
    $overview=$sections['overview'];$summary=$sections['summary'];
    $safe=[
        'overview'=>['organic'=>domainFields($overview['organic']??[],['etv','count']),'paid'=>domainFields($overview['paid']??[],['etv'])],
        'summary'=>domainFields($summary,['rank','backlinks','referring_domains','backlinks_spam_score'])
    ];
    $fields=[
        'keywords'=>['keyword','position','volume','kd','traffic','url'],
        'competitors'=>['domain','intersections','keywords','traffic'],
        'backlinks'=>['url_from','url_to','anchor','domain_from_rank','dofollow','backlink_spam_score','first_seen'],
        'referrers'=>['domain','backlinks','rank','first_seen'],
    ];
    foreach($fields as $key=>$keys){
        $items=array_values(array_filter($sections[$key]['items']??[],'is_array'));
        if($key==='competitors')usort($items,fn($a,$b)=>(($b['traffic']??null)===null?-1:(float)$b['traffic'])<=>(($a['traffic']??null)===null?-1:(float)$a['traffic']));
        $safe[$key]=['items'=>array_map(fn($row)=>domainFields($row,$keys),array_slice($items,0,4))];
    }
    $snapshot=['domain'=>'heiwork.com','market'=>'Uruguay','language'=>'Spanish','captured_at'=>gmdate('Y-m-d'),'source'=>'dataforseo','sections'=>$safe];
    $temp=tempnam(dirname(SNAPSHOT_FILE),'heiwork-demo-');
    if($temp===false)fail(503,'Unable to create snapshot file.','No se pudo guardar.');
    if(file_put_contents($temp,json_encode($snapshot,JSON_PRETTY_PRINT|JSON_INVALID_UTF8_SUBSTITUTE|JSON_UNESCAPED_UNICODE),LOCK_EX)===false||!rename($temp,SNAPSHOT_FILE)){
        @unlink($temp);fail(503,'Unable to save snapshot.','No se pudo guardar.');
    }
    chmod(SNAPSHOT_FILE,0600);
    echo "Heiwork demo saved (up to 4 rows per table): ".SNAPSHOT_FILE."\n";
    echo "Run bash deploy.sh to publish the saved example. No further provider calls are needed.\n";
    exit(0);
}
if(!in_array('--capture',$argv,true)&&!in_array('--refresh',$argv,true)){
    fwrite(STDERR,"Usage: php capture_heiwork_demo.php --capture (or --refresh to replace a saved snapshot).\n");exit(1);
}
if(is_file(SNAPSHOT_FILE)&&!in_array('--refresh',$argv,true)){
    echo "Heiwork demo already saved; no provider calls made.\n";exit(0);
}
if(function_exists('posix_geteuid')&&posix_geteuid()===0){fwrite(STDERR,"Run this script as www-data, not root, to preserve budget-file ownership.\n");exit(1);}
$creds=@file_get_contents('/etc/seodiscovertool/dataforseo.credentials');
if($creds===false||!str_contains($creds,':'))fail(503,'Missing or unreadable provider credentials.','Faltan credenciales.');
domainReport(['mode'=>'domain','domain'=>'heiwork.com'],2858,'es',trim($creds),true);
