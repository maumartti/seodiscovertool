<?php
declare(strict_types=1);
$temp=sys_get_temp_dir().'/seo-db-test-'.bin2hex(random_bytes(8));mkdir($temp,0700);
define('SEO_CONFIG',$temp);define('SEO_STATE',$temp);
register_shutdown_function(function()use($temp){foreach(glob($temp.'/*')?:[] as $p)@unlink($p);@rmdir($temp);});
require __DIR__.'/../src/database.php';
function check(bool $ok,string $name): void {if(!$ok){fwrite(STDERR,"FAIL: ".$name."\n");exit(1);}}
check(databaseConfig()===null,'legacy SQLite fallback before migration');
file_put_contents(SEO_DATABASE_FILE,json_encode(['driver'=>'mysql','host'=>'127.0.0.1','port'=>3306,'database'=>'example_db','username'=>'example_user','password'=>'test-only-not-real']));
check(databaseConfig()['database']==='example_db','private MySQL configuration');
file_put_contents(SEO_DATABASE_FILE,'invalid');
$failed=false;try{databaseConfig();}catch(RuntimeException $e){$failed=true;}
check($failed,'invalid config fails closed');
unlink(SEO_DATABASE_FILE);file_put_contents($temp.'/mysql.enabled','done');
$failed=false;try{databaseConfig();}catch(RuntimeException $e){$failed=true;}
check($failed,'no stale SQLite fallback after migration');
unlink($temp.'/mysql.enabled');
databaseAccessGuard();
$exclusive=fopen($temp.'/database-migration.lock','c');
check(!flock($exclusive,LOCK_EX|LOCK_NB),'migration cannot race an active request');
fclose($exclusive);
echo "PASS: private DB configuration, fail-closed and migration lock\n";
