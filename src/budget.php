<?php
declare(strict_types=1);

// The limit is the total daily API spend/reservation in USD, shared by all beta tools.
// Keep the default conservative. An explicitly invalid configuration fails closed.
function parseDailyBudget(string|false $raw): float {
    if($raw===false) return 0.50;
    $raw=trim($raw);
    if(!preg_match('/^(?:\d{1,2})(?:\.\d{1,4})?$/D',$raw)) return 0.0;
    $amount=(float)$raw;
    return $amount>=0.0&&$amount<=50.0?$amount:0.0;
}
function dailyBetaBudget(): float {
    $path='/etc/seodiscovertool/beta.daily-budget';
    if(is_file($path)&&!is_readable($path)) return 0.0;
    return parseDailyBudget(@file_get_contents($path));
}
// Only release unused reservation after a successful response with a confirmed cost.
// On errors or an unknown charge, retain the conservative reservation.
function settledBetaCharge(float $reserve,?float $cost,bool $success): float {
    if($cost===null||!is_finite($cost)||$cost<0.0) return $reserve;
    return $success?$cost:max($reserve,$cost);
}
