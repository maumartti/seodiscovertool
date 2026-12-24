<?php
declare(strict_types=1);

// The DB config lives outside the document root. The app never requests root DB privileges.
if(!defined('SEO_CONFIG'))define('SEO_CONFIG','/etc/seodiscovertool');
if(!defined('SEO_STATE'))define('SEO_STATE','/var/lib/seodiscovertool');
if(!defined('SEO_DATABASE_FILE'))define('SEO_DATABASE_FILE',SEO_CONFIG.'/database.json');

function databaseIsMysql(PDO $db): bool {return $db->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql';}
function databaseGreatest(PDO $db): string {return databaseIsMysql($db)?'GREATEST':'MAX';}
function databaseConfig(?string $file=null): ?array {
    $file??=SEO_DATABASE_FILE;
    // No config means legacy SQLite, not an automatic fallback after a MySQL failure.
    if(!file_exists($file)&&!is_link($file)){
        if($file===SEO_DATABASE_FILE&&is_file(SEO_STATE.'/mysql.enabled'))throw new RuntimeException('MySQL configuration is missing after migration');
        return null;
    }
    $config=json_decode((string)@file_get_contents($file),true);
    if(!is_array($config)||($config['driver']??null)!=='mysql'||
       !is_string($config['host']??null)||!preg_match('/^[a-zA-Z0-9.:-]+$/D',$config['host'])||
       !is_int($config['port']??null)||$config['port']<1||$config['port']>65535||
       !is_string($config['database']??null)||!preg_match('/^[a-zA-Z0-9_]+$/D',$config['database'])||
       !is_string($config['username']??null)||$config['username']===''||
       !is_string($config['password']??null)||$config['password']==='')throw new RuntimeException('Invalid private database configuration');
    return $config;
}
function databaseMysql(array $config): PDO {
    $dsn='mysql:host='.$config['host'].';port='.$config['port'].';dbname='.$config['database'].';charset=utf8mb4';
    $db=new PDO($dsn,$config['username'],$config['password'],[
        PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_TIMEOUT=>5,PDO::MYSQL_ATTR_FOUND_ROWS=>false
    ]);
    $db->exec("SET time_zone = '+00:00'");
    return $db;
}
// Hold a shared lock for the lifetime of every web request touching account/analytics data.
// The one-off migration takes the exclusive lock, so it cannot race with live writes.
function databaseAccessGuard(): void {
    static $lock=null;
    if(is_resource($lock))return;
    $handle=@fopen(SEO_STATE.'/database-migration.lock','c');
    if(!$handle||!flock($handle,LOCK_SH|LOCK_NB)){
        if(is_resource($handle))fclose($handle);
        throw new RuntimeException('Database maintenance in progress');
    }
    $lock=$handle;
}
