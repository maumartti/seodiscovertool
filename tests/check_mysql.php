<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require __DIR__.'/../src/auth.php';
require __DIR__.'/../src/analytics.php';
try{
    $db=accountDb();
    if(!databaseIsMysql($db)||$db!==analyticsDb()||$db->query('SELECT DATABASE()')->fetchColumn()!=='seodiscovertool')throw new RuntimeException('Wrong database');
    foreach(['users','usage','auth_limits','pro_interest','guest_quota','guest_spend','visitors','visitor_days','user_activity','schema_migrations'] as $table)$db->query('SELECT 1 FROM `'.$table.'` LIMIT 1')->closeCursor();
    analyticsUserRows($db,1,'all',time());
    $owner=analyticsOwnerId($db);
    if($owner>0){$q=$db->prepare('SELECT * FROM users WHERE id=?');$q->execute([$owner]);publicAccount($q->fetch());}
    echo "PASS: lectura de cuentas, cuotas y panel usando MySQL con el usuario de la aplicación\n";
}catch(Throwable $e){fwrite(STDERR,"MySQL no pasó la comprobación de lectura. Revisa permisos y extensiones PHP.\n");exit(1);}
