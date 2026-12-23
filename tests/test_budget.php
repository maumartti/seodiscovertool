<?php
declare(strict_types=1);
require __DIR__.'/../src/budget.php';
function checkBudget(bool $test,string $name):void{if(!$test){fwrite(STDERR,"FAIL: ".$name."\n");exit(1);}}
checkBudget(parseDailyBudget(false)===0.50,'default');
checkBudget(parseDailyBudget("2.00\n")===2.0,'configured');
checkBudget(parseDailyBudget('0')===0.0,'disabled');
checkBudget(parseDailyBudget('invalid')===0.0,'invalid configuration');
checkBudget(parseDailyBudget('51')===0.0,'upper bound');
checkBudget(settledBetaCharge(0.05,0.0132,true)===0.0132,'confirmed cost');
checkBudget(settledBetaCharge(0.05,0.0,false)===0.05,'error retains reserve');
checkBudget(settledBetaCharge(0.05,null,true)===0.05,'unknown cost retains reserve');
checkBudget(settledBetaCharge(0.05,0.07,false)===0.07,'higher actual cost');
echo "PASS: daily budget and charge settlement\n";
