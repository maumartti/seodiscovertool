<?php
declare(strict_types=1);

// Application-side limits cover all live provider requests, including reservations.
// The root-managed daily ceiling remains the maximum an in-app owner can authorize.
function parseDailyBudget(string|false $raw): float {
    if($raw===false)return 0.50;
    $raw=trim($raw);
    if(!preg_match('/^(?:\d{1,2})(?:\.\d{1,4})?$/D',$raw))return 0.0;
    $amount=(float)$raw;
    return $amount>=0.0&&$amount<=50.0?$amount:0.0;
}
function budgetConfigDir(): string {return defined('SEO_CONFIG')?SEO_CONFIG:'/etc/seodiscovertool';}
function budgetStateDir(): string {return defined('SEO_STATE')?SEO_STATE:'/var/lib/seodiscovertool';}
function serverDailyBudget(): float {
    $path=budgetConfigDir().'/beta.daily-budget';
    if(is_file($path)&&!is_readable($path))return 0.0;
    return parseDailyBudget(@file_get_contents($path));
}
function budgetNumber(mixed $value,float $max): bool {
    return (is_int($value)||is_float($value))&&is_finite((float)$value)&&$value>=0&&$value<=$max+1e-9;
}
function budgetPolicy(?string $dir=null): array {
    $dir??=budgetStateDir();$ceiling=serverDailyBudget();$monthlyCeiling=round(31*$ceiling,4);
    $base=['daily'=>$ceiling,'monthly'=>$monthlyCeiling,'paused'=>false,'daily_ceiling'=>$ceiling,'monthly_ceiling'=>$monthlyCeiling];
    $path=$dir.'/budget-policy.json';
    if(!file_exists($path))return $base;
    $data=json_decode((string)@file_get_contents($path),true);
    // An unreadable or malformed policy fails closed rather than spending unexpectedly.
    if(!is_array($data)||!budgetNumber($data['daily']??null,50)||!budgetNumber($data['monthly']??null,1550)||!is_bool($data['paused']??null))throw new RuntimeException('Invalid private budget policy');
    return array_replace($base,['daily'=>min($ceiling,(float)$data['daily']),'monthly'=>min($monthlyCeiling,(float)$data['monthly']),'paused'=>$data['paused']]);
}
function dailyBetaBudget(): float {
    $policy=budgetPolicy();return $policy['paused']?0.0:$policy['daily'];
}
// A finite lock wait prevents requests from piling up behind the provider.
function budgetLock(?string $dir=null,int $waitMs=2500) {
    $dir??=budgetStateDir();$lock=@fopen($dir.'/budget.lock','c');
    if(!$lock)return false;
    $deadline=microtime(true)+max(0,$waitMs)/1000;
    do{
        if(flock($lock,LOCK_EX|LOCK_NB))return $lock;
        if(microtime(true)>=$deadline)break;
        usleep(50000);
    }while(true);
    fclose($lock);return false;
}
function budgetWriteJson(string $path,array $value): bool {
    $tmp=tempnam(dirname($path),'.budget-');
    if($tmp===false)return false;
    $json=json_encode($value);
    $ok=is_string($json)&&file_put_contents($tmp,$json,LOCK_EX)!==false&&chmod($tmp,0600)&&rename($tmp,$path);
    if(!$ok)@unlink($tmp);
    return $ok;
}
function updateBudgetPolicy(array $data,?string $dir=null): bool {
    $dir??=budgetStateDir();$ceiling=serverDailyBudget();
    if(!budgetNumber($data['daily']??null,$ceiling)||!budgetNumber($data['monthly']??null,round(31*$ceiling,4))||!is_bool($data['paused']??null))return false;
    return budgetWriteJson($dir.'/budget-policy.json',['daily'=>round((float)$data['daily'],4),'monthly'=>round((float)$data['monthly'],4),'paused'=>$data['paused']]);
}
function budgetSpent(string $day,?string $dir=null): float {
    if(!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$day))throw new InvalidArgumentException('Invalid ledger date');
    $path=($dir??budgetStateDir()).'/budget-'.$day.'.json';
    if(!file_exists($path))return 0.0;
    $data=json_decode((string)@file_get_contents($path),true);
    if(!is_array($data)||!isset($data['reserved'])||!is_numeric($data['reserved'])||!is_finite((float)$data['reserved'])||(float)$data['reserved']<0)throw new RuntimeException('Invalid budget ledger');
    return (float)$data['reserved'];
}
function budgetStatus(string $day,?string $dir=null): array {
    $dir??=budgetStateDir();$policy=budgetPolicy($dir);
    $date=new DateTimeImmutable($day.'T00:00:00Z');
    $month=0.0;$today=0.0;$history=[];
    for($d=$date->modify('first day of this month');$d<=$date;$d=$d->modify('+1 day')){
        $label=$d->format('Y-m-d');$spent=budgetSpent($label,$dir);$month+=$spent;
        if($label===$day)$today=$spent;
        $history[]=['label'=>$label,'value'=>round($spent,6)];
    }
    return $policy+['today'=>round($today,6),'month'=>round($month,6),'history'=>$history];
}
function budgetCanReserve(array $status,float $reserve): bool {
    return is_finite($reserve)&&$reserve>0&&!$status['paused']&&
        $status['today']+$reserve<=$status['daily']+1e-9&&
        $status['month']+$reserve<=$status['monthly']+1e-9;
}
// Must be invoked under the common provider lock before reserving any billable call.
function providerBudget(float $reserve): array {
    $day=gmdate('Y-m-d');
    $GLOBALS['seoRequestDay']=$day;
    try{$status=budgetStatus($day);}catch(Throwable $e){fail(503,'Budget log needs repair.','El registro de presupuesto requiere revisión.');}
    if(!budgetCanReserve($status,$reserve))fail(429,'Daily private beta budget reached. Try tomorrow.','Límite de presupuesto alcanzado. Intenta más tarde.','budget_limit');
    return [budgetStateDir().'/budget-'.$day.'.json',$status['today']];
}
function saveLedger(string $path,float $amount): bool {
    return is_finite($amount)&&$amount>=0&&budgetWriteJson($path,['reserved'=>$amount]);
}
function reserveProviderCharge(string $ledger,float $spent,float $reserve): void {
    reserveCurrentUser($reserve);
    if(!saveLedger($ledger,$spent+$reserve)){
        // No provider request has started: roll back the account reservation and query.
        if(function_exists('refundCurrentQuery')){settleCurrentUser($reserve,0.0);refundCurrentQuery();}
        fail(503,'Unable to save budget.','No se pudo guardar el presupuesto.');
    }
}
function providerReportedCost(mixed $cost): ?float {
    if(!is_numeric($cost)||!is_finite((float)$cost)||(float)$cost<0)return null;
    return (float)$cost;
}
// Only release unused reservation after a successful response with a confirmed cost.
function settledBetaCharge(float $reserve,?float $cost,bool $success): float {
    if($cost===null||!is_finite($cost)||$cost<0.0)return $reserve;
    return $success?$cost:max($reserve,$cost);
}
