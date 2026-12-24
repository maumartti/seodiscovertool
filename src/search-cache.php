<?php
declare(strict_types=1);
require_once __DIR__.'/database.php';

// Shared across customers, but only after the normal plan gate and quota checks.
// Keep dates explicit. Old reports are never silently served as fresh.
const SEARCH_CACHE_STANDARD_TTL=604800; // seven days
const SEARCH_CACHE_LINK_TTL=259200; // three days
const SEARCH_CACHE_HISTORY_TTL=2592000; // thirty days, for completed historical months
const SEARCH_CACHE_RETENTION=7776000; // ninety days since last fetch
const SEARCH_CACHE_MAX_BYTES=536870912; // target 512 MiB of compressed payloads
const SEARCH_CACHE_MAX_RECORD=524288;
const SEARCH_CACHE_MAX_JSON=4194304;
function searchCacheEnabled(): bool {return trim((string)@file_get_contents(SEO_CONFIG.'/cache.enabled'))==='yes';}
function searchCacheDomainTtl(string $section): int {
    return match($section){'summary','backlinks','referrers'=>SEARCH_CACHE_LINK_TTL,'history'=>SEARCH_CACHE_HISTORY_TTL,default=>SEARCH_CACHE_STANDARD_TTL};
}
function searchCacheKey(array $parameters): string {return hash('sha256',(string)json_encode($parameters));}
function searchCacheDb(): ?PDO {
    static $db=null;
    if($db instanceof PDO)return $db;
    $config=databaseConfig();
    if($config===null)return null;
    databaseAccessGuard();
    // The CLI demo shares this cache without loading the normal authenticated dispatcher.
    $db=function_exists('accountDb')?accountDb():databaseMysql($config);
    return $db;
}
function searchCachePath(string $type,string $key): string {
    if(!in_array($type,['keywords','domain'],true)||!preg_match('/^[a-f0-9]{64}$/D',$key))throw new InvalidArgumentException('Invalid cache key');
    return SEO_STATE.'/'.($type==='domain'?'domain-cache-':'cache-').$key.'.json';
}
function searchCacheValid(string $type,mixed $data): bool {
    if(!is_array($data))return false;
    return $type==='keywords'?($data['ok']??null)===true&&is_array($data['items']??null)&&isset($data['source']):is_array($data['section']??null);
}
function searchCacheClean(string $type,array $data): array {
    // Only normalized public report fields; never persist identity, session, API credentials or cost.
    return $type==='keywords'
        ? ['ok'=>true,'items'=>$data['items'],'total'=>$data['total']??count($data['items']),'source'=>$data['source']]
        : ['section'=>$data['section']];
}
function searchCachePack(string $type,array $data): ?string {
    if(!searchCacheValid($type,$data))return null;
    $json=json_encode(searchCacheClean($type,$data),JSON_INVALID_UTF8_SUBSTITUTE|JSON_UNESCAPED_UNICODE);
    if(!is_string($json)||strlen($json)>SEARCH_CACHE_MAX_JSON)return null;
    $blob=gzencode($json,6);
    return is_string($blob)&&strlen($blob)<=SEARCH_CACHE_MAX_RECORD?$blob:null;
}
function searchCacheUnpack(string $type,mixed $blob): ?array {
    if(is_resource($blob))$blob=stream_get_contents($blob,SEARCH_CACHE_MAX_RECORD+1);
    if(!is_string($blob)||strlen($blob)>SEARCH_CACHE_MAX_RECORD)return null;
    $json=@gzdecode($blob,SEARCH_CACHE_MAX_JSON);
    if(!is_string($json))return null;
    $data=json_decode($json,true);
    return searchCacheValid($type,$data)?searchCacheClean($type,$data):null;
}
function searchCacheReadDb(PDO $db,string $type,string $key,int $ttl,int $now): ?array {
    $q=$db->prepare('SELECT payload,stored_at FROM search_cache WHERE cache_type=? AND cache_key=? AND expires_at>? AND stored_at>=? AND stored_at<=?');
    $q->execute([$type,$key,$now,$now-$ttl+1,$now]);$row=$q->fetch();$q->closeCursor();
    if(!$row||!($data=searchCacheUnpack($type,$row['payload'])))return null;
    $db->prepare('UPDATE search_cache SET hits=hits+1,last_hit_at=? WHERE cache_type=? AND cache_key=?')->execute([$now,$type,$key]);
    return ['data'=>$data,'stored_at'=>(int)$row['stored_at']];
}
function searchCacheReadFile(string $type,string $key,int $ttl,int $now): ?array {
    $path=searchCachePath($type,$key);
    $time=@filemtime($path);$size=@filesize($path);
    if($time===false||$time>$now||$time+$ttl<=$now||$size===false||$size>SEARCH_CACHE_MAX_JSON)return null;
    $data=json_decode((string)@file_get_contents($path),true);
    return searchCacheValid($type,$data)?['data'=>searchCacheClean($type,$data),'stored_at'=>$time]:null;
}
function searchCacheWriteDb(PDO $db,string $type,string $key,array $data,int $timestamp,int $ttl,int $hits=0): bool {
    $blob=searchCachePack($type,$data);if($blob===null)return false;
    $sql=databaseIsMysql($db)
        ? 'INSERT INTO search_cache(cache_type,cache_key,payload,stored_bytes,stored_at,expires_at,last_hit_at,hits) VALUES(?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),stored_bytes=VALUES(stored_bytes),stored_at=VALUES(stored_at),expires_at=VALUES(expires_at),last_hit_at=GREATEST(last_hit_at,VALUES(last_hit_at)),hits=hits+VALUES(hits)'
        : 'INSERT INTO search_cache(cache_type,cache_key,payload,stored_bytes,stored_at,expires_at,last_hit_at,hits) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(cache_type,cache_key) DO UPDATE SET payload=excluded.payload,stored_bytes=excluded.stored_bytes,stored_at=excluded.stored_at,expires_at=excluded.expires_at,last_hit_at=MAX(last_hit_at,excluded.last_hit_at),hits=hits+excluded.hits';
    $q=$db->prepare($sql);
    $q->bindValue(1,$type);$q->bindValue(2,$key);$q->bindValue(3,$blob,PDO::PARAM_LOB);
    $q->bindValue(4,strlen($blob),PDO::PARAM_INT);$q->bindValue(5,$timestamp,PDO::PARAM_INT);$q->bindValue(6,$timestamp+$ttl,PDO::PARAM_INT);
    $q->bindValue(7,$hits?time():0,PDO::PARAM_INT);$q->bindValue(8,$hits,PDO::PARAM_INT);$q->execute();
    return true;
}
function searchCacheWriteFile(string $type,string $key,array $data,int $timestamp): void {
    if(searchCachePack($type,$data)===null)return;
    $path=searchCachePath($type,$key);$tmp=@tempnam(SEO_STATE,'.research-cache-');if($tmp===false)return;
    $json=json_encode(searchCacheClean($type,$data),JSON_INVALID_UTF8_SUBSTITUTE|JSON_UNESCAPED_UNICODE);
    if(is_string($json)&&@file_put_contents($tmp,$json,LOCK_EX)!==false){
        @chmod($tmp,0600);@touch($tmp,$timestamp);@rename($tmp,$path);
    }
    if(is_file($tmp))@unlink($tmp);
}
function searchCachePrune(PDO $db,int $now,int $maxBytes=SEARCH_CACHE_MAX_BYTES): void {
    $db->prepare('DELETE FROM search_cache WHERE stored_at<?')->execute([$now-SEARCH_CACHE_RETENTION]);
    $bytes=(int)$db->query('SELECT COALESCE(SUM(stored_bytes),0) FROM search_cache')->fetchColumn();
    // Evict oldest-expiring / least recently used rows in small bounded batches.
    for($batch=0;$bytes>$maxBytes&&$batch<20;$batch++){
        $rows=$db->query('SELECT cache_type,cache_key,stored_bytes FROM search_cache ORDER BY expires_at,last_hit_at LIMIT 250')->fetchAll();
        if(!$rows)break;
        $db->beginTransaction();
        try{
            $q=$db->prepare('DELETE FROM search_cache WHERE cache_type=? AND cache_key=?');
            foreach($rows as $row){$q->execute([$row['cache_type'],$row['cache_key']]);$bytes-=(int)$row['stored_bytes'];if($bytes<=$maxBytes)break;}
            $db->commit();
        }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
    }
}
function searchCacheMaybePrune(PDO $db,int $now): void {
    $stamp=SEO_STATE.'/cache-maintenance.stamp';
    if((int)@filemtime($stamp)>$now-3600)return;
    // All research providers already run inside the shared budget lock.
    searchCachePrune($db,$now);
    @touch($stamp,$now);@chmod($stamp,0600);
}
function searchCacheLookup(string $type,string $key,int $ttl): ?array {
    if(!searchCacheEnabled())return null;
    $now=time();$db=null;
    try{
        $db=searchCacheDb();
        if($db&&($entry=searchCacheReadDb($db,$type,$key,$ttl,$now)))return $entry;
    }catch(Throwable $e){error_log('SEO cache: MySQL read unavailable');$db=null;}
    // Adopt old on-disk reports lazily, preserving their original collection date.
    $entry=searchCacheReadFile($type,$key,$ttl,$now);
    if($entry&&$db){
        try{searchCacheWriteDb($db,$type,$key,$entry['data'],$entry['stored_at'],$ttl,1);searchCacheMaybePrune($db,$now);}
        catch(Throwable $e){error_log('SEO cache: legacy import unavailable');}
    }
    return $entry;
}
function searchCacheSave(string $type,string $key,array $data,int $ttl): void {
    if(!searchCacheEnabled())return;
    $now=time();
    try{
        $db=searchCacheDb();
        if($db){
            if(searchCacheWriteDb($db,$type,$key,$data,$now,$ttl))searchCacheMaybePrune($db,$now);
            return;
        }
    }catch(Throwable $e){error_log('SEO cache: MySQL write unavailable');}
    // Retain the existing private file cache in a pre-migration or temporary schema error.
    searchCacheWriteFile($type,$key,$data,$now);
}
