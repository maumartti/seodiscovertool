<?php
declare(strict_types=1);
// CLI-only data migration. Run through setup_mysql.sh on the server; never put in public/.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/src/database.php';

function migrationTables(): array {
    return [
      'accounts.sqlite'=>[
        'users'=>['id','email','name','password_hash','google_sub','verified','approved','plan','blocked','marketing','created','verify_hash','verify_until'],
        'usage'=>['user_id','day','queries','micros','free_micros'],
        'auth_limits'=>['bucket','hits','expires'],
        'pro_interest'=>['user_id','requested_at'],
        'guest_quota'=>['bucket','queries','expires'],
        'guest_spend'=>['day','micros'],
        'tool_usage_daily'=>['day','tool','plan','requests','provider_calls','cache_reports','cache_sections','errors'],
      ],
      'analytics.sqlite'=>[
        'visitors'=>['visitor','ip','country','user_id','first_seen','last_seen','path','views'],
        'visitor_days'=>['day','visitor','country','views'],
        'user_activity'=>['user_id','last_seen'],
      ],
    ];
}
function migrationPrint(string $message): void {fwrite(STDOUT,$message.PHP_EOL);}
function migrationLock() {
    $handle=fopen(SEO_STATE.'/database-migration.lock','c');
    if(!$handle)throw new RuntimeException('No se pudo abrir el bloqueo de migración.');
    $deadline=microtime(true)+65;
    do {
        if(flock($handle,LOCK_EX|LOCK_NB))return $handle;
        usleep(200000);
    }while(microtime(true)<$deadline);
    fclose($handle);throw new RuntimeException('Hay consultas activas. Vuelve a ejecutar la migración.');
}
function migrationHasTable(PDO $db,string $table): bool {
    $q=$db->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?");
    $q->execute([$table]);return (bool)$q->fetchColumn();
}
function migrationFingerprint(): string {
    $fingerprints=[];
    foreach(array_keys(migrationTables()) as $file){
        foreach(['','-wal'] as $suffix){
            $path=SEO_STATE.'/'.$file.$suffix;
            if(is_file($path)){
                $hash=hash_file('sha256',$path);
                if($hash===false)throw new RuntimeException('No se pudo verificar la base existente.');
                $fingerprints[$file.$suffix]=$hash;
            }
        }
    }
    return hash('sha256',json_encode($fingerprints));
}
function migrationCopy(PDO $target): array {
    $counts=[];
    foreach(migrationTables() as $file=>$tables){
        $path=SEO_STATE.'/'.$file;
        $source=null;
        if(is_file($path)){
            $source=new PDO('sqlite:'.$path,null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
            $source->exec('PRAGMA query_only=ON; PRAGMA busy_timeout=5000');
        }
        foreach($tables as $table=>$columns){
            $quoted=implode(',',array_map(fn($c)=>'`'.$c.'`',$columns));
            $insert=$target->prepare('INSERT INTO `'.$table.'` ('.$quoted.') VALUES ('.implode(',',array_fill(0,count($columns),'?')).')');
            $count=0;
            if($source&&migrationHasTable($source,$table)){
                $query=$source->query('SELECT '.$quoted.' FROM `'.$table.'`');
                while($row=$query->fetch(PDO::FETCH_NUM)){$insert->execute($row);$count++;}
                $expected=(int)$source->query('SELECT COUNT(*) FROM `'.$table.'`')->fetchColumn();
                if($count!==$expected)throw new RuntimeException('Recuento de origen incorrecto: '.$table);
            }elseif($source&&$table==='users')throw new RuntimeException('No se encontró la tabla users en la base existente.');
            $actual=(int)$target->query('SELECT COUNT(*) FROM `'.$table.'`')->fetchColumn();
            if($count!==$actual)throw new RuntimeException('Recuento de destino incorrecto: '.$table);
            $counts[$table]=$count;
        }
        $source=null;
    }
    return $counts;
}
function migrationMysqlSmoke(PDO $db): void {
    $db->exec('SAVEPOINT migration_smoke');
    try{
        // Verify conditional upsert semantics on the server, including a saturated quota.
        $db->prepare('INSERT INTO users(id,email,name,verified,approved,created) VALUES(1,?,?,1,1,?)')->execute(['migration-test@example.invalid','Migration test',gmdate('c')]);
        $q=$db->prepare('INSERT INTO `usage`(user_id,day,queries) VALUES(1,?,1) ON DUPLICATE KEY UPDATE queries=IF(queries<?,queries+1,queries)');
        $day=gmdate('Y-m-d');
        $q->execute([$day,2]);if($q->rowCount()!==1)throw new RuntimeException('MySQL: cuota inicial incorrecta.');
        $q->execute([$day,2]);if($q->rowCount()!==2)throw new RuntimeException('MySQL: actualización de cuota incorrecta.');
        $q->execute([$day,2]);if($q->rowCount()!==0)throw new RuntimeException('MySQL: el límite de consultas no se respeta.');
        $q=$db->prepare('INSERT INTO guest_quota(bucket,queries,expires) VALUES(?,1,?) ON DUPLICATE KEY UPDATE queries=IF(queries<?,queries+1,queries)');
        $q->execute(['migration-smoke',time()+60,1]);
        $q->execute(['migration-smoke',time()+60,1]);if($q->rowCount()!==0)throw new RuntimeException('MySQL: cuota visitante incorrecta.');
        $bucket=str_repeat('a',64);$now=time();
        $q=$db->prepare('INSERT INTO auth_limits(bucket,hits,expires) VALUES(?,1,?) ON DUPLICATE KEY UPDATE hits=IF(expires<=?,1,IF(hits<?,hits+1,hits)),expires=IF(expires<=?,VALUES(expires),expires)');
        $q->execute([$bucket,$now+60,$now,1,$now]);
        $q->execute([$bucket,$now+60,$now,1,$now]);if($q->rowCount()!==0)throw new RuntimeException('MySQL: límite de intentos incorrecto.');
        $q->execute([$bucket,$now+120,$now+61,1,$now+61]);if($q->rowCount()===0)throw new RuntimeException('MySQL: reinicio del límite incorrecto.');
        $db->prepare('UPDATE `usage` SET micros=GREATEST(0,micros+?) WHERE user_id=1 AND day=?')->execute([-100,$day]);
        $db->prepare('INSERT INTO visitors(visitor,ip,country,user_id,first_seen,last_seen,path,views) VALUES(?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE ip=VALUES(ip),country=VALUES(country),user_id=VALUES(user_id),last_seen=GREATEST(last_seen,VALUES(last_seen)),path=VALUES(path),views=views+VALUES(views)')->execute([$bucket,'8.8.8.8','US',1,$now,$now,'/',1]);
        $db->prepare('INSERT INTO visitor_days(day,visitor,country,views) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE country=VALUES(country),views=views+VALUES(views)')->execute([$day,$bucket,'US',1]);
        $db->prepare('INSERT INTO user_activity(user_id,last_seen) VALUES(?,?) ON DUPLICATE KEY UPDATE last_seen=GREATEST(last_seen,VALUES(last_seen))')->execute([1,$now]);
        $db->prepare('DELETE FROM visitor_days WHERE visitor IN (SELECT visitor FROM visitors WHERE user_id=?)')->execute([1]);
    }finally{
        $db->exec('ROLLBACK TO SAVEPOINT migration_smoke');
        $db->exec('RELEASE SAVEPOINT migration_smoke');
    }
    migrationPrint('PASS: pruebas MySQL de cuotas, límites y estadísticas (sin conservar datos ficticios).');
}
$pending=SEO_CONFIG.'/database.pending.json';
$target=null;$lock=null;
try{
    if(is_file(SEO_DATABASE_FILE)){databaseConfig();migrationPrint('MySQL ya está activado. No se modificaron los datos.');exit(0);}
    $config=databaseConfig($pending);
    if($config===null)throw new RuntimeException('Falta la configuración privada pendiente. Ejecuta setup_mysql.sh.');
    if(strtolower($config['username'])==='root')throw new RuntimeException('Usa un usuario dedicado a la aplicación, no root.');
    $lock=migrationLock();
    // Confirm that the current configuration has not been enabled by another process.
    if(is_file(SEO_DATABASE_FILE)){databaseConfig();migrationPrint('MySQL ya está activado.');exit(0);}
    $target=databaseMysql($config);
    $fingerprint=migrationFingerprint();
    // A single transaction copies tables and records completion. No overwrite of existing rows.
    $target->beginTransaction();
    $marker=$target->prepare('SELECT completed_at FROM schema_migrations WHERE migration_key=?');
    $markerKey='sqlite-v1:'.$fingerprint;
    $marker->execute([$markerKey]);
    if($marker->fetchColumn()!==false){
        $target->rollBack();
        migrationPrint('Copia previa verificada. Reintentando únicamente la activación.');
    }else{
        if((int)$target->query("SELECT COUNT(*) FROM schema_migrations WHERE migration_key LIKE 'sqlite-v1:%'")->fetchColumn()>0)
            throw new RuntimeException('La base SQLite cambió después de una migración anterior. No se sobrescribieron los datos.');
        foreach(migrationTables() as $tables)foreach(array_keys($tables) as $table)
            if((int)$target->query('SELECT COUNT(*) FROM `'.$table.'`')->fetchColumn()!==0)
                throw new RuntimeException('La tabla MySQL '.$table.' ya contiene datos. No se sobrescribieron.');
        migrationMysqlSmoke($target);
        $counts=migrationCopy($target);
        if(migrationFingerprint()!==$fingerprint)throw new RuntimeException('El origen cambió durante la copia. Vuelve a ejecutar la migración.');
        $target->prepare('INSERT INTO schema_migrations(migration_key,completed_at) VALUES(?,?)')->execute([$markerKey,gmdate('c')]);
        $target->commit();
        foreach($counts as $table=>$count)migrationPrint($table.': '.$count.' filas verificadas');
    }
    // A durable marker prevents silent fallback to stale SQLite if the config is later lost.
    if(file_put_contents(SEO_STATE.'/mysql.enabled',gmdate('c'),LOCK_EX)===false)throw new RuntimeException('No se pudo escribir el marcador de migración. Reintenta setup_mysql.sh.');
    // Publish the configuration atomically under the same exclusive lock.
    if(!rename($pending,SEO_DATABASE_FILE))throw new RuntimeException('La copia MySQL terminó, pero no se pudo activar la configuración. Reintenta setup_mysql.sh.');
    migrationPrint('MySQL activado. Las bases SQLite originales se conservaron como respaldo.');
}catch(Throwable $e){
    if($target instanceof PDO&&$target->inTransaction())$target->rollBack();
    // Do not echo PDO messages; they may contain environment or account details.
    $message=$e instanceof PDOException?'Error MySQL/SQLite (SQLSTATE '.$e->getCode().'). Revisa credenciales, esquema y permisos.':$e->getMessage();
    fwrite(STDERR,'Migración detenida: '.$message.PHP_EOL);
    exit(1);
}finally{
    if(is_resource($lock)){flock($lock,LOCK_UN);fclose($lock);}
}
